import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, RefreshCw } from 'lucide-react';
import { AccountDashboard } from '@/components/dashboard/AccountDashboard';
import { SuperAdminDashboard } from '@/components/dashboard/SuperAdminDashboard';
import { Badge, Button, EmptyState, PageHeader, PageSkeleton } from '@/components/ui';
import { backendApi } from '@/lib/backendApi';
import { getRolePolicy } from '@/lib/rbac';
import { useAuth } from '@/store/AuthContext';

export default function DashboardPage() {
  const { user, can } = useAuth();
  const queryClient = useQueryClient();
  const isSuperAdmin = can('dashboard:platform');
  const policy = getRolePolicy(user?.role);

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => backendApi.admin.getDashboard(),
    refetchInterval: 30_000,
  });

  const handleRefreshAll = () => {
    void refetch();
    void queryClient.invalidateQueries({ queryKey: [isSuperAdmin ? 'super-admin' : 'account-dash'] });
  };

  const title = isSuperAdmin
    ? 'Platform Command Center'
    : `Welcome back, ${user?.fullName?.split(' ')[0] || 'Administrator'}`;

  const description = isSuperAdmin
    ? 'Monitor platform health, review pending approvals, and track recent activity.'
    : `${user?.organization?.name || 'Your Workspace'} · Live overview of courses, learners, and progress.`;

  return (
    <div className="space-y-8">
      <PageHeader
        title={title}
        description={description}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge tone={policy.badgeTone} dot>
              {policy.label}
            </Badge>
            <Button to="/reports" variant="secondary" icon={BarChart3}>
              Reports
            </Button>
            <Button
              variant="secondary"
              icon={RefreshCw}
              onClick={handleRefreshAll}
              loading={isFetching}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <PageSkeleton />
      ) : isError || !data ? (
        <EmptyState
          title="Unable to load dashboard metrics"
          description="Check your connection or backend API availability and try again."
          action={
            <Button onClick={handleRefreshAll} loading={isFetching}>
              Retry
            </Button>
          }
        />
      ) : isSuperAdmin ? (
        <SuperAdminDashboard summary={data} />
      ) : user ? (
        <AccountDashboard summary={data} />
      ) : null}
    </div>
  );
}
