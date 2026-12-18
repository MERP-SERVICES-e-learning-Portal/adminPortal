import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Bot, Eye, Plus } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useModal, useToast } from '@/components/ui';
import { backendApi, type AutomationRuleItem, type DlqJobItem } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

export default function AutomationPage({ mode = 'rules' }: { mode?: 'rules' | 'dlq' }) {
  const toast = useToast();
  const modal = useModal();
  const [courseId, setCourseId] = useState('');
  const [trigger, setTrigger] = useState('course.completed');
  const [actionType, setActionType] = useState('WEBHOOK');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [rules, setRules] = useState<AutomationRuleItem[]>([]);
  const [dlqJobs, setDlqJobs] = useState<DlqJobItem[]>([]);
  const [loading, setLoading] = useState(false);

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

  const loadRules = async () => {
    if (!courseId.trim()) return;
    setLoading(true);
    try {
      setRules(await backendApi.automation.listRules(courseId.trim()));
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to load rules', 'danger');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId.trim()) return;
    try {
      await backendApi.automation.createRule(courseId.trim(), {
        trigger,
        actionType,
        configJson: webhookUrl ? { url: webhookUrl } : {},
      });
      toast('Automation rule created');
      await loadRules();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to create rule', 'danger');
    }
  };

  const handleToggle = async (rule: AutomationRuleItem) => {
    try {
      await backendApi.automation.toggleRule(rule.id, !rule.isActive);
      await loadRules();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Toggle failed', 'danger');
    }
  };

  const isDlq = mode === 'dlq';

  return (
    <div className="space-y-6">
      <PageHeader
        title={isDlq ? 'Failed Background Jobs' : 'Automation Rules'}
        description={
          isDlq
            ? 'Inspect background jobs that failed to complete and review their details.'
            : 'Configure event-driven course automation rules and notification triggers.'
        }
      />

      {!isDlq && (
        <Card className="space-y-4 p-5">
        <h2 className="text-title-sm font-semibold">Course Automation Rules</h2>
        <form onSubmit={(e) => void handleCreate(e)} className="grid gap-3 md:grid-cols-4">
          <TextInput
            label="Course ID"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            placeholder="Paste course ID"
          />
          <TextInput
            label="Trigger Event"
            value={trigger}
            onChange={(e) => setTrigger(e.target.value)}
            placeholder="course.completed"
          />
          <TextInput
            label="Action Type"
            value={actionType}
            onChange={(e) => setActionType(e.target.value)}
            placeholder="WEBHOOK"
          />
          <TextInput
            label="Webhook URL (optional)"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://hooks.example.com/lms"
          />
          <div className="flex gap-2 md:col-span-4">
            <Button type="button" variant="secondary" onClick={() => void loadRules()} loading={loading}>
              Load rules
            </Button>
            <Button type="submit" icon={Plus}>
              Add automation rule
            </Button>
          </div>
        </form>

        {rules.length === 0 ? (
          <EmptyState icon={Bot} title="No rules loaded" description="Enter a Course ID to inspect or add rules." />
        ) : (
          <div className="space-y-2">
            {rules.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-lg border border-line p-3">
                <div>
                  <span className="font-medium">{r.trigger}</span> &rarr; <Badge tone="brand">{r.actionType}</Badge>
                </div>
                <Button size="small" variant="secondary" onClick={() => void handleToggle(r)}>
                  {r.isActive ? 'Disable' : 'Enable'}
                </Button>
              </div>
            ))}
          </div>
        )}
        </Card>
      )}

      {isDlq && (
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
                        details: [{ label: 'Job ID', value: job.id, mono: true }],
                        rawPayload: JSON.stringify(job.data, null, 2),
                      })
                    }
                  >
                    Inspect Payload
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
