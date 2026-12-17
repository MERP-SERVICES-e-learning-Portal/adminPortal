import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, ClipboardList, FolderKanban, Megaphone, RefreshCw } from 'lucide-react';
import { AccountDashboard } from '@/components/dashboard/AccountDashboard';
import { SuperAdminDashboard } from '@/components/dashboard/SuperAdminDashboard';
import { Badge, Button, Card, EmptyState, PageHeader, PageSkeleton } from '@/components/ui';
import { backendApi } from '@/lib/backendApi';
import { useAuth } from '@/store/AuthContext';

export default function DashboardPage() {
  const { user, can } = useAuth();
  const queryClient = useQueryClient();
  const isSuperAdmin = can('dashboard:platform');

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => backendApi.admin.getDashboard(),
  });

  const { data: engagementSummary } = useQuery({
    queryKey: ['engagement', 'summary'],
    queryFn: () => backendApi.admin.getEngagementSummary(),
  });

  const handleRefreshAll = () => {
    void refetch();
    void queryClient.invalidateQueries({ queryKey: [isSuperAdmin ? 'super-admin' : 'account-dash'] });
    void queryClient.invalidateQueries({ queryKey: ['engagement', 'summary'] });
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const title = `${greeting}, ${user?.fullName || 'Administrator'}`;

  const description = isSuperAdmin
    ? 'Platform-wide command center: governance approvals, infrastructure telemetry, engagement health, and audit trail.'
    : `Your workspace for ${user?.organization?.name || 'your organization'} — courses, email campaigns, forms, and learner engagement.`;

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

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-body-sm font-semibold text-fg">Quick Actions:</span>
            {can('courses:write') && (
              <Button to="/courses" variant="secondary" icon={BookOpen}>
                Courses
              </Button>
            )}
            {can('marketing:manage') && (
              <Button to="/email-marketing" variant="secondary" icon={Megaphone}>
                Email Campaign
              </Button>
            )}
            {can('forms:manage') && (
              <Button to="/forms" variant="secondary" icon={ClipboardList}>
                Event Form
              </Button>
            )}
            {can('storage:manage') && (
              <Button to="/storage" variant="secondary" icon={FolderKanban}>
                Document Vault
              </Button>
            )}
          </div>
          {engagementSummary && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="warning">At-Risk: {engagementSummary.atRiskCount + engagementSummary.criticalCount}</Badge>
              <Badge tone="success">Mail Sent 24h: {engagementSummary.emailsSent24h}</Badge>
              {engagementSummary.emailsFailed24h > 0 && (
                <Badge tone="danger">Mail Failed: {engagementSummary.emailsFailed24h}</Badge>
              )}
            </div>
          )}
        </div>
      </Card>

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
