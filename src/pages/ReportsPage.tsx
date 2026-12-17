import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  BarChart3,
  BookOpen,
  CreditCard,
  Download,
  MailCheck,
  RefreshCw,
  Users,
} from 'lucide-react';
import {
  Badge,
  BarChart,
  Button,
  Card,
  EmptyState,
  PageHeader,
  PageSkeleton,
  ProgressRing,
  SectionHeader,
  Skeleton,
  StatCard,
} from '@/components/ui';
import { backendApi } from '@/lib/backendApi';
import { exportCsv } from '@/lib/csv';
import { formatCompactNumber, formatDateTime, formatNGN } from '@/lib/format';
import { useAuth } from '@/store/AuthContext';

const LIVE_POLL_MS = 30_000;

export default function ReportsPage() {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const canViewCommerce = can('commerce:read');
  const canViewStudents = can('students:read');

  const dashboardQuery = useQuery({
    queryKey: ['reports', 'dashboard'],
    queryFn: () => backendApi.admin.getDashboard(),
    refetchInterval: LIVE_POLL_MS,
  });

  const engagementQuery = useQuery({
    queryKey: ['reports', 'engagement'],
    queryFn: () => backendApi.admin.getEngagementSummary(),
    refetchInterval: LIVE_POLL_MS,
  });

  const coursesQuery = useQuery({
    queryKey: ['reports', 'courses'],
    queryFn: () => backendApi.admin.listOrgCourses({ page: 1, limit: 25 }),
    refetchInterval: LIVE_POLL_MS,
  });

  const commerceQuery = useQuery({
    queryKey: ['reports', 'commerce'],
    queryFn: () => backendApi.commerce.listOrders({ page: 1, limit: 25 }),
    enabled: canViewCommerce,
    refetchInterval: LIVE_POLL_MS,
  });

  const atRiskQuery = useQuery({
    queryKey: ['reports', 'at-risk'],
    queryFn: () => backendApi.admin.listAtRisk({ page: 1, limit: 25 }),
    refetchInterval: LIVE_POLL_MS,
  });

  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['reports'] });
  };

  if (dashboardQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Reports &amp; Analytics"
          description="Real-time performance metrics, learner progress, and exportable reports."
        />
        <PageSkeleton />
      </div>
    );
  }

  const summary = dashboardQuery.data;
  if (!summary) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Reports &amp; Analytics"
          description="Real-time performance metrics, learner progress, and exportable reports."
        />
        <EmptyState
          icon={BarChart3}
          title="Unable to load report data"
          description="Please check your connection and try refreshing."
          action={<Button onClick={handleRefresh}>Retry</Button>}
        />
      </div>
    );
  }

  const engagement = engagementQuery.data;
  const courses = coursesQuery.data?.items ?? [];
  const commerce = commerceQuery.data;
  const atRiskItems = atRiskQuery.data?.items ?? [];

  const verifiedPct =
    summary.totalStudents > 0
      ? Math.round((summary.verifiedStudents / summary.totalStudents) * 100)
      : 0;

  const courseStatusChart = [
    { label: 'Live', value: summary.coursesByStatus.published },
    { label: 'Draft', value: summary.coursesByStatus.draft },
    { label: 'Archived', value: summary.coursesByStatus.archived },
  ];

  const engagementChart = engagement
    ? [
        { label: 'On Track', value: engagement.healthyCount },
        { label: 'Slowing', value: engagement.warningCount },
        { label: 'At Risk', value: engagement.atRiskCount },
        { label: 'Needs Help', value: engagement.criticalCount },
      ]
    : [];

  const ordersChart = commerce
    ? commerce.orders.slice(0, 6).map((o) => ({
        label: o.user.fullName.split(' ')[0] || 'Order',
        value: Math.round(o.amountCents / 100),
      }))
    : [];

  const handleExportCourses = () => {
    exportCsv(
      'courses-report.csv',
      [
        { header: 'Course Title', value: (c) => c.title },
        { header: 'Category', value: (c) => c.category || 'General' },
        { header: 'Status', value: (c) => c.status },
        { header: 'Price (NGN)', value: (c) => Math.round(c.priceCents / 100) },
        { header: 'Pass Mark (%)', value: (c) => c.passingScore },
        { header: 'Created', value: (c) => formatDateTime(c.createdAt) },
      ],
      courses,
    );
  };

  const handleExportEngagement = () => {
    exportCsv(
      'learner-engagement-report.csv',
      [
        { header: 'Learner', value: (r) => r.user.fullName },
        { header: 'Email', value: (r) => r.user.email },
        { header: 'Course', value: (r) => r.course.title },
        { header: 'Progress (%)', value: (r) => r.progressPct },
        { header: 'Engagement Status', value: (r) => r.engagementRisk },
        { header: 'Last Active', value: (r) => formatDateTime(r.lastActivityAt) },
      ],
      atRiskItems,
    );
  };

  const handleExportOrders = () => {
    if (!commerce) return;
    exportCsv(
      'sales-orders-report.csv',
      [
        { header: 'Customer', value: (o) => o.user.fullName },
        { header: 'Email', value: (o) => o.user.email },
        { header: 'Course', value: (o) => o.course.title },
        { header: 'Amount (NGN)', value: (o) => Math.round(o.amountCents / 100) },
        { header: 'Discount Code', value: (o) => o.coupon?.code ?? '' },
        { header: 'Status', value: (o) => o.status },
        { header: 'Date', value: (o) => formatDateTime(o.createdAt) },
      ],
      commerce.orders,
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports &amp; Analytics"
        description="Live performance metrics across courses, learners, and sales — updated automatically every 30 seconds."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="success" dot>
              Live Data
            </Badge>
            <Button
              variant="secondary"
              icon={RefreshCw}
              loading={dashboardQuery.isFetching || engagementQuery.isFetching}
              onClick={handleRefresh}
            >
              Refresh Now
            </Button>
          </div>
        }
      />

      {/* Real-time KPI strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Users}
          accent="blue"
          label={canViewStudents ? 'Total Learners' : 'Total Enrollments'}
          value={formatCompactNumber(canViewStudents ? summary.totalStudents : summary.totalEnrollments)}
          footer={
            canViewStudents
              ? `${summary.verifiedStudents} verified (${verifiedPct}%)`
              : `${summary.completedEnrollments} completed`
          }
        />
        <StatCard
          icon={Award}
          accent="green"
          label="Course Completion"
          value={`${summary.completionRatePct}%`}
          footer={`${summary.completedEnrollments} of ${summary.totalEnrollments} enrollments`}
        />
        <StatCard
          icon={BookOpen}
          accent="violet"
          label="Live Courses"
          value={String(summary.coursesByStatus.published)}
          footer={`${summary.coursesByStatus.draft} drafts · ${summary.coursesByStatus.archived} archived`}
        />
        {canViewCommerce ? (
          <StatCard
            icon={CreditCard}
            accent="orange"
            label="Total Revenue"
            value={commerce ? formatNGN(commerce.totalRevenueCents / 100) : '—'}
            footer={commerce ? `${commerce.paidOrdersCount} paid orders` : 'Loading sales…'}
          />
        ) : (
          <StatCard
            icon={MailCheck}
            accent="orange"
            label="Reminders Sent Today"
            value={engagement ? String(engagement.emailsSent24h) : '—'}
            footer={engagement ? `${engagement.emailsFailed24h} failed` : 'Loading…'}
          />
        )}
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <SectionHeader
            title="Course Portfolio Breakdown"
            subtitle="Live count of published, draft, and archived courses"
            action={
              <Button size="small" variant="ghost" icon={Download} onClick={handleExportCourses} disabled={courses.length === 0}>
                Export CSV
              </Button>
            }
          />
          <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
            <ProgressRing value={summary.completionRatePct} size={84} stroke={8}>
              <span className="text-body-sm font-semibold tabular">{summary.completionRatePct}%</span>
            </ProgressRing>
            <div className="flex-1">
              <BarChart data={courseStatusChart} height={170} label="Courses by status" />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <SectionHeader
            title="Learner Engagement Cohorts"
            subtitle="Real-time distribution of learner activity"
            action={
              <Button size="small" variant="ghost" icon={Download} onClick={handleExportEngagement} disabled={atRiskItems.length === 0}>
                Export CSV
              </Button>
            }
          />
          {engagement ? (
            <div className="mt-4 space-y-4">
              <BarChart data={engagementChart} height={170} label="Learner engagement breakdown" />
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2.5 text-body-sm">
                <span className="text-fg-secondary">Reminder emails sent in last 24h</span>
                <span className="font-semibold tabular">
                  {engagement.emailsSent24h} sent · {engagement.emailsFailed24h} failed
                </span>
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <Skeleton className="h-48 w-full" />
            </div>
          )}
        </Card>
      </div>

      {/* Revenue Chart + Export Center */}
      <div className="grid gap-6 lg:grid-cols-12">
        {canViewCommerce && (
          <Card className="p-5 lg:col-span-7">
            <SectionHeader
              title="Recent Sales Activity"
              subtitle="Latest paid course orders (NGN)"
              action={
                <Button
                  size="small"
                  variant="ghost"
                  icon={Download}
                  onClick={handleExportOrders}
                  disabled={!commerce || commerce.orders.length === 0}
                >
                  Export CSV
                </Button>
              }
            />
            {commerce && ordersChart.length > 0 ? (
              <div className="mt-4">
                <BarChart data={ordersChart} unit="₦" height={180} label="Recent order amounts" />
              </div>
            ) : (
              <div className="mt-4">
                <EmptyState
                  icon={CreditCard}
                  title="No orders to chart yet"
                  description="Completed course purchases will populate this chart automatically."
                />
              </div>
            )}
          </Card>
        )}

        <Card className={`p-5 ${canViewCommerce ? 'lg:col-span-5' : 'lg:col-span-12'}`}>
          <SectionHeader
            title="Downloadable Reports"
            subtitle="Export live snapshots as spreadsheets (CSV)"
          />
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-line bg-surface p-3.5">
              <div>
                <p className="text-label-lg text-fg">Course Catalog Report</p>
                <p className="text-caption text-fg-secondary">{courses.length} courses loaded</p>
              </div>
              <Button size="small" variant="secondary" icon={Download} onClick={handleExportCourses} disabled={courses.length === 0}>
                CSV
              </Button>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-line bg-surface p-3.5">
              <div>
                <p className="text-label-lg text-fg">Learner Engagement Report</p>
                <p className="text-caption text-fg-secondary">{atRiskItems.length} tracked learners</p>
              </div>
              <Button size="small" variant="secondary" icon={Download} onClick={handleExportEngagement} disabled={atRiskItems.length === 0}>
                CSV
              </Button>
            </div>
            {canViewCommerce && (
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface p-3.5">
                <div>
                  <p className="text-label-lg text-fg">Sales &amp; Orders Report</p>
                  <p className="text-caption text-fg-secondary">
                    {commerce ? `${commerce.orders.length} recent orders` : 'Loading…'}
                  </p>
                </div>
                <Button
                  size="small"
                  variant="secondary"
                  icon={Download}
                  onClick={handleExportOrders}
                  disabled={!commerce || commerce.orders.length === 0}
                >
                  CSV
                </Button>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
