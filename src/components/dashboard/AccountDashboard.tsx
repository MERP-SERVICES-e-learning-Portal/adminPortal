import { useQuery } from '@tanstack/react-query';
import {
  Award,
  BellRing,
  BookOpen,
  Building2,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  MailCheck,
  UserCog,
  Users,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  BarChart,
  Button,
  Card,
  CardFooter,
  EmptyState,
  ListRow,
  ProgressRing,
  SectionHeader,
  Skeleton,
  StatCard,
} from '@/components/ui';
import { backendApi, type AdminDashboardSummary, type BackendUserProfile } from '@/lib/backendApi';
import { formatCompactNumber, formatDateTime, formatNGN } from '@/lib/format';
import { useAuth } from '@/store/AuthContext';

const COURSE_STATUS_TONE = {
  PUBLISHED: 'success',
  COMING_SOON: 'brand',
  DRAFT: 'warning',
  ARCHIVED: 'neutral',
} as const;

export function AccountDashboard({
  user,
  summary,
  onRefreshAll,
  isRefreshing,
}: {
  user: BackendUserProfile;
  summary: AdminDashboardSummary;
  onRefreshAll: () => void;
  isRefreshing: boolean;
}) {
  const { can } = useAuth();
  const isOrgAdmin = can('dashboard:org');
  const canViewCommerce = can('commerce:read');
  const canReviewKyc = can('kyc:review');
  const canViewCertificates = can('certificates:read');

  const coursesQuery = useQuery({
    queryKey: ['account-dash', 'courses'],
    queryFn: () => backendApi.admin.listOrgCourses({ page: 1, limit: 5 }),
    retry: 1,
  });

  const engagementQuery = useQuery({
    queryKey: ['account-dash', 'engagement'],
    queryFn: () => backendApi.admin.getEngagementSummary(),
    retry: 1,
  });

  const commerceQuery = useQuery({
    queryKey: ['account-dash', 'commerce'],
    queryFn: () => backendApi.commerce.listOrders({ page: 1, limit: 5 }),
    enabled: canViewCommerce,
    retry: 1,
  });

  const kycQuery = useQuery({
    queryKey: ['account-dash', 'kyc'],
    queryFn: () => backendApi.admin.listPendingVerifications(),
    enabled: canReviewKyc,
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

  const engagementChartData = engagement
    ? [
        { label: 'Healthy', value: engagement.healthyCount },
        { label: 'Warning', value: engagement.warningCount },
        { label: 'At Risk', value: engagement.atRiskCount },
        { label: 'Critical', value: engagement.criticalCount },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Organization & Account Workspace Banner */}
      <Card className="flex flex-col gap-4 border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <Avatar name={user.fullName} size={44} accent="brand" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-title-sm font-semibold">
                {user.organization?.name || 'Organization Workspace'}
              </span>
              <Badge tone="brand">{isOrgAdmin ? 'ORG ADMIN' : 'INSTRUCTOR'}</Badge>
              {user.verificationStatus && (
                <Badge tone={user.verificationStatus === 'VERIFIED' ? 'success' : 'info'}>
                  {user.verificationStatus.replace('_', ' ')}
                </Badge>
              )}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-body-sm text-fg-secondary">
              <Building2 size={14} className="shrink-0" />
              <span>
                {user.organization?.slug ? `@${user.organization.slug} · ` : ''}
                Signed in as {user.fullName} ({user.email})
              </span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button to="/courses" size="small" variant="primary" icon={BookOpen}>
            Courses
          </Button>
          {isOrgAdmin && (
            <Button to="/verifications" size="small" variant="secondary" icon={FileCheck2}>
              KYC ({pendingKyc.length || summary.pendingKycCount})
            </Button>
          )}
          <Button to="/profile" size="small" variant="ghost" icon={UserCog}>
            Account &amp; Security
          </Button>
          <Button size="small" variant="ghost" onClick={onRefreshAll} loading={isRefreshing}>
            Sync
          </Button>
        </div>
      </Card>

      {/* Role-Specific Account KPIs */}
      {isOrgAdmin ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={CreditCard}
            accent="green"
            label="Organization Revenue"
            value={commerce ? formatNGN(commerce.totalRevenueCents / 100) : '—'}
            to="/finance"
            footer={commerce ? `${commerce.paidOrdersCount} paid orders` : 'Loading commerce…'}
          />
          <StatCard
            icon={Users}
            accent="blue"
            label="Organization Learners"
            value={formatCompactNumber(summary.totalStudents)}
            to="/students"
            footer={`${summary.verifiedStudents} verified (${verifiedPct}%)`}
          />
          <StatCard
            icon={FileCheck2}
            accent={summary.pendingKycCount > 0 ? 'orange' : 'green'}
            label="Pending KYC Reviews"
            value={String(summary.pendingKycCount)}
            suffix="awaiting"
            to="/verifications"
            footer="Private identity inspection"
          />
          <StatCard
            icon={BookOpen}
            accent="violet"
            label="Course Catalog"
            value={String(summary.coursesByStatus.published)}
            suffix="published"
            to="/courses"
            footer={`${summary.coursesByStatus.draft} draft · ${summary.completionRatePct}% completion`}
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={BookOpen}
            accent="violet"
            label="Published Courses"
            value={String(summary.coursesByStatus.published)}
            suffix="live"
            to="/courses"
            footer={`${summary.coursesByStatus.draft} draft · ${summary.coursesByStatus.archived} archived`}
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
            footer="Across your active courses"
          />
          <StatCard
            icon={BellRing}
            accent={atRiskTotal > 0 ? 'orange' : 'green'}
            label="At-Risk Learners"
            value={String(atRiskTotal)}
            to="/engagement"
            footer={
              engagement
                ? `${engagement.emailsSent24h} nudges sent (24h)`
                : 'Engagement telemetry loading…'
            }
          />
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 7 cols: Course Portfolio + Recent Commerce (ORG_ADMIN) */}
        <div className="space-y-6 lg:col-span-7">
          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <SectionHeader
                title="Course Portfolio"
                subtitle="Active curriculum, pricing, and publishing status"
                action={
                  <Button to="/courses" size="small" variant="ghost">
                    All courses
                  </Button>
                }
              />
            </div>
            <div className="divide-y divide-line">
              {coursesQuery.isLoading ? (
                <div className="space-y-3 p-5">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : courses.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={BookOpen}
                    title="No courses yet"
                    description="Create your first course and upload learning videos."
                    action={
                      <Button to="/courses" size="small">
                        Create course
                      </Button>
                    }
                  />
                </div>
              ) : (
                courses.map((course) => (
                  <ListRow
                    key={course.id}
                    to="/courses"
                    chevron
                    title={
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{course.title}</span>
                        <Badge tone={COURSE_STATUS_TONE[course.status]}>{course.status}</Badge>
                      </span>
                    }
                    subtitle={course.category || 'Uncategorized'}
                    trailing={
                      course.priceCents > 0 ? formatNGN(course.priceCents / 100) : 'Free'
                    }
                    trailingSub={`Pass ${course.passingScore}%`}
                  />
                ))
              )}
            </div>
          </Card>

          {isOrgAdmin && (
            <Card padded={false} className="overflow-hidden">
              <div className="border-b border-line px-5 py-4">
                <SectionHeader
                  title="Recent Orders &amp; Coupons"
                  subtitle="Latest learner checkouts in your organization"
                  action={
                    <Button to="/finance" size="small" variant="ghost">
                      View commerce
                    </Button>
                  }
                />
              </div>
              <div className="divide-y divide-line">
                {commerceQuery.isLoading ? (
                  <div className="space-y-3 p-5">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                  </div>
                ) : !commerce || commerce.orders.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={CreditCard}
                      title="No orders recorded yet"
                      description="Paid course enrollments and coupon redemptions will appear here."
                    />
                  </div>
                ) : (
                  commerce.orders.slice(0, 5).map((order) => (
                    <ListRow
                      key={order.id}
                      to="/finance"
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

        {/* Right 5 cols: KYC Pipeline (ORG_ADMIN) + Engagement + Account Shortcuts */}
        <div className="space-y-6 lg:col-span-5">
          {isOrgAdmin && (
            <Card className="p-5">
              <SectionHeader
                title="KYC Verification Pipeline"
                subtitle="Learner identity readiness"
                action={
                  <Button to="/verifications" size="small" variant="ghost">
                    Review
                  </Button>
                }
              />
              <div className="mt-4 flex items-center gap-5">
                <ProgressRing value={verifiedPct} size={74} stroke={7}>
                  <span className="text-body-sm font-semibold tabular">{verifiedPct}%</span>
                </ProgressRing>
                <div className="flex-1 space-y-1.5 text-body-sm">
                  <div className="flex justify-between">
                    <span className="text-fg-secondary">Verified learners</span>
                    <span className="font-semibold tabular">{summary.verifiedStudents}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-fg-secondary">Pending review</span>
                    <span className="font-semibold tabular">{pendingKyc.length || summary.pendingKycCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-fg-secondary">Total learners</span>
                    <span className="font-semibold tabular">{summary.totalStudents}</span>
                  </div>
                </div>
              </div>
              {pendingKyc.length > 0 && (
                <div className="mt-4 divide-y divide-line rounded-xl border border-line">
                  {pendingKyc.slice(0, 3).map((item) => (
                    <ListRow
                      key={item.id}
                      to="/verifications"
                      chevron
                      title={item.user.fullName}
                      subtitle={`${item.documentType} · ${item.user.email}`}
                      trailing="Inspect"
                    />
                  ))}
                </div>
              )}
            </Card>
          )}

          <Card className="p-5">
            <SectionHeader
              title="Learner Engagement"
              subtitle="Retention cohorts &amp; automated mail health"
              action={
                <Button to="/engagement" size="small" variant="ghost">
                  Open
                </Button>
              }
            />
            {engagement ? (
              <>
                <div className="mt-4">
                  <BarChart data={engagementChartData} height={150} label="Learner engagement tiers" />
                </div>
                <div className="mt-4 flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2.5 text-body-sm">
                  <span className="flex items-center gap-2 text-fg-secondary">
                    <MailCheck size={15} className="text-fg-brand" /> 24h Mail Delivery
                  </span>
                  <span className="tabular font-medium">
                    {engagement.emailsSent24h} sent ·{' '}
                    <span className={engagement.emailsFailed24h > 0 ? 'text-fg-danger' : 'text-fg-tertiary'}>
                      {engagement.emailsFailed24h} failed
                    </span>
                  </span>
                </div>
              </>
            ) : (
              <div className="mt-4">
                <Skeleton className="h-40 w-full" />
              </div>
            )}
          </Card>

          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-line px-5 py-3.5">
              <SectionHeader title="Account &amp; Operations" />
            </div>
            <div className="divide-y divide-line">
              <ListRow
                to="/profile"
                chevron
                leading={<UserCog size={17} className="text-fg-brand" />}
                title="Profile &amp; Security"
                subtitle="Update display name and rotate password"
              />
              <ListRow
                to="/assignments"
                chevron
                leading={<ClipboardCheck size={17} className="text-fg-brand" />}
                title="Assessments &amp; AI Grading"
                subtitle="Review submissions and rubric evaluations"
              />
              {canViewCertificates && (
                <ListRow
                  to="/certificates"
                  chevron
                  leading={<Award size={17} className="text-fg-brand" />}
                  title="Issued Certificates"
                  subtitle="Verify and audit learner credentials"
                />
              )}
            </div>
            <CardFooter className="px-5 py-3 text-caption text-fg-tertiary">
              Organization-scoped workspace · {summary.completionRatePct}% overall completion
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
