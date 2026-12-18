import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ScrollText } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader } from '@/components/ui';
import { PaginationBar } from '@/components/PaginationBar';
import { backendApi } from '@/lib/backendApi';

export default function AuditPage() {
  const [page, setPage] = useState(1);
  const { data, isFetching: loading, refetch } = useQuery({
    queryKey: ['audit-logs', page],
    queryFn: ({ signal }) => backendApi.superAdmin.listAuditLogs({ page, limit: 50, signal }),
  });
  const logs = data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Immutable Audit Log"
        description="Cryptographically ordered governance, verification, and system mutation trail."
        actions={
          <Button variant="secondary" onClick={() => void refetch()} loading={loading}>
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
                  <Badge tone="brand">{entry.action.replace(/_/g, ' ')}</Badge>
                  <span className="text-caption text-fg-secondary">
                    {entry.resourceType.replace(/_/g, ' ')}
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

      {data && (
        <PaginationBar
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
