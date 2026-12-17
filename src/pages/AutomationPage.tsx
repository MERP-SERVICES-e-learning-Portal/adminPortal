import { useEffect, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Bot, Plus, RefreshCw } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SectionHeader,
  Skeleton,
  TextInput,
  useToast,
} from '@/components/ui';
import { backendApi, type AutomationRuleItem } from '@/lib/backendApi';
import { formatDateTime } from '@/lib/format';
import { ApiError } from '@/lib/http';
import { useAuth } from '@/store/AuthContext';

const TRIGGER_OPTIONS = [
  { value: 'course.completed', label: 'Course Completed' },
  { value: 'lesson.completed', label: 'Lesson Completed' },
  { value: 'enrollment.created', label: 'Learner Enrolled' },
] as const;

const ACTION_OPTIONS = [
  { value: 'WEBHOOK', label: 'Send Webhook' },
  { value: 'EMAIL_NUDGE', label: 'Send Email Reminder' },
  { value: 'ISSUE_CERTIFICATE', label: 'Issue Certificate' },
] as const;

function labelForTrigger(trigger: string): string {
  return TRIGGER_OPTIONS.find((t) => t.value === trigger)?.label ?? trigger;
}

function labelForAction(action: string): string {
  return ACTION_OPTIONS.find((a) => a.value === action)?.label ?? action;
}

export default function AutomationPage() {
  const toast = useToast();
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const canViewQueue = can('platform:ops');

  const [courseId, setCourseId] = useState('');
  const [trigger, setTrigger] = useState('course.completed');
  const [actionType, setActionType] = useState('WEBHOOK');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const coursesQuery = useQuery({
    queryKey: ['automation', 'courses'],
    queryFn: () => backendApi.admin.listOrgCourses({ page: 1, limit: 50 }),
  });

  const courses = coursesQuery.data?.items ?? [];

  useEffect(() => {
    if (!courseId && courses.length > 0) {
      setCourseId(courses[0].id);
    }
  }, [courseId, courses]);

  const rulesQuery = useQuery({
    queryKey: ['automation', 'rules', courseId],
    queryFn: () => backendApi.automation.listRules(courseId),
    enabled: Boolean(courseId),
  });

  const dlqQuery = useQuery({
    queryKey: ['automation', 'dlq'],
    queryFn: () => backendApi.automation.listDlq(),
    enabled: canViewQueue,
    retry: 1,
  });

  const rules = rulesQuery.data ?? [];
  const dlqJobs = dlqQuery.data ?? [];

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) {
      toast('Select a course first', 'danger');
      return;
    }
    setSubmitting(true);
    try {
      await backendApi.automation.createRule(courseId, {
        trigger,
        actionType,
        configJson: webhookUrl.trim() ? { url: webhookUrl.trim() } : {},
      });
      toast('Automation rule added');
      setWebhookUrl('');
      await queryClient.invalidateQueries({ queryKey: ['automation', 'rules', courseId] });
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to create rule', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (rule: AutomationRuleItem) => {
    try {
      await backendApi.automation.toggleRule(rule.id, !rule.isActive);
      toast(rule.isActive ? 'Automation paused' : 'Automation activated');
      await queryClient.invalidateQueries({ queryKey: ['automation', 'rules', courseId] });
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Unable to update automation', 'danger');
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Automations"
        description="Set up automatic actions when learners enroll, finish lessons, or complete courses."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Create Rule */}
        <Card className="space-y-5 p-6 lg:col-span-5">
          <SectionHeader
            title="New Automation"
            subtitle="Choose a course, trigger, and automatic action"
          />
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
            <div>
              <label htmlFor="auto-course" className="mb-1.5 block text-label-md text-fg">
                Course
              </label>
              <select
                id="auto-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                disabled={courses.length === 0}
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-body-md text-fg"
              >
                {courses.length === 0 ? (
                  <option value="">No courses available</option>
                ) : (
                  courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label htmlFor="auto-trigger" className="mb-1.5 block text-label-md text-fg">
                When this happens
              </label>
              <select
                id="auto-trigger"
                value={trigger}
                onChange={(e) => setTrigger(e.target.value)}
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-body-md text-fg"
              >
                {TRIGGER_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="auto-action" className="mb-1.5 block text-label-md text-fg">
                Do this automatically
              </label>
              <select
                id="auto-action"
                value={actionType}
                onChange={(e) => setActionType(e.target.value)}
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-body-md text-fg"
              >
                {ACTION_OPTIONS.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>

            {actionType === 'WEBHOOK' && (
              <TextInput
                label="Destination URL"
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://hooks.example.com/merp"
              />
            )}

            <Button type="submit" fullWidth icon={Plus} loading={submitting} disabled={!courseId}>
              Create Automation
            </Button>
          </form>
        </Card>

        {/* Right: Active Rules for selected course */}
        <Card className="space-y-5 p-6 lg:col-span-7">
          <SectionHeader
            title="Active Rules"
            subtitle={
              courses.find((c) => c.id === courseId)?.title || 'Select a course to view its rules'
            }
            action={
              <Button
                size="small"
                variant="ghost"
                icon={RefreshCw}
                loading={rulesQuery.isFetching}
                onClick={() => void rulesQuery.refetch()}
                disabled={!courseId}
              >
                Refresh
              </Button>
            }
          />

          {rulesQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : rules.length === 0 ? (
            <EmptyState
              icon={Bot}
              title="No automations yet"
              description="Create your first rule on the left to automate actions for this course."
            />
          ) : (
            <div className="divide-y divide-line rounded-xl border border-line">
              {rules.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-fg">{labelForTrigger(r.trigger)}</span>
                      <span className="text-fg-tertiary">→</span>
                      <Badge tone="brand">{labelForAction(r.actionType)}</Badge>
                      <Badge tone={r.isActive ? 'success' : 'neutral'} dot>
                        {r.isActive ? 'Active' : 'Paused'}
                      </Badge>
                    </div>
                    <p className="text-caption text-fg-tertiary">
                      Created {formatDateTime(r.createdAt)}
                    </p>
                  </div>
                  <Button size="small" variant="secondary" onClick={() => void handleToggle(r)}>
                    {r.isActive ? 'Pause' : 'Activate'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {canViewQueue && (
        <Card className="space-y-4 p-6">
          <SectionHeader
            title="Failed Background Tasks"
            subtitle="Automated tasks that could not be delivered after retries"
            action={
              <Button
                size="small"
                variant="secondary"
                icon={RefreshCw}
                loading={dlqQuery.isFetching}
                onClick={() => void dlqQuery.refetch()}
              >
                Refresh
              </Button>
            }
          />
          {dlqJobs.length === 0 ? (
            <EmptyState
              icon={AlertTriangle}
              title="All background tasks healthy"
              description="No failed automation jobs are waiting in the queue."
            />
          ) : (
            <div className="divide-y divide-line rounded-xl border border-line">
              {dlqJobs.map((job) => (
                <div key={job.id} className="space-y-1 p-4 text-body-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-fg">{job.name}</span>
                    <Badge tone="danger">Failed</Badge>
                  </div>
                  <p className="text-caption text-fg-secondary">
                    Task requires attention in system logs.
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
