import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Database, Download, KeyRound, Plus, Trash2, Webhook } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useModal, useToast } from '@/components/ui';
import { PaginationBar } from '@/components/PaginationBar';
import { backendApi } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** i).toFixed(1)} ${units[i]}`;
}

export default function PlatformOpsPage() {
  const toast = useToast();
  const modal = useModal();
  const queryClient = useQueryClient();
  const [backupPage, setBackupPage] = useState(1);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookEvents, setWebhookEvents] = useState('course.completed,certificate.issued,engagement.at_risk');
  const [apiKeyName, setApiKeyName] = useState('');
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);

  const { data: telemetry, refetch: refetchTelemetry } = useQuery({
    queryKey: ['platform', 'telemetry'],
    queryFn: () => backendApi.platformOps.getTelemetry(),
  });

  const { data: presence } = useQuery({
    queryKey: ['platform', 'presence'],
    queryFn: () => backendApi.platformOps.getPresence(),
    refetchInterval: 15_000,
  });

  const { data: backupsData, isFetching: backupsLoading } = useQuery({
    queryKey: ['platform', 'backups', backupPage],
    queryFn: ({ signal }) => backendApi.platformOps.listBackups({ page: backupPage, limit: 10, signal }),
  });

  const { data: webhooks = [] } = useQuery({
    queryKey: ['platform', 'webhooks'],
    queryFn: () => backendApi.platformOps.listWebhooks(),
  });

  const { data: apiKeys = [] } = useQuery({
    queryKey: ['platform', 'api-keys'],
    queryFn: () => backendApi.platformOps.listApiKeys(),
  });

  const backupMutation = useMutation({
    mutationFn: () => backendApi.platformOps.triggerBackup(),
    onSuccess: () => {
      toast('PostgreSQL S3 backup completed and SHA-256 verified');
      void queryClient.invalidateQueries({ queryKey: ['platform'] });
    },
    onError: (err) => toast(err instanceof ApiError ? err.message : 'Backup failed', 'danger'),
  });

  const createWebhookMutation = useMutation({
    mutationFn: () =>
      backendApi.platformOps.createWebhook({
        url: webhookUrl.trim(),
        events: webhookEvents
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    onSuccess: (ep) => {
      setWebhookUrl('');
      setCreatedSecret(`Webhook signing secret: ${ep.signingSecret}`);
      toast('Webhook endpoint registered');
      void queryClient.invalidateQueries({ queryKey: ['platform', 'webhooks'] });
    },
    onError: (err) => toast(err instanceof ApiError ? err.message : 'Failed to create webhook', 'danger'),
  });

  const createApiKeyMutation = useMutation({
    mutationFn: () =>
      backendApi.platformOps.createApiKey({
        name: apiKeyName.trim(),
        scopes: ['courses:read', 'enrollments:write', 'webhooks:read'],
        expiresInDays: 365,
      }),
    onSuccess: (key) => {
      setApiKeyName('');
      if (key.rawKey) setCreatedSecret(`API Key (copy now — shown once): ${key.rawKey}`);
      toast('Scoped API key generated');
      void queryClient.invalidateQueries({ queryKey: ['platform', 'api-keys'] });
    },
    onError: (err) => toast(err instanceof ApiError ? err.message : 'Failed to create API key', 'danger'),
  });

  const handleDownloadBackup = async (backupId: string) => {
    try {
      const res = await backendApi.platformOps.getBackupDownload(backupId);
      window.open(res.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to presign download', 'danger');
    }
  };

  const backups = backupsData?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Infrastructure, Backups & Developer Ops"
        description="Live PostgreSQL/Redis/S3 telemetry, automated SHA-256 S3 backups, HMAC-signed webhooks, scoped API keys, and live learner presence."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void refetchTelemetry()}>
              Refresh Telemetry
            </Button>
            <Button
              icon={Database}
              loading={backupMutation.isPending}
              onClick={() => backupMutation.mutate()}
            >
              Run S3 Backup Now
            </Button>
          </div>
        }
      />

      {createdSecret && (
        <Card className="border-accent-blue bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <code className="break-all text-body-sm font-semibold text-fg">{createdSecret}</code>
            <Button variant="secondary" onClick={() => setCreatedSecret(null)}>
              Dismiss
            </Button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">Postgres Size</div>
          <div className="mt-1 text-title-md font-semibold">
            {telemetry ? formatBytes(telemetry.postgres.databaseSizeBytes) : '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">DB Connections</div>
          <div className="mt-1 text-title-md font-semibold">
            {telemetry
              ? `${telemetry.postgres.activeConnections} / ${telemetry.postgres.maxConnections}`
              : '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">pgvector HNSW</div>
          <div className="mt-1">
            <Badge tone={telemetry?.postgres.pgvectorHnswReady ? 'success' : 'warning'}>
              {telemetry?.postgres.pgvectorHnswReady ? 'Indexed' : 'Pending'}
            </Badge>
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">Redis Memory</div>
          <div className="mt-1 text-title-md font-semibold">
            {telemetry?.redis.usedMemoryHuman ?? '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-caption text-fg-secondary">Online Learners</div>
          <div className="mt-1 text-title-md font-semibold text-accent-green">
            {presence?.onlineCount ?? 0}
          </div>
        </Card>
      </div>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Database size={18} className="text-accent-blue" />
          <h2 className="text-title-sm font-semibold">Automated S3 Backups (30-Day Retention)</h2>
        </div>
        {backups.length === 0 && !backupsLoading ? (
          <EmptyState
            icon={Database}
            title="No S3 backups recorded yet"
            description="Trigger an on-demand backup or wait for the scheduled nightly worker."
          />
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            {backups.map((b) => (
              <div
                key={b.id}
                className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-fg">{b.s3Key}</span>
                    <Badge
                      tone={
                        b.status === 'COMPLETED'
                          ? 'success'
                          : b.status === 'FAILED'
                            ? 'danger'
                            : 'neutral'
                      }
                    >
                      {b.status}
                    </Badge>
                    <Badge tone="neutral">{b.trigger}</Badge>
                  </div>
                  <p className="text-caption text-fg-secondary">
                    Size: {formatBytes(b.sizeBytes)} · Started{' '}
                    {new Date(b.startedAt).toLocaleString()}
                    {b.checksumSha256 ? ` · SHA-256: ${b.checksumSha256.slice(0, 12)}…` : ''}
                  </p>
                </div>
                {b.status === 'COMPLETED' && (
                  <Button
                    variant="secondary"
                    icon={Download}
                    onClick={() => void handleDownloadBackup(b.id)}
                  >
                    Download
                  </Button>
                )}
              </div>
            ))}
          </Card>
        )}
        {backupsData && backupsData.totalPages > 1 && (
          <PaginationBar
            page={backupsData.page}
            totalPages={backupsData.totalPages}
            total={backupsData.total}
            onPageChange={setBackupPage}
          />
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Webhook size={18} className="text-accent-blue" />
            <h2 className="text-title-sm font-semibold">HMAC-Signed Outbound Webhooks</h2>
          </div>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (webhookUrl.trim()) createWebhookMutation.mutate();
            }}
            className="space-y-3"
          >
            <TextInput
              label="Endpoint URL"
              placeholder="https://example.com/webhooks/merp"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
            />
            <TextInput
              label="Events (comma-separated)"
              value={webhookEvents}
              onChange={(e) => setWebhookEvents(e.target.value)}
            />
            <Button type="submit" icon={Plus} loading={createWebhookMutation.isPending}>
              Add Webhook
            </Button>
          </form>
          <div className="divide-y divide-line">
            {webhooks.map((w) => (
              <div key={w.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <div className="truncate font-medium text-fg">{w.url}</div>
                  <div className="text-caption text-fg-secondary">{w.events.join(', ')}</div>
                </div>
                <Button
                  variant="secondary"
                  icon={Trash2}
                  onClick={async () => {
                    const ok = await modal.confirm({
                      tone: 'danger',
                      badge: 'Destructive Action',
                      title: 'Remove Webhook Endpoint?',
                      message: 'Events will no longer be delivered to this endpoint.',
                      confirmLabel: 'Remove Webhook',
                      details: [
                        { label: 'URL', value: w.url, mono: true },
                        { label: 'Events', value: w.events.join(', ') },
                      ],
                    });
                    if (!ok) return;
                    try {
                      await backendApi.platformOps.deleteWebhook(w.id);
                      toast('Webhook removed');
                      void queryClient.invalidateQueries({ queryKey: ['platform', 'webhooks'] });
                    } catch (err) {
                      void modal.response({
                        tone: 'danger',
                        title: 'Removal Failed',
                        message: err instanceof ApiError ? err.message : 'Unable to remove webhook.',
                      });
                    }
                  }}
                >
                  Delete
                </Button>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2">
            <KeyRound size={18} className="text-accent-blue" />
            <h2 className="text-title-sm font-semibold">Scoped Organization API Keys</h2>
          </div>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (apiKeyName.trim()) createApiKeyMutation.mutate();
            }}
            className="flex flex-wrap gap-3"
          >
            <div className="min-w-[200px] flex-1">
              <TextInput
                label="Key Name"
                placeholder="Student Portal Production"
                value={apiKeyName}
                onChange={(e) => setApiKeyName(e.target.value)}
              />
            </div>
            <div className="self-end">
              <Button type="submit" icon={Plus} loading={createApiKeyMutation.isPending}>
                Mint Key
              </Button>
            </div>
          </form>
          <div className="divide-y divide-line">
            {apiKeys.map((k) => (
              <div key={k.id} className="flex items-center justify-between gap-2 py-2.5">
                <div>
                  <div className="flex items-center gap-2 font-medium text-fg">
                    <span>{k.name}</span>
                    <Badge tone={k.revokedAt ? 'danger' : 'success'}>
                      {k.revokedAt ? 'Revoked' : 'Active'}
                    </Badge>
                  </div>
                  <div className="text-caption text-fg-secondary">
                    <code>{k.keyPrefix}…</code> · {k.scopes.join(', ')}
                  </div>
                </div>
                {!k.revokedAt && (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      void backendApi.platformOps.revokeApiKey(k.id).then(() => {
                        toast('API key revoked');
                        void queryClient.invalidateQueries({ queryKey: ['platform', 'api-keys'] });
                      })
                    }
                  >
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
