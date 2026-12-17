import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, Mail, Play, RotateCcw, Search, Send, Users } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useToast } from '@/components/ui';
import { PaginationBar } from '@/components/PaginationBar';
import { backendApi, type AtRiskEnrollmentItem, type EmailDeliveryLogItem } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

type RiskFilter = 'ALL' | 'WARNING' | 'AT_RISK' | 'CRITICAL';
type MailStatusFilter = 'ALL' | 'QUEUED' | 'SENT' | 'FAILED';

const RISK_TONE: Record<AtRiskEnrollmentItem['engagementRisk'], 'neutral' | 'warning' | 'danger'> = {
  HEALTHY: 'neutral',
  WARNING: 'warning',
  AT_RISK: 'warning',
  CRITICAL: 'danger',
};

const MAIL_TONE: Record<EmailDeliveryLogItem['status'], 'neutral' | 'success' | 'danger'> = {
  QUEUED: 'neutral',
  SENT: 'success',
  FAILED: 'danger',
};

export default function EngagementPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [riskPage, setRiskPage] = useState(1);
  const [mailPage, setMailPage] = useState(1);
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('ALL');
  const [mailStatusFilter, setMailStatusFilter] = useState<MailStatusFilter>('ALL');
  const [riskQuery, setRiskQuery] = useState('');
  const [mailQuery, setMailQuery] = useState('');
  const [nudgingId, setNudgingId] = useState<string | null>(null);
  const [retryingLogId, setRetryingLogId] = useState<string | null>(null);

  const { data: summary, refetch: refetchSummary } = useQuery({
    queryKey: ['engagement', 'summary'],
    queryFn: () => backendApi.admin.getEngagementSummary(),
  });

  const { data: mailHealth, refetch: refetchMailHealth } = useQuery({
    queryKey: ['engagement', 'mail-health'],
    queryFn: () => backendApi.admin.getMailHealth(),
  });

  const {
    data: riskData,
    isFetching: riskLoading,
    refetch: refetchRisk,
  } = useQuery({
    queryKey: ['engagement', 'at-risk', riskPage, riskFilter, riskQuery],
    queryFn: ({ signal }) =>
      backendApi.admin.listAtRisk({
        page: riskPage,
        limit: 15,
        q: riskQuery || undefined,
        risk: riskFilter === 'ALL' ? undefined : riskFilter,
        signal,
      }),
  });

  const {
    data: mailData,
    isFetching: mailLoading,
    refetch: refetchMail,
  } = useQuery({
    queryKey: ['engagement', 'mail-logs', mailPage, mailQuery, mailStatusFilter],
    queryFn: ({ signal }) =>
      backendApi.admin.listMailLogs({
        page: mailPage,
        limit: 15,
        q: mailQuery || undefined,
        status: mailStatusFilter === 'ALL' ? undefined : mailStatusFilter,
        signal,
      }),
  });

  const retryMailMutation = useMutation({
    mutationFn: (logId: string) => backendApi.admin.retryMailLog(logId),
    onMutate: (logId) => setRetryingLogId(logId),
    onSuccess: () => {
      toast('Failed email requeued for delivery');
      void queryClient.invalidateQueries({ queryKey: ['engagement'] });
    },
    onError: (err) => {
      toast(err instanceof ApiError ? err.message : 'Failed to retry email', 'danger');
    },
    onSettled: () => setRetryingLogId(null),
  });

  const scanMutation = useMutation({
    mutationFn: () => backendApi.admin.runEngagementScan(),
    onSuccess: (res) => {
      toast(`Engagement scan complete (${res.nudged} learner${res.nudged === 1 ? '' : 's'} nudged)`);
      void queryClient.invalidateQueries({ queryKey: ['engagement'] });
    },
    onError: (err) => {
      toast(err instanceof ApiError ? err.message : 'Failed to run engagement scan', 'danger');
    },
  });

  const nudgeMutation = useMutation({
    mutationFn: (enrollmentId: string) => backendApi.admin.nudgeLearner(enrollmentId),
    onMutate: (enrollmentId) => setNudgingId(enrollmentId),
    onSuccess: () => {
      toast('Priority engagement nudge queued for delivery');
      void queryClient.invalidateQueries({ queryKey: ['engagement'] });
    },
    onError: (err) => {
      toast(err instanceof ApiError ? err.message : 'Failed to queue nudge', 'danger');
    },
    onSettled: () => setNudgingId(null),
  });

  const atRiskItems = riskData?.items ?? [];
  const mailLogs = mailData?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Engagement Tracker & Smart Mail"
        description="Monitor inactive or stalled learners across 3-day, 7-day, and 14-day risk tiers and inspect automated mail delivery logs."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {mailHealth && (
              <Badge tone={mailHealth.ok ? 'success' : 'danger'}>
                {mailHealth.ok
                  ? `SMTP Ready (${mailHealth.host}:${mailHealth.port})`
                  : `SMTP Offline (${mailHealth.host}:${mailHealth.port})`}
              </Badge>
            )}
            <Button
              variant="secondary"
              onClick={() => {
                void refetchSummary();
                void refetchMailHealth();
                void refetchRisk();
                void refetchMail();
              }}
              loading={riskLoading || mailLoading}
            >
              Refresh
            </Button>
            <Button
              icon={Play}
              loading={scanMutation.isPending}
              onClick={() => scanMutation.mutate()}
            >
              Run Engagement Scan
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">Healthy</div>
          <div className="mt-1 text-title-md font-semibold text-accent-green">
            {summary?.healthyCount ?? '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">Warning (3d+)</div>
          <div className="mt-1 text-title-md font-semibold text-fg">
            {summary?.warningCount ?? '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">At-Risk (7d+)</div>
          <div className="mt-1 text-title-md font-semibold text-accent-amber">
            {summary?.atRiskCount ?? '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">Critical (14d+)</div>
          <div className="mt-1 text-title-md font-semibold text-accent-red">
            {summary?.criticalCount ?? '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">Mail Sent (24h)</div>
          <div className="mt-1 text-title-md font-semibold text-accent-blue">
            {summary?.emailsSent24h ?? '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">Mail Failed (24h)</div>
          <div className="mt-1 text-title-md font-semibold text-accent-red">
            {summary?.emailsFailed24h ?? '—'}
          </div>
        </Card>
      </div>

      <section className="space-y-3">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <BellRing size={18} className="text-accent-blue" />
            <h2 className="text-title-sm font-semibold">At-Risk &amp; Inactive Learners</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'WARNING', 'AT_RISK', 'CRITICAL'] as const).map((tier) => (
              <Button
                key={tier}
                variant={riskFilter === tier ? 'primary' : 'secondary'}
                onClick={() => {
                  setRiskFilter(tier);
                  setRiskPage(1);
                }}
              >
                {tier === 'ALL' ? 'All' : tier.replace('_', '-')}
              </Button>
            ))}
            <div className="w-56">
              <TextInput
                label=""
                placeholder="Search learner or course..."
                value={riskQuery}
                onChange={(e) => {
                  setRiskQuery(e.target.value);
                  setRiskPage(1);
                }}
              />
            </div>
          </div>
        </div>

        {atRiskItems.length === 0 && !riskLoading ? (
          <EmptyState
            icon={Users}
            title="All active learners are on track"
            description="No enrollments match the selected inactivity filter."
          />
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            {atRiskItems.map((item) => {
              const daysInactive = Math.max(
                0,
                Math.floor((Date.now() - new Date(item.lastActivityAt).getTime()) / 86_400_000),
              );
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-fg">{item.user.fullName}</span>
                      <Badge tone={RISK_TONE[item.engagementRisk]}>
                        {item.engagementRisk} (Tier {item.engagementTier})
                      </Badge>
                      <Badge tone="neutral">{item.progressPct}% complete</Badge>
                      <Badge tone="neutral">{daysInactive}d inactive</Badge>
                    </div>
                    <p className="text-caption text-fg-secondary">
                      {item.user.email} · Course: <strong>{item.course.title}</strong> · Last active{' '}
                      {new Date(item.lastActivityAt).toLocaleString()}
                      {item.lastNudgedAt
                        ? ` · Last nudged ${new Date(item.lastNudgedAt).toLocaleString()}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      icon={Send}
                      loading={nudgingId === item.id && nudgeMutation.isPending}
                      onClick={() => nudgeMutation.mutate(item.id)}
                    >
                      Send Priority Nudge
                    </Button>
                  </div>
                </div>
              );
            })}
          </Card>
        )}

        {riskData && riskData.totalPages > 1 && (
          <PaginationBar
            page={riskData.page}
            totalPages={riskData.totalPages}
            total={riskData.total}
            onPageChange={setRiskPage}
          />
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Mail size={18} className="text-accent-blue" />
            <h2 className="text-title-sm font-semibold">Smart Mail Delivery Logs</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'QUEUED', 'SENT', 'FAILED'] as const).map((status) => (
              <Button
                key={status}
                variant={mailStatusFilter === status ? 'primary' : 'secondary'}
                onClick={() => {
                  setMailStatusFilter(status);
                  setMailPage(1);
                }}
              >
                {status}
              </Button>
            ))}
            <Search size={16} className="text-fg-secondary" />
            <div className="w-64">
              <TextInput
                label=""
                placeholder="Search recipient or subject..."
                value={mailQuery}
                onChange={(e) => {
                  setMailQuery(e.target.value);
                  setMailPage(1);
                }}
              />
            </div>
          </div>
        </div>

        {mailLogs.length === 0 && !mailLoading ? (
          <EmptyState
            icon={Mail}
            title="No mail deliveries logged yet"
            description="Transactional, verification, and engagement emails will appear here once dispatched."
          />
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            {mailLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-fg">{log.subject}</span>
                    <Badge tone={MAIL_TONE[log.status]}>{log.status}</Badge>
                    <Badge tone="neutral">{log.category}</Badge>
                  </div>
                  <p className="text-caption text-fg-secondary">
                    To: {log.toEmail} ·{' '}
                    {log.sentAt
                      ? `Sent ${new Date(log.sentAt).toLocaleString()}`
                      : `Queued ${new Date(log.createdAt).toLocaleString()}`}
                    {log.errorMessage ? ` · Error: ${log.errorMessage}` : ''}
                  </p>
                </div>
                {log.status === 'FAILED' && log.category !== 'OTP' && (
                  <Button
                    variant="secondary"
                    icon={RotateCcw}
                    loading={retryingLogId === log.id && retryMailMutation.isPending}
                    onClick={() => retryMailMutation.mutate(log.id)}
                  >
                    Retry
                  </Button>
                )}
              </div>
            ))}
          </Card>
        )}

        {mailData && mailData.totalPages > 1 && (
          <PaginationBar
            page={mailData.page}
            totalPages={mailData.totalPages}
            total={mailData.total}
            onPageChange={setMailPage}
          />
        )}
      </section>
    </div>
  );
}
