import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { AccountDashboard } from '@/components/dashboard/AccountDashboard';
import { SuperAdminDashboard } from '@/components/dashboard/SuperAdminDashboard';
import { Button, EmptyState, PageHeader, PageSkeleton } from '@/components/ui';
import { backendApi } from '@/lib/backendApi';
import { useAuth } from '@/store/AuthContext';

export default function DashboardPage() {
  const { user, hasRole } = useAuth();
  const queryClient = useQueryClient();
  const isSuperAdmin = hasRole('SUPER_ADMIN');

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => backendApi.admin.getDashboard(),
  });

  const handleRefreshAll = () => {
    void refetch();
    void queryClient.invalidateQueries({ queryKey: [isSuperAdmin ? 'super-admin' : 'account-dash'] });
  };

  const title = isSuperAdmin
    ? 'Super Admin Command Center'
    : `Welcome, ${user?.fullName || 'Administrator'}`;

  const description = isSuperAdmin
    ? 'Platform-wide governance, Four-Eyes approvals, infrastructure telemetry, and audit trail.'
    : `Account & operational overview for ${user?.organization?.name || 'your organization'}.`;

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          <Button
            variant="secondary"
            icon={RefreshCw}
            onClick={handleRefreshAll}
            loading={isFetching}
          >
            Refresh
          </Button>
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
        <SuperAdminDashboard
          summary={data}
          onRefreshAll={handleRefreshAll}
          isRefreshing={isFetching}
        />
      ) : user ? (
        <AccountDashboard
          user={user}
          summary={data}
          onRefreshAll={handleRefreshAll}
          isRefreshing={isFetching}
        />
      ) : null}
    </div>
  );
}
