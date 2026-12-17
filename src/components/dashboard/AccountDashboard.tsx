import { useQuery } from '@tanstack/react-query';
import {
  Award,
  BellRing,
  BookOpen,
  CreditCard,
  FileCheck2,
  MailCheck,
  Users,
} from 'lucide-react';
import {
  Badge,
  BarChart,
  Button,
  Card,
  EmptyState,
  ListRow,
  ProgressRing,
  SectionHeader,
  Skeleton,
  StatCard,
} from '@/components/ui';
import { backendApi, type AdminDashboardSummary } from '@/lib/backendApi';
import { formatCompactNumber, formatDateTime, formatNGN } from '@/lib/format';
import { useAuth } from '@/store/AuthContext';

const COURSE_STATUS_LABEL = {
  PUBLISHED: { label: 'Live', tone: 'success' },
  DRAFT: { label: 'Draft', tone: 'warning' },
  ARCHIVED: { label: 'Archived', tone: 'neutral' },
} as const;

export function AccountDashboard({ summary }: { summary: AdminDashboardSummary }) {
  const { can } = useAuth();
  const isOrgAdmin = can('dashboard:org');
  const canViewCommerce = can('commerce:read');
  const canReviewKyc = can('kyc:review');

  const coursesQuery = useQuery({
    queryKey: ['account-dash', 'courses'],
    queryFn: () => backendApi.admin.listOrgCourses({ page: 1, limit: 5 }),
    refetchInterval: 30_000,
    retry: 1,
  });

  const engagementQuery = useQuery({
    queryKey: ['account-dash', 'engagement'],
    queryFn: () => backendApi.admin.getEngagementSummary(),
    refetchInterval: 30_000,
    retry: 1,
  });

  const commerceQuery = useQuery({
    queryKey: ['account-dash', 'commerce'],
    queryFn: () => backendApi.commerce.listOrders({ page: 1, limit: 5 }),
    enabled: canViewCommerce,
    refetchInterval: 30_000,
    retry: 1,
  });

  const kycQuery = useQuery({
    queryKey: ['account-dash', 'kyc'],
    queryFn: () => backendApi.admin.listPendingVerifications(),
    enabled: canReviewKyc,
    refetchInterval: 30_000,
    retry: 1,
  });

  const courses = coursesQuery.data?.items ?? [];
  const engagement = engagementQuery.data;
  const commerce = commerceQuery.data;
  const pendingKyc = kycQuery.data ?? [];

  const verifiedPct =
    summary.totalStudents > 0
      ? Math.round((summary.verifiedStudents / summary.totalStudents) * 100)
      : 0;

  const atRiskTotal = engagement ? engagement.atRiskCount + engagement.criticalCount : 0;
  const engagementTotal = engagement
    ? engagement.healthyCount + engagement.warningCount + engagement.atRiskCount + engagement.criticalCount
    : 0;

  const engagementChartData = engagement
    ? [
        { label: 'On Track', value: engagement.healthyCount },
        { label: 'Slowing', value: engagement.warningCount },
        { label: 'At Risk', value: engagement.atRiskCount },
        { label: 'Needs Help', value: engagement.criticalCount },
      ]
    : [];

  return (
    <div className="space-y-8">
      {/* Row 1: Role-Specific Account KPIs */}
      {isOrgAdmin ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={CreditCard}
            accent="green"
            label="Total Revenue"
            value={commerce ? formatNGN(commerce.totalRevenueCents / 100) : '—'}
            to="/commerce"
            footer={commerce ? `${commerce.paidOrdersCount} paid orders` : 'Loading sales…'}
          />
          <StatCard
            icon={Users}
            accent="blue"
            label="Active Learners"
            value={formatCompactNumber(summary.totalStudents)}
            to="/students"
            footer={`${summary.verifiedStudents} verified (${verifiedPct}%)`}
          />
          <StatCard
            icon={FileCheck2}
            accent={summary.pendingKycCount > 0 ? 'orange' : 'green'}
            label="Identity Checks"
            value={String(summary.pendingKycCount)}
            suffix="waiting"
            to="/verifications"
            footer="Waiting for document review"
          />
          <StatCard
            icon={BookOpen}
            accent="violet"
            label="Live Courses"
            value={String(summary.coursesByStatus.published)}
            suffix="published"
            to="/courses"
            footer={`${summary.coursesByStatus.draft} drafts · ${summary.completionRatePct}% completion`}
          />
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={BookOpen}
            accent="violet"
            label="Live Courses"
            value={String(summary.coursesByStatus.published)}
            suffix="published"
            to="/courses"
            footer={`${summary.coursesByStatus.draft} drafts · ${summary.coursesByStatus.archived} archived`}
          />
          <StatCard
            icon={Users}
            accent="blue"
            label="Total Enrollments"
            value={formatCompactNumber(summary.totalEnrollments)}
            to="/courses"
            footer={`${summary.completedEnrollments} completed`}
          />
          <StatCard
            icon={Award}
            accent="green"
            label="Completion Rate"
            value={`${summary.completionRatePct}%`}
            to="/assignments"
            footer="Across your courses"
          />
          <StatCard
            icon={BellRing}
            accent={atRiskTotal > 0 ? 'orange' : 'green'}
            label="Learners Needing Help"
            value={String(atRiskTotal)}
            to="/engagement"
            footer={
              engagement
                ? `${engagement.emailsSent24h} reminders sent today`
                : 'Loading learner activity…'
            }
          />
        </div>
      )}

      {/* Row 2: Balanced Two-Column Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-line px-6 py-4">
              <SectionHeader
                title="Your Courses"
                subtitle="Curriculum, pricing, and publishing status"
                action={
                  <Button to="/courses" size="small" variant="ghost">
                    All courses
                  </Button>
                }
              />
            </div>
            <div className="divide-y divide-line">
              {coursesQuery.isLoading ? (
                <div className="space-y-3 p-6">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : courses.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    icon={BookOpen}
                    title="No courses yet"
                    description="Create your first course and add lessons for your learners."
                    action={
                      <Button to="/courses" size="small">
                        Create course
                      </Button>
                    }
                  />
                </div>
              ) : (
                courses.map((course) => {
                  const statusMeta = COURSE_STATUS_LABEL[course.status];
                  return (
                    <ListRow
                      key={course.id}
                      to="/courses"
                      chevron
                      title={
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{course.title}</span>
                          <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                        </span>
                      }
                      subtitle={course.category || 'General'}
                      trailing={
                        course.priceCents > 0 ? formatNGN(course.priceCents / 100) : 'Free'
                      }
                      trailingSub={`Pass mark ${course.passingScore}%`}
                    />
                  );
                })
              )}
            </div>
          </Card>

          {canViewCommerce && (
            <Card padded={false} className="overflow-hidden">
              <div className="border-b border-line px-6 py-4">
                <SectionHeader
                  title="Recent Orders &amp; Discounts"
                  subtitle="Latest learner purchases in your organization"
                  action={
                    <Button to="/commerce" size="small" variant="ghost">
                      View sales
                    </Button>
                  }
                />
              </div>
              <div className="divide-y divide-line">
                {commerceQuery.isLoading ? (
                  <div className="space-y-3 p-6">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                  </div>
                ) : !commerce || commerce.orders.length === 0 ? (
                  <div className="p-8">
                    <EmptyState
                      icon={CreditCard}
                      title="No orders yet"
                      description="Course purchases and discount code redemptions will appear here."
                    />
                  </div>
                ) : (
                  commerce.orders.slice(0, 5).map((order) => (
                    <ListRow
                      key={order.id}
                      to="/commerce"
                      title={
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{order.user.fullName}</span>
                          {order.coupon && (
                            <Badge tone="highlight">{order.coupon.code}</Badge>
                          )}
                        </span>
                      }
                      subtitle={`${order.course.title} · ${formatDateTime(order.createdAt)}`}
                      trailing={formatNGN(order.amountCents / 100)}
                      trailingSub={order.status}
                    />
                  ))
                )}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6 lg:col-span-5">
          {canReviewKyc && (
            <Card className="p-6">
              <SectionHeader
                title="Identity Verification"
                subtitle="How many learners have been verified"
                action={
                  <Button to="/verifications" size="small" variant="ghost">
                    Review
                  </Button>
                }
              />
              <div className="mt-5 flex items-center gap-5">
                <ProgressRing value={verifiedPct} size={76} stroke={7}>
                  <span className="text-body-sm font-semibold tabular">{verifiedPct}%</span>
                </ProgressRing>
                <div className="flex-1 space-y-1.5 text-body-sm">
                  <div className="flex justify-between">
                    <span className="text-fg-secondary">Verified learners</span>
                    <span className="font-semibold tabular">{summary.verifiedStudents}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-fg-secondary">Waiting for review</span>
                    <span className="font-semibold tabular">{pendingKyc.length || summary.pendingKycCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-fg-secondary">Total learners</span>
                    <span className="font-semibold tabular">{summary.totalStudents}</span>
                  </div>
                </div>
              </div>
              {pendingKyc.length > 0 && (
                <div className="mt-5 divide-y divide-line rounded-xl border border-line">
                  {pendingKyc.slice(0, 3).map((item) => (
                    <ListRow
                      key={item.id}
                      to="/verifications"
                      chevron
                      title={item.user.fullName}
                      subtitle={`${item.documentType} · ${item.user.email}`}
                      trailing="Review"
                    />
                  ))}
                </div>
              )}
            </Card>
          )}

          <Card className="flex flex-col p-6">
            <SectionHeader
              title="Learner Engagement"
              subtitle="Student progress and reminder emails"
              action={
                <Button to="/engagement" size="small" variant="ghost">
                  Open
                </Button>
              }
            />
            {engagement ? (
              <div className="mt-5 flex flex-1 flex-col justify-between gap-5">
                {engagementTotal > 0 ? (
                  <BarChart data={engagementChartData} height={160} label="Learner engagement" />
                ) : (
                  <EmptyState
                    icon={BellRing}
                    title="No learner activity yet"
                    description="Engagement tiers will appear here as soon as learners enroll and start your courses."
                  />
                )}
                <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-3 text-body-sm">
                  <span className="flex items-center gap-2 text-fg-secondary">
                    <MailCheck size={15} className="text-fg-brand" /> Reminders sent today
                  </span>
                  <span className="tabular font-medium">
                    {engagement.emailsSent24h} sent
                    {engagement.emailsFailed24h > 0 && (
                      <span className="text-fg-danger"> · {engagement.emailsFailed24h} failed</span>
                    )}
                  </span>
                </div>
              </div>
            ) : (
              <div className="mt-5">
                <Skeleton className="h-44 w-full" />
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
