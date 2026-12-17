import { Activity, Award, BookOpen, CheckCircle2, Layers, Users } from 'lucide-react';
import { Badge, Card, ProgressBar } from '@/components/ui';
import type { AssessmentItem, BackendCourse, CourseAnalyticsSummary } from '@/lib/backendApi';

export function CourseTrackersTab({
  course,
  analytics,
  assessments,
}: {
  course: BackendCourse;
  analytics: CourseAnalyticsSummary | null;
  assessments: AssessmentItem[];
}) {
  const modules = course.modules ?? [];
  const totalLessons = modules.reduce((sum, m) => sum + m.lessons.length, 0);
  const previewLessons = modules.reduce(
    (sum, m) => sum + m.lessons.filter((l) => l.isPreview).length,
    0,
  );
  const totalSubmissions = assessments.reduce((sum, a) => sum + a._count.submissions, 0);

  const enrollments = analytics?.totalEnrollments ?? 0;
  const completed = analytics?.completedCount ?? 0;
  const active7d = analytics?.activeLast7Days ?? 0;
  const completionPct = analytics?.completionRatePct ?? 0;
  const avgProgressPct = analytics?.averageProgressPct ?? 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Total Enrollments</span>
            <Users size={16} className="text-fg-brand" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{enrollments}</p>
          <p className="mt-0.5 text-caption text-fg-secondary">{active7d} active in last 7 days</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Completion Rate</span>
            <Award size={16} className="text-fg-success" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{completionPct}%</p>
          <p className="mt-0.5 text-caption text-fg-secondary">{completed} completed learners</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Avg Learner Progress</span>
            <Activity size={16} className="text-accent-blue" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{avgProgressPct}%</p>
          <div className="mt-2">
            <ProgressBar value={avgProgressPct} />
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Assessment Activity</span>
            <CheckCircle2 size={16} className="text-fg-warning" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{totalSubmissions}</p>
          <p className="mt-0.5 text-caption text-fg-secondary">
            Across {assessments.length} assessments
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-title-lg text-fg">Learner Completion Funnel</h3>
            <Badge tone="brand">Live Tracker</Badge>
          </div>
          <div className="space-y-3">
            <div className="space-y-1">
              <div className="flex justify-between text-body-sm">
                <span className="font-medium text-fg">Enrolled Learners</span>
                <span className="tabular text-fg-secondary">{enrollments}</span>
              </div>
              <ProgressBar value={enrollments > 0 ? 100 : 0} />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-body-sm">
                <span className="font-medium text-fg">Active (Last 7 Days)</span>
                <span className="tabular text-fg-secondary">{active7d}</span>
              </div>
              <ProgressBar value={enrollments > 0 ? Math.round((active7d / enrollments) * 100) : 0} />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-body-sm">
                <span className="font-medium text-fg">Course Completed</span>
                <span className="tabular text-fg-secondary">{completed}</span>
              </div>
              <ProgressBar value={completionPct} />
            </div>
          </div>
        </Card>

        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-title-lg text-fg">Curriculum Readiness Tracker</h3>
            <Badge tone={totalLessons > 0 ? 'success' : 'highlight'}>
              {totalLessons} Lessons
            </Badge>
          </div>
          <div className="space-y-2.5 text-body-sm">
            <div className="flex items-center justify-between rounded-lg border border-line bg-surface px-3.5 py-2.5">
              <span className="inline-flex items-center gap-2 text-fg">
                <Layers size={15} className="text-fg-brand" aria-hidden />
                Structured Modules
              </span>
              <span className="font-semibold tabular text-fg">{modules.length}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-line bg-surface px-3.5 py-2.5">
              <span className="inline-flex items-center gap-2 text-fg">
                <BookOpen size={15} className="text-accent-blue" aria-hidden />
                Free Preview Lessons
              </span>
              <span className="font-semibold tabular text-fg">
                {previewLessons} / {totalLessons}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-line bg-surface px-3.5 py-2.5">
              <span className="inline-flex items-center gap-2 text-fg">
                <CheckCircle2 size={15} className="text-fg-success" aria-hidden />
                Passing Threshold
              </span>
              <span className="font-semibold tabular text-fg">{course.passingScore || 70}%</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
