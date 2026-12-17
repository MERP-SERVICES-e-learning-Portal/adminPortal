import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  BookOpen,
  Database,
  HardDrive,
  Radio,
  ScrollText,
  Server,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Badge,
  BarChart,
  Button,
  Card,
  CardFooter,
  EmptyState,
  ListRow,
  ProgressBar,
  ProgressRing,
  SectionHeader,
  Skeleton,
  StatCard,
} from '@/components/ui';
import { backendApi, type AdminDashboardSummary, type ApprovalRequestItem } from '@/lib/backendApi';
import { formatCompactNumber, formatDateTime } from '@/lib/format';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

const ACTION_LABELS: Record<string, { label: string; tone: 'brand' | 'warning' | 'danger' | 'info' }> = {
  PUBLISH_COURSE: { label: 'Publish Course', tone: 'brand' },
  ARCHIVE_COURSE: { label: 'Archive Course', tone: 'warning' },
  SUSPEND_USER: { label: 'Suspend Account', tone: 'danger' },
  APPROVE_USER_KYC: { label: 'Verify Identity', tone: 'info' },
  CREATE_AUTOMATION_RULE: { label: 'New Automation', tone: 'brand' },
};

function describeApprovalTarget(item: ApprovalRequestItem): string {
  const payload = item.payloadJson ?? {};
  const candidate = payload.title ?? payload.fullName ?? payload.email ?? payload.name;
  if (typeof candidate === 'string' && candidate.trim().length > 0) {
    return candidate.trim();
  }
  return item.reason?.trim() || 'Ready for your review';
}

function formatAuditAction(action: string): string {
  return action
    .toLowerCase()
    .split('_')
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ''))
    .join(' ');
}

