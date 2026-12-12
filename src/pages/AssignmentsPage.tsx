import { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, useToast } from '@/components/ui';
import {
  backendApi,
  type AssessmentItem,
  type BackendCourse,
  type SubmissionItem,
} from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

export default function AssignmentsPage() {
  const toast = useToast();
  const [courses, setCourses] = useState<BackendCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState('');
  const [loading, setLoading] = useState(true);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    try {
      const list = await backendApi.admin.listOrgCourses();
      setCourses(list);
      if (list[0]) {
        setSelectedCourseId(list[0].id);
      }
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to load courses', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  useEffect(() => {
    if (!selectedCourseId) return;
    backendApi.assessments
      .listForCourse(selectedCourseId)
      .then((res) => {
        setAssessments(res);
        setSelectedAssessmentId(res[0]?.id || '');
      })
      .catch(() => setAssessments([]));
  }, [selectedCourseId]);

  useEffect(() => {
    if (!selectedAssessmentId) {
      setSubmissions([]);
      return;
    }
    backendApi.assessments
      .listSubmissions(selectedAssessmentId)
      .then(setSubmissions)
      .catch(() => setSubmissions([]));
  }, [selectedAssessmentId]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessments & AI Grading"
        description="Inspect auto-graded quizzes and AI rubric-graded submissions across your courses."
        actions={
          <Button variant="secondary" onClick={() => void loadCourses()} loading={loading}>
            Refresh
          </Button>
        }
      />

      {courses.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <select
            aria-label="Select course"
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.status})
              </option>
            ))}
          </select>

          {assessments.length > 0 && (
            <select
              aria-label="Select assessment"
              value={selectedAssessmentId}
              onChange={(e) => setSelectedAssessmentId(e.target.value)}
              className="rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm"
            >
              {assessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title} ({a.type} · {a._count.submissions} submissions)
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {submissions.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No submissions yet"
          description="Learner quiz and assignment submissions will appear here with auto/AI grades."
        />
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {submissions.map((sub) => (
            <div key={sub.id} className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-fg">{sub.enrollment.user.fullName}</span>
                  <Badge tone={sub.grade?.passed ? 'success' : 'warning'}>{sub.status}</Badge>
                  {sub.grade?.gradedByAi && <Badge tone="brand">AI Graded</Badge>}
                </div>
                {sub.grade && (
                  <p className="text-caption text-fg-secondary">
                    Score: {sub.grade.score} / {sub.grade.maxScore} — {sub.grade.feedback}
                  </p>
                )}
              </div>
              <span className="text-caption text-fg-tertiary">
                {new Date(sub.submittedAt).toLocaleString()}
              </span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
