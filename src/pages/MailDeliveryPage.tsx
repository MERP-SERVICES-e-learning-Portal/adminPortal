import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Mail, RotateCcw, Search } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useModal, useToast } from '@/components/ui';
import { PaginationBar } from '@/components/PaginationBar';
import { backendApi, type EmailDeliveryLogItem } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

type MailStatusFilter = 'ALL' | 'QUEUED' | 'SENT' | 'FAILED';

const MAIL_TONE: Record<EmailDeliveryLogItem['status'], 'neutral' | 'success' | 'danger'> = {
  QUEUED: 'neutral',
  SENT: 'success',
  FAILED: 'danger',
};

export default function MailDeliveryPage() {
  const toast = useToast();
  const modal = useModal();
  const queryClient = useQueryClient();
  const [mailPage, setMailPage] = useState(1);
  const [mailStatusFilter, setMailStatusFilter] = useState<MailStatusFilter>('ALL');
  const [mailQuery, setMailQuery] = useState('');
  const [retryingLogId, setRetryingLogId] = useState<string | null>(null);

  const { data: summary, refetch: refetchSummary } = useQuery({
    queryKey: ['engagement', 'summary'],
    queryFn: () => backendApi.admin.getEngagementSummary(),
  });

  const { data: mailHealth, refetch: refetchHealth } = useQuery({
    queryKey: ['engagement', 'mail-health'],
    queryFn: () => backendApi.admin.getMailHealth(),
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
        limit: 20,
        q: mailQuery || undefined,
        status: mailStatusFilter === 'ALL' ? undefined : mailStatusFilter,
        signal,
      }),
  });

  const retryMailMutation = useMutation({
    mutationFn: (logId: string) => backendApi.admin.retryMailLog(logId),
    onMutate: (logId) => setRetryingLogId(logId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['engagement'] });
      void modal.response({
        tone: 'success',
        badge: 'QUEUED',
        title: 'Email Requeued',
        message: 'The failed email has been queued for redelivery.',
      });
    },
    onError: (err) =>
      void modal.response({
        tone: 'danger',
        title: 'Retry Failed',
        message: err instanceof ApiError ? err.message : 'Failed to retry email.',
      }),
    onSettled: () => setRetryingLogId(null),
  });

  const mailLogs = mailData?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mail Delivery & Health"
        description="Monitor transactional, verification, marketing, and engagement email deliveries with real-time mail service status."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {mailHealth && (
              <Badge tone={mailHealth.ok ? 'success' : 'danger'}>
                {mailHealth.ok
                  ? `Mail Service Ready (${mailHealth.host}:${mailHealth.port})`
                  : `Mail Service Offline (${mailHealth.host}:${mailHealth.port})`}
              </Badge>
            )}
            <Button
              variant="secondary"
              onClick={() => {
                void refetchSummary();
                void refetchHealth();
                void refetchMail();
              }}
              loading={mailLoading}
            >
              Refresh
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">Sent (Last 24h)</div>
          <div className="mt-1 text-title-md font-semibold text-accent-green">
            {summary?.emailsSent24h ?? '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">Failed (Last 24h)</div>
          <div className="mt-1 text-title-md font-semibold text-accent-red">
            {summary?.emailsFailed24h ?? '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">Mail Server</div>
          <div className="mt-1 truncate text-title-sm font-semibold">
            {mailHealth ? `${mailHealth.host}:${mailHealth.port}` : '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">Total Logged</div>
          <div className="mt-1 text-title-md font-semibold">{mailData?.total ?? '—'}</div>
        </Card>
      </div>

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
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
        </div>
        <div className="flex items-center gap-2">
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
          description="Transactional, verification, marketing, and engagement emails will appear here once dispatched."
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
              <div className="flex flex-wrap gap-2">
                <Button
                  size="small"
                  variant="secondary"
                  icon={Eye}
                  onClick={() =>
                    void modal.inspect({
                      title: log.subject,
                      subtitle: `To: ${log.toEmail}`,
                      badge: { label: log.status, tone: MAIL_TONE[log.status] },
                      details: [
                        { label: 'Log ID', value: log.id, mono: true },
                        { label: 'Recipient', value: log.toEmail },
                        { label: 'Category', value: log.category },
                        { label: 'Created', value: new Date(log.createdAt).toLocaleString() },
                        { label: 'Sent At', value: log.sentAt ? new Date(log.sentAt).toLocaleString() : 'Not sent' },
                        ...(log.errorMessage ? [{ label: 'Delivery Issue', value: log.errorMessage }] : []),
                      ],
                      rawPayload: log.errorMessage || undefined,
                    })
                  }
                >
                  Inspect
                </Button>
                {log.status === 'FAILED' && log.category !== 'OTP' && (
                  <Button
                    size="small"
                    variant="secondary"
                    icon={RotateCcw}
                    loading={retryingLogId === log.id && retryMailMutation.isPending}
                    onClick={() => retryMailMutation.mutate(log.id)}
                  >
                    Retry
                  </Button>
                )}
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
    </div>
  );
}