export function SuperAdminDashboard({
  summary,
  onRefreshAll,
  isRefreshing,
}: {
  summary: AdminDashboardSummary;
  onRefreshAll: () => void;
  isRefreshing: boolean;
}) {
  const telemetryQuery = useQuery({
    queryKey: ['super-admin', 'telemetry'],
    queryFn: () => backendApi.platformOps.getTelemetry(),
    retry: 1,
  });

  const presenceQuery = useQuery({
    queryKey: ['super-admin', 'presence'],
    queryFn: () => backendApi.platformOps.getPresence(),
    retry: 1,
  });

  const approvalsQuery = useQuery({
    queryKey: ['super-admin', 'approvals-preview'],
    queryFn: () => backendApi.superAdmin.listPendingApprovals(),
    retry: 1,
  });

  const auditQuery = useQuery({
    queryKey: ['super-admin', 'audit-preview'],
    queryFn: () => backendApi.superAdmin.listAuditLogs({ page: 1, limit: 6 }),
    retry: 1,
  });

  const telemetry = telemetryQuery.data;
  const presence = presenceQuery.data;
  const approvals = approvalsQuery.data ?? [];
  const auditLogs = auditQuery.data?.items ?? [];

  const allSystemsHealthy = telemetry
    ? telemetry.postgres.healthy && telemetry.redis.healthy && telemetry.s3.healthy
    : true;

  const verifiedPct =
    summary.totalStudents > 0
      ? Math.round((summary.verifiedStudents / summary.totalStudents) * 100)
      : 0;

  const courseChartData = [
    { label: 'Published', value: summary.coursesByStatus.published, detail: 'Live courses' },
    { label: 'Draft', value: summary.coursesByStatus.draft, detail: 'In progress' },
    { label: 'Archived', value: summary.coursesByStatus.archived, detail: 'Retired' },
  ];

  return (
    <div className="space-y-6">
      {/* Platform Command Bar */}
      <Card className="flex flex-col gap-4 border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-fg-brand">
            <ShieldCheck size={22} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-title-sm font-semibold">Platform Overview</span>
              <Badge tone="brand">Super Admin</Badge>
              <Badge tone={allSystemsHealthy ? 'success' : 'danger'} dot>
                {telemetry ? (allSystemsHealthy ? 'All Systems Healthy' : 'Attention Needed') : 'Checking Status'}
              </Badge>
            </div>
            <p className="mt-1 text-body-sm text-fg-secondary">
              {presence
                ? `${presence.onlineCount} people online right now · ${presence.activeSessions} active sessions`
                : 'Review pending team requests, monitor platform health, and track recent activity.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button to="/approvals" size="small" variant="primary" icon={ShieldAlert}>
            Approvals ({approvals.length || summary.pendingApprovalsCount})
          </Button>
          <Button to="/platform" size="small" variant="secondary" icon={Server}>
            System Health
          </Button>
          <Button to="/audit" size="small" variant="ghost" icon={ScrollText}>
            Activity Log
          </Button>
          <Button size="small" variant="ghost" onClick={onRefreshAll} loading={isRefreshing}>
            Refresh
          </Button>
        </div>
      </Card>

      {/* Primary Platform KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={ShieldCheck}
          accent={summary.pendingApprovalsCount > 0 ? 'orange' : 'green'}
          label="Pending Approvals"
          value={String(summary.pendingApprovalsCount)}
          suffix="waiting"
          to="/approvals"
          footer={`${summary.pendingKycCount} identity checks awaiting review`}
        />
        <StatCard
          icon={Radio}
          accent={allSystemsHealthy ? 'green' : 'red'}
          label="Active Sessions"
          value={presence ? String(presence.activeSessions) : '—'}
          suffix={presence ? `(${presence.onlineCount} online)` : undefined}
          to="/platform"
          footer={
            telemetry
              ? `${telemetry.postgres.activeConnections} of ${telemetry.postgres.maxConnections} database slots used`
              : 'Checking system status…'
          }
        />
        <StatCard
          icon={Users}
          accent="blue"
          label="Total Learners"
          value={formatCompactNumber(summary.totalStudents)}
          to="/students"
          footer={`${summary.verifiedStudents} verified (${verifiedPct}%)`}
        />
        <StatCard
          icon={BookOpen}
          accent="violet"
          label="Course Enrollments"
          value={formatCompactNumber(summary.totalEnrollments)}
          to="/courses"
          footer={`${summary.coursesByStatus.published} live courses · ${summary.completionRatePct}% completed`}
        />
      </div>

      {/* Main Split Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 7 cols: Approvals + Infrastructure */}
        <div className="space-y-6 lg:col-span-7">
          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <SectionHeader
                title="Requests Awaiting Your Approval"
                subtitle="Actions submitted by team admins that need your sign-off"
                action={
                  <Button to="/approvals" size="small" variant="ghost">
                    View all
                  </Button>
                }
              />
            </div>
            <div className="divide-y divide-line">
              {approvalsQuery.isLoading ? (
                <div className="space-y-3 p-5">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : approvals.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={ShieldCheck}
                    title="You're all caught up"
                    description="No course publications, identity approvals, or account actions are waiting right now."
                  />
                </div>
              ) : (
                approvals.slice(0, 5).map((item) => {
                  const meta = ACTION_LABELS[item.actionType] ?? {
                    label: formatAuditAction(item.actionType),
                    tone: 'neutral' as const,
                  };
                  return (
                    <ListRow
                      key={item.id}
                      to="/approvals"
                      chevron
                      title={
                        <span className="flex flex-wrap items-center gap-2">
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                          <span className="truncate font-medium text-fg">
                            {describeApprovalTarget(item)}
                          </span>
                        </span>
                      }
                      subtitle={
                        item.maker
                          ? `Requested by ${item.maker.fullName}`
                          : 'Waiting for your decision'
                      }
                      trailing={formatDateTime(item.createdAt)}
                      trailingSub="Pending"
                    />
                  );
                })
              )}
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeader
              title="System Health &amp; Backups"
              subtitle="Live status of your database, speed cache, and file storage"
              action={
                <Button to="/platform" size="small" variant="ghost">
                  Details
                </Button>
              }
            />
            {telemetry ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-caption font-medium text-fg-secondary">
                      <Database size={14} /> Database
                    </span>
                    <Badge tone={telemetry.postgres.healthy ? 'success' : 'danger'} dot>
                      {telemetry.postgres.healthy ? 'Healthy' : 'Issue'}
                    </Badge>
                  </div>
                  <div className="mt-2 text-title-sm font-semibold tabular">
                    {formatBytes(telemetry.postgres.databaseSizeBytes)}
                  </div>
                  <div className="mt-2">
                    <ProgressBar
                      size="sm"
                      tone="brand"
                      value={
                        telemetry.postgres.maxConnections > 0
                          ? (telemetry.postgres.activeConnections / telemetry.postgres.maxConnections) * 100
                          : 0
                      }
                      label={`${telemetry.postgres.activeConnections} of ${telemetry.postgres.maxConnections} active`}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-caption font-medium text-fg-secondary">
                      <Activity size={14} /> Speed Cache
                    </span>
                    <Badge tone={telemetry.redis.healthy ? 'success' : 'danger'} dot>
                      {telemetry.redis.healthy ? 'Healthy' : 'Issue'}
                    </Badge>
                  </div>
                  <div className="mt-2 text-title-sm font-semibold tabular">
                    {telemetry.redis.usedMemoryHuman || '—'}
                  </div>
                  <p className="mt-1 text-caption text-fg-tertiary">Memory in use</p>
                </div>

                <div className="rounded-xl border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-caption font-medium text-fg-secondary">
                      <HardDrive size={14} /> File Storage
                    </span>
                    <Badge tone={telemetry.s3.healthy ? 'success' : 'danger'} dot>
                      {telemetry.s3.healthy ? 'Healthy' : 'Issue'}
                    </Badge>
                  </div>
                  <div className="mt-2 text-body-sm font-semibold">
                    {telemetry.lastBackupAt ? formatDateTime(telemetry.lastBackupAt) : 'No backup yet'}
                  </div>
                  <p className="mt-1 text-caption text-fg-tertiary">
                    {telemetry.lastBackupAt ? 'Last backup completed' : 'Run a backup in System Health'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            )}
          </Card>
        </div>

        {/* Right 5 cols: Course Distribution + Activity Log */}
        <div className="space-y-6 lg:col-span-5">
          <Card className="p-5">
            <SectionHeader
              title="Courses &amp; Learner Progress"
              subtitle="Course availability and overall completion rate"
            />
            <div className="mt-4 flex items-center gap-5">
              <ProgressRing value={summary.completionRatePct} size={74} stroke={7}>
                <span className="text-body-sm font-semibold tabular">{summary.completionRatePct}%</span>
              </ProgressRing>
              <div className="flex-1 space-y-2 text-body-sm">
                <div className="flex justify-between">
                  <span className="text-fg-secondary">Completed courses</span>
                  <span className="font-semibold tabular">{summary.completedEnrollments}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-fg-secondary">Total enrollments</span>
                  <span className="font-semibold tabular">{summary.totalEnrollments}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-fg-secondary">Verified learners</span>
                  <span className="font-semibold tabular">{verifiedPct}%</span>
                </div>
              </div>
            </div>
            <div className="mt-5">
              <BarChart data={courseChartData} height={150} label="Courses by status" />
            </div>
          </Card>

          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <SectionHeader
                title="Recent Activity"
                subtitle="Latest actions taken across the platform"
                action={
                  <Button to="/audit" size="small" variant="ghost">
                    See all
                  </Button>
                }
              />
            </div>
            <div className="divide-y divide-line">
              {auditQuery.isLoading ? (
                <div className="space-y-3 p-5">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="p-5 text-body-sm text-fg-tertiary">No recent activity recorded yet.</div>
              ) : (
                auditLogs.map((log) => (
                  <ListRow
                    key={log.id}
                    to="/audit"
                    title={<span className="font-medium text-fg">{formatAuditAction(log.action)}</span>}
                    subtitle={
                      log.actor
                        ? `${log.actor.fullName} · ${formatAuditAction(log.resourceType)}`
                        : formatAuditAction(log.resourceType)
                    }
                    trailing={formatDateTime(log.createdAt)}
                  />
                ))
              )}
            </div>
            <CardFooter className="flex items-center justify-between px-5 py-3 text-caption text-fg-tertiary">
              <span>Full activity history</span>
              <span className="tabular">{auditQuery.data?.total ?? 0} recorded actions</span>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
