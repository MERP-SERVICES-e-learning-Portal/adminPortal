import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, Mail, Send, Users } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, useToast } from '@/components/ui';
import { PaginationBar } from '@/components/PaginationBar';
import { backendApi, type AtRiskEnrollmentItem, type EmailDeliveryLogItem } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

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
  const [nudgingId, setNudgingId] = useState<string | null>(null);

  const {
    data: riskData,
    isFetching: riskLoading,
    refetch: refetchRisk,
  } = useQuery({
    queryKey: ['engagement', 'at-risk', riskPage],
    queryFn: ({ signal }) => backendApi.admin.listAtRisk({ page: riskPage, limit: 15, signal }),
  });

  const {
    data: mailData,
    isFetching: mailLoading,
    refetch: refetchMail,
  } = useQuery({
    queryKey: ['engagement', 'mail-logs', mailPage],
    queryFn: ({ signal }) => backendApi.admin.listMailLogs({ page: mailPage, limit: 15, signal }),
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
          <Button
            variant="secondary"
            onClick={() => {
              void refetchRisk();
              void refetchMail();
            }}
            loading={riskLoading || mailLoading}
          >
            Refresh
          </Button>
        }
      />

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BellRing size={18} className="text-accent-blue" />
          <h2 className="text-title-sm font-semibold">At-Risk &amp; Inactive Learners</h2>
        </div>

        {atRiskItems.length === 0 && !riskLoading ? (
          <EmptyState
            icon={Users}
            title="All active learners are on track"
            description="No enrollments currently fall into Warning, At-Risk, or Critical inactivity tiers."
          />
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            {atRiskItems.map((item) => (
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
            ))}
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
        <div className="flex items-center gap-2">
          <Mail size={18} className="text-accent-blue" />
          <h2 className="text-title-sm font-semibold">Smart Mail Delivery Logs</h2>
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
                    To: {log.recipient} ·{' '}
                    {log.sentAt
                      ? `Sent ${new Date(log.sentAt).toLocaleString()}`
                      : `Queued ${new Date(log.createdAt).toLocaleString()}`}
                    {log.errorMessage ? ` · Error: ${log.errorMessage}` : ''}
                  </p>
                </div>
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
