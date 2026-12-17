import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight, BookOpen, CalendarDays, FolderKanban, Landmark, Mail, Megaphone, RefreshCw,
  Sparkles, UserPlus,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AccountDashboard } from '@/components/dashboard/AccountDashboard';
import { SuperAdminDashboard } from '@/components/dashboard/SuperAdminDashboard';
import { Badge, Button, Card, EmptyState, PageSkeleton, useModal } from '@/components/ui';
import { backendApi } from '@/lib/backendApi';
import { getRolePolicy } from '@/lib/rbac';
import { useAuth } from '@/store/AuthContext';

export default function DashboardPage() {
  const { user, can } = useAuth();
  const modal = useModal();
  const queryClient = useQueryClient();
  const isSuperAdmin = can('dashboard:platform');
  const policy = getRolePolicy(user?.role);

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

  const launchpad = [
    can('onboarding:manage') && {
      to: '/onboarding',
      label: 'Onboarding',
      caption: 'Manage cohort & partner intake',
      icon: UserPlus,
      tone: 'text-fg-brand bg-brand-subtle',
    },
    can('courses:write') && {
      to: '/courses',
      label: 'Courses',
      caption: 'Publish modules & curriculum',
      icon: BookOpen,
      tone: 'text-accent-blue bg-tint-info',
    },
    can('assessments:manage') && {
      to: '/ai-grading',
      label: 'AI Grading',
      caption: 'Generate quizzes & review rubrics',
      icon: Sparkles,
      tone: 'text-fg-brand bg-brand-subtle',
    },
    can('marketing:manage') && {
      to: '/email-marketing',
      label: 'Email Marketing',
      caption: 'Launch audience campaigns',
      icon: Megaphone,
      tone: 'text-fg-success bg-tint-success',
    },
    can('forms:manage') && {
      to: '/forms',
      label: 'Events',
      caption: 'Event registration & attendance',
      icon: CalendarDays,
      tone: 'text-fg-warning bg-highlight',
    },
    can('commerce:read') && {
      to: '/finance',
      label: 'Finance Tracker',
      caption: 'Revenue ledger & settlements',
      icon: Landmark,
      tone: 'text-fg-success bg-tint-success',
    },
    can('storage:manage') && {
      to: '/storage',
      label: 'Document Storage',
      caption: 'Course assets & contact imports',
      icon: FolderKanban,
      tone: 'text-fg-secondary bg-subtle',
    },
  ].filter(Boolean) as Array<{
    to: string;
    label: string;
    caption: string;
    icon: typeof BookOpen;
    tone: string;
  }>;

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden border-line bg-canvas p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={policy.badgeTone} dot>
                {policy.label}
              </Badge>
              <Badge tone="neutral">{user?.organization?.name || 'MERP Academy'}</Badge>
              <Badge tone="success" dot>
                Live Sync
              </Badge>
            </div>
            <h1 className="text-h1 text-fg">{title}</h1>
            <p className="max-w-2xl text-body-md text-fg-secondary">
              {isSuperAdmin
                ? 'Platform-wide command center for governance approvals, infrastructure telemetry, learner engagement, and audit integrity.'
                : `Operational command center for ${user?.organization?.name || 'your organization'} — onboarding, courses, AI grading, finance, and engagement.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {data && (
              <Button
                variant="secondary"
                onClick={() =>
                  void modal.inspect({
                    title: 'Workspace Telemetry Snapshot',
                    subtitle: `${user?.organization?.name || 'MERP Academy'} · ${policy.label}`,
                    badge: { label: 'LIVE', tone: 'success' },
                    details: [
                      { label: 'Account Role', value: `${policy.label} (${policy.scopeLabel})` },
                      { label: 'Total Learners', value: String(data.totalStudents) },
                      { label: 'Published Courses', value: String(data.coursesByStatus.published) },
                      { label: 'Completion Rate', value: `${data.completionRatePct}%` },
                      {
                        label: 'At-Risk Learners',
                        value: engagementSummary
                          ? String(engagementSummary.atRiskCount + engagementSummary.criticalCount)
                          : '—',
                      },
                      {
                        label: 'Emails Sent (24h)',
                        value: engagementSummary ? String(engagementSummary.emailsSent24h) : '—',
                      },
                      {
                        label: 'Emails Failed (24h)',
                        value: engagementSummary ? String(engagementSummary.emailsFailed24h) : '—',
                      },
                    ],
                  })
                }
              >
                System Snapshot
              </Button>
            )}
            <Button variant="primary" icon={RefreshCw} onClick={handleRefreshAll} loading={isFetching}>
              Refresh
            </Button>
          </div>
        </div>

        {engagementSummary && (
          <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
            <Link
              to="/engagement"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-caption font-medium text-fg transition hover:border-line-strong"
            >
              <span className="h-2 w-2 rounded-full bg-accent-orange" />
              At-Risk Learners: {engagementSummary.atRiskCount + engagementSummary.criticalCount}
            </Link>
            <Link
              to="/mail-delivery"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-caption font-medium text-fg transition hover:border-line-strong"
            >
              <Mail size={12} className="text-fg-success" aria-hidden />
              Mail Sent (24h): {engagementSummary.emailsSent24h}
            </Link>
            {engagementSummary.emailsFailed24h > 0 && (
              <Link
                to="/mail-delivery"
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-tint-danger px-3 py-1 text-caption font-medium text-fg-danger"
              >
                Mail Failures: {engagementSummary.emailsFailed24h}
              </Link>
            )}
          </div>
        )}
      </Card>

      {launchpad.length > 0 && (
        <section aria-label="Workspace Launchpad" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {launchpad.slice(0, 4).map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="group flex items-center gap-3.5 rounded-xl border border-line bg-canvas p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md"
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${item.tone}`}>
                  <Icon size={18} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-title-md font-semibold text-fg">{item.label}</div>
                  <div className="truncate text-caption text-fg-secondary">{item.caption}</div>
                </div>
                <ArrowRight
                  size={15}
                  className="shrink-0 text-icon-secondary transition-transform group-hover:translate-x-0.5 group-hover:text-fg"
                  aria-hidden
                />
              </Link>
            );
          })}
        </section>
      )}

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
