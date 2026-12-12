import { useCallback, useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, FileCheck2, ShieldCheck, Users } from 'lucide-react';
import { Badge, Button, Card, PageHeader, useToast } from '@/components/ui';
import { backendApi, type AdminDashboardSummary } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';
import { useAuth } from '@/store/AuthContext';

export default function DashboardPage() {
  const { user, hasRole } = useAuth();
  const toast = useToast();
  const [data, setData] = useState<AdminDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await backendApi.admin.getDashboard());
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to load dashboard', 'danger');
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
        title={`Welcome, ${user?.fullName || 'Administrator'}`}
        description={`Live operational overview for ${user?.organization?.name || 'your organization'}.`}
        actions={
          <Button variant="secondary" onClick={() => void load()} loading={loading}>
            Refresh KPIs
          </Button>
        }
      />

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-5">
              <div className="flex items-center gap-2 text-caption text-fg-secondary">
                <Users size={15} /> Total Learners
              </div>
              <div className="mt-2 text-title-lg font-semibold tabular">{data.totalStudents}</div>
              <p className="mt-1 text-caption text-fg-tertiary">
                {data.verifiedStudents} KYC verified
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2 text-caption text-fg-secondary">
                <BookOpen size={15} /> Courses
              </div>
              <div className="mt-2 text-title-lg font-semibold tabular">
                {data.coursesByStatus.published} Published
              </div>
              <p className="mt-1 text-caption text-fg-tertiary">
                {data.coursesByStatus.draft} draft · {data.coursesByStatus.archived} archived
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2 text-caption text-fg-secondary">
                <CheckCircle2 size={15} /> Enrollments
              </div>
              <div className="mt-2 text-title-lg font-semibold tabular">{data.totalEnrollments}</div>
              <p className="mt-1 text-caption text-fg-tertiary">
                {data.completionRatePct}% completion rate
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2 text-caption text-fg-secondary">
                <ShieldCheck size={15} /> Governance Queue
              </div>
              <div className="mt-2 text-title-lg font-semibold tabular">
                {data.pendingApprovalsCount} Approvals
              </div>
              <p className="mt-1 text-caption text-fg-tertiary">
                {data.pendingKycCount} pending KYC reviews
              </p>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {hasRole('ORG_ADMIN', 'SUPER_ADMIN') && (
              <Card className="flex items-center justify-between gap-4 p-5">
                <div>
                  <div className="flex items-center gap-2">
                    <FileCheck2 size={18} className="text-fg-brand" />
                    <h2 className="text-title-sm font-semibold">KYC Verification Queue</h2>
                    <Badge tone={data.pendingKycCount > 0 ? 'warning' : 'success'}>
                      {data.pendingKycCount} pending
                    </Badge>
                  </div>
                  <p className="mt-1 text-body-sm text-fg-secondary">
                    Inspect private S3 identity documents and submit vetted learners to Super Admin.
                  </p>
                </div>
                <Button to="/verifications" size="small">
                  Review KYC
                </Button>
              </Card>
            )}

            {hasRole('SUPER_ADMIN') && (
              <Card className="flex items-center justify-between gap-4 p-5">
                <div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={18} className="text-fg-brand" />
                    <h2 className="text-title-sm font-semibold">Super Admin Vetting</h2>
                    <Badge tone={data.pendingApprovalsCount > 0 ? 'brand' : 'success'}>
                      {data.pendingApprovalsCount} awaiting
                    </Badge>
                  </div>
                  <p className="mt-1 text-body-sm text-fg-secondary">
                    Four-Eyes Maker-Checker approval for course publishing, KYC, and user actions.
                  </p>
                </div>
                <Button to="/approvals" size="small">
                  Open Queue
                </Button>
              </Card>
            )}
          </div>
        </>
      )}
    </div>
  );
}
