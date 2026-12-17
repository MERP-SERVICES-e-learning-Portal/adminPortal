import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ShieldOff, Users } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, SearchField, useToast } from '@/components/ui';
import { PaginationBar } from '@/components/PaginationBar';
import { backendApi, type StudentSummaryItem } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

export default function StudentsPage() {
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const { data, isFetching: loading, refetch } = useQuery({
    queryKey: ['students', query.trim(), page],
    queryFn: ({ signal }) => backendApi.admin.listStudents({ page, limit: 20, q: query.trim(), signal }),
  });

  const suspendMutation = useMutation({
    mutationFn: (student: StudentSummaryItem) =>
      backendApi.admin.requestSuspendUser(student.id, `Suspension requested for ${student.email}`),
    onSuccess: () => toast('Suspension request submitted to Super Admin vetting queue'),
    onError: (err) => toast(err instanceof ApiError ? err.message : 'Failed to request suspension', 'danger'),
  });

  const students = data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learners & Verification Status"
        description="Organization learners backed by PostgreSQL with Maker-Checker suspension governance."
        actions={
          <Button variant="secondary" onClick={() => void refetch()} loading={loading}>
            Refresh
          </Button>
        }
      />

      <SearchField
        value={query}
        onChange={(v) => {
          setQuery(v);
          setPage(1);
        }}
        placeholder="Filter by name or email..."
        className="max-w-sm"
      />

      {students.length === 0 && !loading ? (
        <EmptyState
          icon={Users}
          title="No learners found"
          description="Registered students in your organization will appear here."
        />
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {students.map((s) => (
            <div
              key={s.id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-fg">{s.fullName}</span>
                  <Badge tone={s.verificationStatus === 'VERIFIED' ? 'success' : 'warning'}>
                    {s.verificationStatus}
                  </Badge>
                  {!s.isActive && <Badge tone="danger">SUSPENDED</Badge>}
                </div>
                <p className="text-caption text-fg-secondary">
                  {s.email} · {s._count.enrollments} enrollments
                </p>
              </div>

              {s.isActive && (
                <Button
                  size="small"
                  variant="ghost"
                  icon={ShieldOff}
                  onClick={() => suspendMutation.mutate(s)}
                >
                  Request Suspend
                </Button>
              )}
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
