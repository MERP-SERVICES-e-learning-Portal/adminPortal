import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Bot, Eye, Plus, RotateCcw, Sparkles } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useModal, useToast } from '@/components/ui';
import { backendApi, type AutomationRuleItem, type DlqJobItem } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

const SMART_PRESETS = [
  {
    label: '3d Inactivity → AI Nudge',
    trigger: 'enrollment.inactive_tier1',
    actionType: 'SEND_AI_NUDGE',
    configJson: { message: 'Resume your next lesson to keep your learning streak alive.' },
  },
  {
    label: 'Course Completed → Webhook',
    trigger: 'course.completed',
    actionType: 'WEBHOOK',
    configJson: {},
  },
  {
    label: 'Assessment Failed → Remedial Guide',
    trigger: 'assessment.failed',
    actionType: 'SEND_AI_NUDGE',
    configJson: { message: 'Review lesson highlights and retry your assessment.' },
  },
  {
    label: '50% Milestone → Encouragement',
    trigger: 'enrollment.milestone_50',
    actionType: 'SEND_AI_NUDGE',
    configJson: { message: 'Halfway there! Keep up the momentum.' },
  },
] as const;

export default function AutomationPage({ mode = 'rules' }: { mode?: 'rules' | 'dlq' }) {
  const toast = useToast();
  const modal = useModal();
  const [courseId, setCourseId] = useState('');
  const [trigger, setTrigger] = useState('course.completed');
  const [actionType, setActionType] = useState('SEND_AI_NUDGE');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [rules, setRules] = useState<AutomationRuleItem[]>([]);
  const [dlqJobs, setDlqJobs] = useState<DlqJobItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const { data: coursesData } = useQuery({
    queryKey: ['courses', 'automation-select'],
    queryFn: () => backendApi.admin.listOrgCourses({ page: 1, limit: 50 }),
    enabled: mode === 'rules',
  });
  const courses = coursesData?.items ?? [];

  useEffect(() => {
    if (!courseId && courses[0]?.id) {
      setCourseId(courses[0].id);
    }
  }, [courses, courseId]);

  const loadDlq = useCallback(async () => {
    try {
      setDlqJobs(await backendApi.automation.listDlq());
    } catch {
      // Non-admin roles do not access DLQ
    }
  }, []);

  useEffect(() => {
    void loadDlq();
  }, [loadDlq]);

  const loadRules = useCallback(async (targetCourseId: string) => {
    if (!targetCourseId.trim()) return;
    setLoading(true);
    try {
      setRules(await backendApi.automation.listRules(targetCourseId.trim()));
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to load rules', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (mode === 'rules' && courseId) {
      void loadRules(courseId);
    }
  }, [mode, courseId, loadRules]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId.trim()) return;
    try {
      await backendApi.automation.createRule(courseId.trim(), {
        trigger,
        actionType,
        configJson: webhookUrl.trim() ? { url: webhookUrl.trim() } : {},
      });
      toast('Automation rule created');
      await loadRules(courseId);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to create rule', 'danger');
    }
  };

  const handlePreset = async (preset: (typeof SMART_PRESETS)[number]) => {
    if (!courseId.trim()) {
      toast('Select a course first', 'danger');
      return;
    }
    try {
      await backendApi.automation.createRule(courseId.trim(), {
        trigger: preset.trigger,
        actionType: preset.actionType,
        configJson: { ...preset.configJson },
      });
      toast(`Applied preset: ${preset.label}`);
      await loadRules(courseId);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to apply preset', 'danger');
    }
  };

  const handleToggle = async (rule: AutomationRuleItem) => {
    try {
      await backendApi.automation.toggleRule(rule.id, !rule.isActive);
      toast(`Rule ${!rule.isActive ? 'enabled' : 'paused'}`);
      await loadRules(courseId);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to toggle rule', 'danger');
    }
  };

  const handleRetryDlq = async (jobId: string) => {
    setRetryingId(jobId);
    try {
      const res = await backendApi.automation.retryDlq(jobId);
      if (res.retried) {
        toast('Dead-letter job requeued for execution');
        await loadDlq();
      } else {
        toast(res.reason || 'Could not retry job', 'danger');
      }
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to retry job', 'danger');
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={mode === 'dlq' ? 'Dead-Letter Queue (DLQ) Monitor' : 'Smart Event Automation Rules'}
        description={
          mode === 'dlq'
            ? 'Inspect permanently failed BullMQ background jobs and requeue them cleanly.'
            : 'Configure event-driven triggers, AI nudges, and webhooks per course.'
        }
        actions={
          mode === 'dlq' ? (
            <Button variant="secondary" onClick={() => void loadDlq()}>
              Refresh DLQ
            </Button>
          ) : undefined
        }
      />

      {mode === 'rules' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4 p-5">
            <h2 className="text-title-sm font-semibold">Course Automation Builder</h2>
            <div className="space-y-1">
              <label className="block text-caption font-medium text-fg-secondary">Select Course</label>
              <select
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-body-sm text-fg"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
              >
                {courses.length === 0 && <option value="">No courses available</option>}
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 rounded-lg border border-line p-3">
              <div className="flex items-center gap-1.5 text-caption font-semibold text-fg-secondary">
                <Sparkles size={14} className="text-accent-blue" />
                <span>1-Click Smart Presets</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {SMART_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    type="button"
                    variant="secondary"
                    size="small"
                    onClick={() => void handlePreset(preset)}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>

            <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <TextInput
                  label="Trigger Event"
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value)}
                />
                <TextInput
                  label="Action Type"
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value)}
                />
              </div>
              <TextInput
                label="Webhook URL (if WEBHOOK action)"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://hooks.example.com/lms"
              />
              <Button type="submit" icon={Plus} disabled={!courseId}>
                Create Automation Rule
              </Button>
            </form>
          </Card>

          <Card className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-title-sm font-semibold">Active Course Rules ({rules.length})</h2>
              <Button
                variant="secondary"
                size="small"
                loading={loading}
                onClick={() => void loadRules(courseId)}
                disabled={!courseId}
              >
                Reload
              </Button>
            </div>
            {rules.length === 0 ? (
              <EmptyState
                icon={Bot}
                title="No rules configured for this course"
                description="Apply a 1-click smart preset or create a custom trigger rule."
              />
            ) : (
              <div className="divide-y divide-line">
                {rules.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div className="min-w-0">
                      <div className="font-medium text-fg">
                        {r.trigger} → <span className="text-accent-blue">{r.actionType}</span>
                      </div>
                      <div className="text-caption text-fg-secondary">
                        Created {new Date(r.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={r.isActive ? 'success' : 'neutral'}>
                        {r.isActive ? 'Active' : 'Paused'}
                      </Badge>
                      <Button variant="secondary" size="small" onClick={() => void handleToggle(r)}>
                        {r.isActive ? 'Pause' : 'Enable'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {mode === 'dlq' && (
        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-title-sm font-semibold">
              <AlertTriangle size={18} className="text-accent-amber" />
              Dead-Letter Queue ({dlqJobs.length})
            </h2>
          </div>
          {dlqJobs.length === 0 ? (
            <EmptyState
              icon={AlertTriangle}
              title="Dead-letter queue is empty"
              description="Failed BullMQ jobs exceeding max retries will appear here for inspection and retry."
            />
          ) : (
            <div className="divide-y divide-line">
              {dlqJobs.map((j) => (
                <div key={j.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="font-medium text-fg">{j.name}</div>
                    <div className="text-caption text-fg-secondary">
                      Job ID: {j.id} · {new Date(j.timestamp).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="small"
                      icon={RotateCcw}
                      loading={retryingId === j.id}
                      onClick={() => void handleRetryDlq(j.id)}
                    >
                      Retry Job
                    </Button>
                    <Button
                      variant="secondary"
                      size="small"
                      icon={Eye}
                      onClick={() =>
                        void modal.response({
                          tone: 'info',
                          title: `DLQ Job: ${j.name}`,
                          message: JSON.stringify(j.data, null, 2),
                        })
                      }
                    >
                      Inspect
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
