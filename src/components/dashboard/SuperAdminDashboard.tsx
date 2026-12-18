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
import { backendApi, type AdminDashboardSummary } from '@/lib/backendApi';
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
  SUSPEND_USER: { label: 'Suspend User', tone: 'danger' },
  APPROVE_USER_KYC: { label: 'Approve KYC', tone: 'info' },
  CREATE_AUTOMATION_RULE: { label: 'Automation Rule', tone: 'brand' },
};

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
    { label: 'Draft', value: summary.coursesByStatus.draft, detail: 'In authoring' },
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
              <span className="text-title-sm font-semibold">Platform Governance &amp; Ops</span>
              <Badge tone="brand">SUPER ADMIN</Badge>
              <Badge tone={allSystemsHealthy ? 'success' : 'danger'} dot>
                {telemetry ? (allSystemsHealthy ? 'All Systems Operational' : 'Degraded Telemetry') : 'Checking Health'}
              </Badge>
            </div>
            <p className="mt-1 text-body-sm text-fg-secondary">
              {presence
                ? `${presence.onlineCount} users online · ${presence.activeSessions} active sessions`
                : 'Cross-tenant governance, Four-Eyes Maker-Checker approvals, and immutable audit stream.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button to="/approvals" size="small" variant="primary" icon={ShieldAlert}>
            Approvals ({approvals.length || summary.pendingApprovalsCount})
          </Button>
          <Button to="/platform" size="small" variant="secondary" icon={Server}>
            Platform Ops
          </Button>
          <Button to="/audit" size="small" variant="ghost" icon={ScrollText}>
            Audit Log
          </Button>
          <Button size="small" variant="ghost" onClick={onRefreshAll} loading={isRefreshing}>
            Sync
          </Button>
        </div>
      </Card>

      {/* Primary Platform KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={ShieldCheck}
          accent={summary.pendingApprovalsCount > 0 ? 'orange' : 'green'}
          label="Maker-Checker Queue"
          value={String(summary.pendingApprovalsCount)}
          suffix="pending"
          to="/approvals"
          footer={`${summary.pendingKycCount} KYC reviews awaiting vetting`}
        />
        <StatCard
          icon={Radio}
          accent={allSystemsHealthy ? 'green' : 'red'}
          label="Live Sessions"
          value={presence ? String(presence.activeSessions) : '—'}
          suffix={presence ? `(${presence.onlineCount} online)` : undefined}
          to="/platform"
          footer={
            telemetry
              ? `PG ${telemetry.postgres.activeConnections}/${telemetry.postgres.maxConnections} conns`
              : 'Telemetry loading…'
          }
        />
        <StatCard
          icon={Users}
          accent="blue"
          label="Platform Learners"
          value={formatCompactNumber(summary.totalStudents)}
          to="/students"
          footer={`${summary.verifiedStudents} verified (${verifiedPct}%)`}
        />
        <StatCard
          icon={BookOpen}
          accent="violet"
          label="Total Enrollments"
          value={formatCompactNumber(summary.totalEnrollments)}
          to="/courses"
          footer={`${summary.coursesByStatus.published} published · ${summary.completionRatePct}% completion`}
        />
      </div>

      {/* Main Split Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 7 cols: Approvals + Infrastructure */}
        <div className="space-y-6 lg:col-span-7">
          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <SectionHeader
                title="Four-Eyes Approval Queue"
                subtitle="High-risk mutations requiring Super Admin sign-off"
                action={
                  <Button to="/approvals" size="small" variant="ghost">
                    Manage all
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
                    title="Approval queue is clear"
                    description="No course publications, KYC approvals, or user suspensions are awaiting review."
                  />
                </div>
              ) : (
                approvals.slice(0, 5).map((item) => {
                  const meta = ACTION_LABELS[item.actionType] ?? {
                    label: item.actionType,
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
                          <span className="truncate font-mono text-caption text-fg-secondary">
                            {item.targetResourceId}
                          </span>
                        </span>
                      }
                      subtitle={
                        item.maker
                          ? `Requested by ${item.maker.fullName} (${item.maker.role})`
                          : item.reason || 'Awaiting checker decision'
                      }
                      trailing={formatDateTime(item.createdAt)}
                      trailingSub={item.status}
                    />
                  );
                })
              )}
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeader
              title="Infrastructure Telemetry"
              subtitle="Database, cache, and object storage readiness"
              action={
                <Button to="/platform" size="small" variant="ghost">
                  Open Ops
                </Button>
              }
            />
            {telemetry ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-caption font-medium text-fg-secondary">
                      <Database size={14} /> PostgreSQL
                    </span>
                    <Badge tone={telemetry.postgres.healthy ? 'success' : 'danger'} dot>
                      {telemetry.postgres.healthy ? 'Up' : 'Down'}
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
                      label={`${telemetry.postgres.activeConnections}/${telemetry.postgres.maxConnections} connections`}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-caption font-medium text-fg-secondary">
                      <Activity size={14} /> Redis Cache
                    </span>
                    <Badge tone={telemetry.redis.healthy ? 'success' : 'danger'} dot>
                      {telemetry.redis.healthy ? 'Up' : 'Down'}
                    </Badge>
                  </div>
                  <div className="mt-2 text-title-sm font-semibold tabular">
                    {telemetry.redis.usedMemoryHuman || '—'}
                  </div>
                  <p className="mt-1 text-caption text-fg-tertiary">In-memory queue &amp; sessions</p>
                </div>

                <div className="rounded-xl border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-caption font-medium text-fg-secondary">
                      <HardDrive size={14} /> Storage &amp; Backups
                    </span>
                    <Badge tone={telemetry.s3.healthy ? 'success' : 'danger'} dot>
                      {telemetry.s3.healthy ? 'Up' : 'Down'}
                    </Badge>
                  </div>
                  <div className="mt-2 text-body-sm font-semibold">
                    {telemetry.lastBackupAt ? formatDateTime(telemetry.lastBackupAt) : 'No backup yet'}
                  </div>
                  <p className="mt-1 text-caption text-fg-tertiary">
                    {telemetry.postgres.pgvectorHnswReady ? 'pgvector HNSW ready' : 'pgvector indexing'}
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

        {/* Right 5 cols: Course Distribution + Audit Trail */}
        <div className="space-y-6 lg:col-span-5">
          <Card className="p-5">
            <SectionHeader
              title="Catalog &amp; Completion"
              subtitle="Platform-wide course status and learner progress"
            />
            <div className="mt-4 flex items-center gap-5">
              <ProgressRing value={summary.completionRatePct} size={74} stroke={7}>
                <span className="text-body-sm font-semibold tabular">{summary.completionRatePct}%</span>
              </ProgressRing>
              <div className="flex-1 space-y-2 text-body-sm">
                <div className="flex justify-between">
                  <span className="text-fg-secondary">Completed enrollments</span>
                  <span className="font-semibold tabular">{summary.completedEnrollments}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-fg-secondary">Total enrollments</span>
                  <span className="font-semibold tabular">{summary.totalEnrollments}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-fg-secondary">KYC verified rate</span>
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
                title="Immutable Audit Stream"
                subtitle="Latest privileged actions"
                action={
                  <Button to="/audit" size="small" variant="ghost">
                    Full log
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
                <div className="p-5 text-body-sm text-fg-tertiary">No audit events recorded yet.</div>
              ) : (
                auditLogs.map((log) => (
                  <ListRow
                    key={log.id}
                    to="/audit"
                    title={<span className="font-mono text-caption font-semibold">{log.action}</span>}
                    subtitle={
                      log.actor
                        ? `${log.actor.fullName} · ${log.resourceType}`
                        : `${log.resourceType} (${log.resourceId})`
                    }
                    trailing={formatDateTime(log.createdAt)}
                  />
                ))
              )}
            </div>
            <CardFooter className="flex items-center justify-between px-5 py-3 text-caption text-fg-tertiary">
              <span>Tamper-evident Super Admin trail</span>
              <span className="tabular">{auditQuery.data?.total ?? 0} total events</span>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
