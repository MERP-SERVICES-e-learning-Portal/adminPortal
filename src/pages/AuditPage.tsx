import { useCallback, useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, useToast } from '@/components/ui';
import { backendApi, type BackendAuditLog } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

export default function AuditPage() {
  const toast = useToast();
  const [logs, setLogs] = useState<BackendAuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setLogs(await backendApi.superAdmin.listAuditLogs());
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Audit logs require Super Admin access', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Immutable Audit Log"
        description="Cryptographically ordered governance, verification, and system mutation trail."
        actions={
          <Button variant="secondary" onClick={() => void load()} loading={loading}>
            Refresh
          </Button>
        }
      />

      {logs.length === 0 && !loading ? (
        <EmptyState icon={ScrollText} title="No audit events" description="Governance actions will appear here." />
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {logs.map((entry) => (
            <div key={entry.id} className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="brand">{entry.action}</Badge>
                  <span className="text-caption text-fg-secondary">
                    {entry.resourceType} · <code>{entry.resourceId}</code>
                  </span>
                </div>
                <p className="text-caption text-fg-tertiary">
                  Actor: {entry.actor ? `${entry.actor.fullName} (${entry.actor.role})` : 'System'}
                </p>
              </div>
              <span className="text-caption text-fg-tertiary">
                {new Date(entry.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
