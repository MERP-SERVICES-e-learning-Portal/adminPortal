import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, RefreshCw } from 'lucide-react';
import { Button, Card, EmptyState, PageHeader, PageSkeleton } from '@/components/ui';
import { CourseTrackersTab } from '@/components/courses/CourseTrackersTab';
import { backendApi } from '@/lib/backendApi';

export default function CourseAnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCourseId = searchParams.get('courseId') || '';
  const [courseId, setCourseId] = useState(initialCourseId);

  const { data: coursesData, isLoading: coursesLoading } = useQuery({
    queryKey: ['courses', 'analytics-list'],
    queryFn: () => backendApi.admin.listOrgCourses({ page: 1, limit: 50 }),
  });
  const courses = coursesData?.items ?? [];

  useEffect(() => {
    if (!courseId && courses[0]?.id) {
      setCourseId(courses[0].id);
    }
  }, [courses, courseId]);

  const { data: selectedCourse } = useQuery({
    queryKey: ['courses', 'detail', courseId],
    queryFn: () => backendApi.courses.getById(courseId),
    enabled: Boolean(courseId),
  });

  const {
    data: analytics,
    isFetching: analyticsLoading,
    refetch: refetchAnalytics,
  } = useQuery({
    queryKey: ['analytics', 'course', courseId],
    queryFn: () => backendApi.analytics.getCourseAnalytics(courseId),
    enabled: Boolean(courseId),
  });

  const { data: assessments = [] } = useQuery({
    queryKey: ['assessments', 'course', courseId],
    queryFn: () => backendApi.assessments.listForCourse(courseId),
    enabled: Boolean(courseId),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Course Analytics & Completion Metrics"
        description="Dedicated course-level enrollment velocity, completion rates, average progress, and assessment pass metrics."
        actions={
          <Button
            variant="secondary"
            icon={RefreshCw}
            loading={analyticsLoading}
            onClick={() => void refetchAnalytics()}
            disabled={!courseId}
          >
            Refresh Metrics
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label htmlFor="analytics-course-select" className="text-body-sm font-semibold text-fg">
            Inspect Course Analytics
          </label>
          <select
            id="analytics-course-select"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-body-sm text-fg sm:w-96"
            value={courseId}
            onChange={(e) => {
              setCourseId(e.target.value);
              setSearchParams(e.target.value ? { courseId: e.target.value } : {});
            }}
          >
            {courses.length === 0 && <option value="">No courses available</option>}
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.status})
              </option>
            ))}
          </select>
        </div>
      </Card>

      {coursesLoading ? (
        <PageSkeleton />
      ) : !selectedCourse ? (
        <EmptyState
          icon={BarChart3}
          title="No course selected"
          description="Create or select a course to inspect live analytics."
        />
      ) : (
        <CourseTrackersTab
          course={selectedCourse}
          analytics={analytics ?? null}
          assessments={assessments}
        />
      )}
    </div>
  );
}
