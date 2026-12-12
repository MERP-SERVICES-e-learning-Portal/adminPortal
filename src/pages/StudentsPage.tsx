import { useCallback, useEffect, useState } from 'react';
import { ShieldOff, Users } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, SearchField, useToast } from '@/components/ui';
import { backendApi, type StudentSummaryItem } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

export default function StudentsPage() {
  const toast = useToast();
  const [students, setStudents] = useState<StudentSummaryItem[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setStudents(await backendApi.admin.listStudents());
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to load students', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const requestSuspend = async (student: StudentSummaryItem) => {
    try {
      await backendApi.admin.requestSuspendUser(
        student.id,
        `Suspension requested for ${student.email}`,
      );
      toast('Suspension request submitted to Super Admin vetting queue');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to request suspension', 'danger');
    }
  };

  const filtered = students.filter(
    (s) =>
      !query.trim() ||
      s.fullName.toLowerCase().includes(query.trim().toLowerCase()) ||
      s.email.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learners & Verification Status"
        description="Organization learners backed by PostgreSQL with Maker-Checker suspension governance."
        actions={
          <Button variant="secondary" onClick={() => void load()} loading={loading}>
            Refresh
          </Button>
        }
      />

      <SearchField
        value={query}
        onChange={setQuery}
        placeholder="Filter by name or email..."
        className="max-w-sm"
      />

      {filtered.length === 0 && !loading ? (
        <EmptyState
          icon={Users}
          title="No learners found"
          description="Registered students in your organization will appear here."
        />
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {filtered.map((s) => (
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
                  onClick={() => void requestSuspend(s)}
                >
                  Request Suspend
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
