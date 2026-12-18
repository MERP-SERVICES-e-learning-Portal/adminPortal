import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, BellRing, Bot, Eye, GraduationCap, Plus, Sparkles } from 'lucide-react';
import {
  Badge, Button, Card, EmptyState, PageHeader, ProgressBar, Select, TextInput, useModal,
  useToast,
} from '@/components/ui';
import {
  AUTOMATION_ACTIONS, AUTOMATION_TRIGGERS, getActionMeta, getTriggerMeta,
  type AutomationCategory,
} from '@/lib/automationCatalog';
import {
  backendApi,
  type AutomationRuleItem,
  type BackendCourse,
  type CourseAnalyticsSummary,
  type DlqJobItem,
} from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

export default function AutomationPage({ mode = 'rules' }: { mode?: 'rules' | 'dlq' }) {
  const toast = useToast();
  const modal = useModal();
  const isDlq = mode === 'dlq';

  const [courses, setCourses] = useState<BackendCourse[]>([]);
  const [courseId, setCourseId] = useState('');
  const [analytics, setAnalytics] = useState<CourseAnalyticsSummary | null>(null);
  const [rules, setRules] = useState<AutomationRuleItem[]>([]);
  const [loadingRules, setLoadingRules] = useState(false);

  const [category, setCategory] = useState<AutomationCategory>('COURSE_PROGRESS');
  const [trigger, setTrigger] = useState('course.completed');
  const [actionType, setActionType] = useState('SEND_SURVEY_FEEDBACK');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [creating, setCreating] = useState(false);

  const [dlqJobs, setDlqJobs] = useState<DlqJobItem[]>([]);

  const loadDlq = useCallback(async () => {
    try {
      setDlqJobs(await backendApi.automation.listDlq());
    } catch {
      setDlqJobs([]);
    }
  }, []);

  useEffect(() => {
    if (isDlq) {
      void loadDlq();
      return;
    }
    backendApi.admin
      .listOrgCourses({ page: 1, limit: 50 })
      .then((res) => {
        setCourses(res.items);
        if (res.items[0]) {
          setCourseId((prev) => prev || res.items[0].id);
        }
      })
      .catch(() => setCourses([]));
  }, [isDlq, loadDlq]);

  const loadCourseAutomation = useCallback(async (id: string) => {
    if (!id) return;
    setLoadingRules(true);
    try {
      const [ruleList, kpis] = await Promise.all([
        backendApi.automation.listRules(id),
        backendApi.analytics.getCourseAnalytics(id).catch(() => null),
      ]);
      setRules(ruleList);
      setAnalytics(kpis);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not load course automations', 'danger');
    } finally {
      setLoadingRules(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!isDlq && courseId) {
      void loadCourseAutomation(courseId);
    }
  }, [isDlq, courseId, loadCourseAutomation]);

  const categoryTriggers = useMemo(
    () => AUTOMATION_TRIGGERS.filter((t) => t.category === category),
    [category],
  );
  const categoryActions = useMemo(
    () => AUTOMATION_ACTIONS.filter((a) => a.category === category),
    [category],
  );

  const switchCategory = (next: AutomationCategory) => {
    setCategory(next);
    const firstTrigger = AUTOMATION_TRIGGERS.find((t) => t.category === next);
    const firstAction = AUTOMATION_ACTIONS.find((a) => a.category === next);
    if (firstTrigger) setTrigger(firstTrigger.value);
    if (firstAction) setActionType(firstAction.value);
  };

  const courseProgressRules = useMemo(
    () => rules.filter((r) => getTriggerMeta(r.trigger).category === 'COURSE_PROGRESS'),
    [rules],
  );
  const inactivityRules = useMemo(
    () => rules.filter((r) => getTriggerMeta(r.trigger).category === 'INACTIVITY_RETENTION'),
    [rules],
  );

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) return;
    setCreating(true);
    try {
      await backendApi.automation.createRule(courseId, {
        trigger,
        actionType,
        configJson: actionType === 'WEBHOOK' && webhookUrl.trim() ? { url: webhookUrl.trim() } : {},
      });
      await loadCourseAutomation(courseId);
      const tMeta = getTriggerMeta(trigger);
      const aMeta = getActionMeta(actionType);
      void modal.response({
        tone: 'success',
        badge: category === 'COURSE_PROGRESS' ? 'Course Progress' : 'Inactivity Retention',
        title: 'Automation Rule Activated',
        message: `Whenever "${tMeta.label}" occurs, the system will "${aMeta.label}".`,
        details: [
          { label: 'Course', value: courses.find((c) => c.id === courseId)?.title || 'Selected Course' },
          { label: 'Trigger', value: tMeta.label },
          { label: 'Action', value: aMeta.label },
        ],
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Could Not Create Rule',
        message: err instanceof ApiError ? err.message : 'Unable to create automation rule.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (rule: AutomationRuleItem) => {
    try {
      await backendApi.automation.toggleRule(rule.id, !rule.isActive);
      await loadCourseAutomation(courseId);
      toast(rule.isActive ? 'Automation paused' : 'Automation enabled');
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Update Failed',
        message: err instanceof ApiError ? err.message : 'Could not update automation rule.',
      });
    }
  };

  if (isDlq) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Failed Background Jobs"
          description="Inspect background jobs that failed to complete and review their details."
        />
        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-title-sm font-semibold">Failed Background Jobs</h2>
            <Button size="small" variant="secondary" onClick={() => void loadDlq()}>
              Refresh Jobs
            </Button>
          </div>
          {dlqJobs.length === 0 ? (
            <EmptyState icon={AlertTriangle} title="No failed jobs" description="All background tasks completed normally." />
          ) : (
            <div className="divide-y divide-line">
              {dlqJobs.map((job) => (
                <div key={job.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div className="font-semibold text-fg">{job.name}</div>
                    <div className="mono-id text-caption text-fg-secondary">Job ID: {job.id}</div>
                  </div>
                  <Button
                    size="small"
                    variant="secondary"
                    icon={Eye}
                    onClick={() =>
                      void modal.inspect({
                        title: job.name,
                        subtitle: `Job ID: ${job.id}`,
                        badge: { label: 'FAILED', tone: 'danger' },
                        details: [{ label: 'Job ID', value: job.id }],
                        rawPayload: JSON.stringify(job.data, null, 2),
                      })
                    }
                  >
                    Inspect Details
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automation Studio"
        description="Separate and automate Course Progress milestones and Learner Inactivity retention workflows."
        actions={
          <Button variant="secondary" onClick={() => void loadCourseAutomation(courseId)} loading={loadingRules}>
            Refresh
          </Button>
        }
      />

      <Card className="p-5">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <Select
            label="Select Course"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            options={
              courses.length > 0
                ? courses.map((c) => ({ value: c.id, label: `${c.title} (${c.status})` }))
                : [{ value: '', label: 'No courses available' }]
            }
          />
          <div className="flex flex-wrap gap-2">
            <Badge tone="brand">{courseProgressRules.length} Course Progress</Badge>
            <Badge tone="highlight">{inactivityRules.length} Inactivity</Badge>
          </div>
        </div>
      </Card>

      {courseId && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-4">
            <div className="text-caption text-fg-secondary">Enrolled Learners</div>
            <p className="mt-2 text-kpi tabular text-fg">{analytics?.totalEnrollments ?? 0}</p>
            <p className="mt-0.5 text-caption text-fg-secondary">
              {analytics?.activeLast7Days ?? 0} active last 7 days
            </p>
          </Card>
          <Card className="p-4">
            <div className="text-caption text-fg-secondary">Average Progress</div>
            <p className="mt-2 text-kpi tabular text-fg">{analytics?.averageProgressPct ?? 0}%</p>
            <div className="mt-2">
              <ProgressBar value={analytics?.averageProgressPct ?? 0} />
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-caption text-fg-secondary">Course Progress Rules</div>
            <p className="mt-2 text-kpi tabular text-fg">{courseProgressRules.length}</p>
            <p className="mt-0.5 text-caption text-fg-secondary">Completion &amp; module triggers</p>
          </Card>
          <Card className="p-4">
            <div className="text-caption text-fg-secondary">Inactivity Rules</div>
            <p className="mt-2 text-kpi tabular text-fg">{inactivityRules.length}</p>
            <p className="mt-0.5 text-caption text-fg-secondary">Retention &amp; AI nudges</p>
          </Card>
        </div>
      )}

      <Card className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-title-lg text-fg">Create Automation Rule</h2>
            <p className="text-caption text-fg-secondary">
              Choose whether this rule responds to Course Progress or Learner Inactivity.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-line bg-surface p-1">
            <button
              type="button"
              onClick={() => switchCategory('COURSE_PROGRESS')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-caption font-semibold transition ${
                category === 'COURSE_PROGRESS' ? 'bg-canvas text-fg shadow-sm' : 'text-fg-secondary hover:text-fg'
              }`}
            >
              <GraduationCap size={14} aria-hidden />
              Course Progress
            </button>
            <button
              type="button"
              onClick={() => switchCategory('INACTIVITY_RETENTION')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-caption font-semibold transition ${
                category === 'INACTIVITY_RETENTION' ? 'bg-canvas text-fg shadow-sm' : 'text-fg-secondary hover:text-fg'
              }`}
            >
              <BellRing size={14} aria-hidden />
              Inactivity &amp; Retention
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handleCreate(e)} className="grid gap-4 md:grid-cols-2">
          <Select
            label="When This Happens (Trigger)"
            value={trigger}
            onChange={(e) => setTrigger(e.target.value)}
            helper={getTriggerMeta(trigger).description}
            options={categoryTriggers.map((t) => ({ value: t.value, label: t.label }))}
          />
          <Select
            label="Automatically Do This (Action)"
            value={actionType}
            onChange={(e) => setActionType(e.target.value)}
            helper={getActionMeta(actionType).description}
            options={categoryActions.map((a) => ({ value: a.value, label: a.label }))}
          />
          {actionType === 'WEBHOOK' && (
            <div className="md:col-span-2">
              <TextInput
                label="Connected App URL"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://hooks.example.com/course-events"
              />
            </div>
          )}
          <div className="md:col-span-2">
            <Button type="submit" icon={Plus} loading={creating} disabled={!courseId}>
              Activate Automation Rule
            </Button>
          </div>
        </form>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GraduationCap size={18} className="text-fg-brand" aria-hidden />
              <h2 className="text-title-lg text-fg">Course Progress Automations</h2>
            </div>
            <Badge tone="brand">{courseProgressRules.length}</Badge>
          </div>
          {courseProgressRules.length === 0 ? (
            <EmptyState
              icon={Bot}
              title="No course progress rules yet"
              description="Add a rule above to send surveys or completion notices when learners hit milestones."
            />
          ) : (
            <div className="divide-y divide-line">
              {courseProgressRules.map((r) => {
                const tMeta = getTriggerMeta(r.trigger);
                const aMeta = getActionMeta(r.actionType);
                return (
                  <div key={r.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-fg">{tMeta.label}</span>
                        <Badge tone={r.isActive ? 'success' : 'neutral'}>
                          {r.isActive ? 'Active' : 'Paused'}
                        </Badge>
                      </div>
                      <p className="text-caption text-fg-secondary">{aMeta.label}</p>
                    </div>
                    <Button size="small" variant="secondary" onClick={() => void handleToggle(r)}>
                      {r.isActive ? 'Pause' : 'Enable'}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-fg-warning" aria-hidden />
              <h2 className="text-title-lg text-fg">Inactivity &amp; Retention Automations</h2>
            </div>
            <Badge tone="highlight">{inactivityRules.length}</Badge>
          </div>
          {inactivityRules.length === 0 ? (
            <EmptyState
              icon={BellRing}
              title="No inactivity rules yet"
              description="Switch to Inactivity & Retention above to automatically nudge inactive learners."
            />
          ) : (
            <div className="divide-y divide-line">
              {inactivityRules.map((r) => {
                const tMeta = getTriggerMeta(r.trigger);
                const aMeta = getActionMeta(r.actionType);
                return (
                  <div key={r.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-fg">{tMeta.label}</span>
                        <Badge tone={r.isActive ? 'success' : 'neutral'}>
                          {r.isActive ? 'Active' : 'Paused'}
                        </Badge>
                      </div>
                      <p className="text-caption text-fg-secondary">{aMeta.label}</p>
                    </div>
                    <Button size="small" variant="secondary" onClick={() => void handleToggle(r)}>
                      {r.isActive ? 'Pause' : 'Enable'}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
