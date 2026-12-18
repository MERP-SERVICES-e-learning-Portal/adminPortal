import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, ClipboardCheck, Download, Eye, Sparkles, TrendingUp, Users } from 'lucide-react';
import {
  Badge, Button, Card, EmptyState, PageHeader, ProgressBar, SearchField, Select, useModal,
} from '@/components/ui';
import {
  backendApi,
  type AssessmentItem,
  type BackendCourse,
  type SubmissionItem,
} from '@/lib/backendApi';
import { exportCsv } from '@/lib/csv';
import { ApiError } from '@/lib/http';

type GradeFilter = 'ALL' | 'AI_GRADED' | 'PASSED' | 'FAILED' | 'PENDING';

export default function AiGradingPage() {
  const modal = useModal();
  const [courses, setCourses] = useState<BackendCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [generatingAi, setGeneratingAi] = useState(false);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<GradeFilter>('ALL');

  const loadCourses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await backendApi.admin.listOrgCourses({ page: 1, limit: 50 });
      setCourses(res.items);
      if (res.items[0]) {
        setSelectedCourseId((prev) => prev || res.items[0].id);
        const firstLesson = res.items[0].modules?.[0]?.lessons?.[0]?.id || '';
        setLessonId((prev) => prev || firstLesson);
      }
    } catch {
      setCourses([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  const loadAssessments = useCallback(async (courseId: string) => {
    if (!courseId) return;
    try {
      const res = await backendApi.assessments.listForCourse(courseId);
      setAssessments(res);
      setSelectedAssessmentId(res[0]?.id || '');
    } catch {
      setAssessments([]);
    }
  }, []);

  useEffect(() => {
    void loadAssessments(selectedCourseId);
  }, [selectedCourseId, loadAssessments]);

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

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) ?? null;
  const lessons = (selectedCourse?.modules ?? []).flatMap((m) =>
    m.lessons.map((l) => ({ ...l, moduleTitle: m.title })),
  );
  const activeAssessment = assessments.find((a) => a.id === selectedAssessmentId) ?? null;

  const stats = useMemo(() => {
    const total = submissions.length;
    const aiGraded = submissions.filter((s) => s.grade?.gradedByAi).length;
    const graded = submissions.filter((s) => Boolean(s.grade));
    const passed = graded.filter((s) => s.grade?.passed).length;
    const pending = total - graded.length;
    const passRate = graded.length > 0 ? Math.round((passed / graded.length) * 100) : 0;
    const avgScore =
      graded.length > 0
        ? Math.round(
            graded.reduce(
              (sum, s) => sum + ((s.grade!.score / Math.max(1, s.grade!.maxScore)) * 100),
              0,
            ) / graded.length,
          )
        : 0;
    return { total, aiGraded, passed, pending, passRate, avgScore };
  }, [submissions]);

  const filteredSubmissions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return submissions.filter((s) => {
      if (filter === 'AI_GRADED' && !s.grade?.gradedByAi) return false;
      if (filter === 'PASSED' && !s.grade?.passed) return false;
      if (filter === 'FAILED' && (!s.grade || s.grade.passed)) return false;
      if (filter === 'PENDING' && Boolean(s.grade)) return false;
      if (!q) return true;
      return (
        s.enrollment.user.fullName.toLowerCase().includes(q) ||
        s.enrollment.user.email.toLowerCase().includes(q)
      );
    });
  }, [submissions, filter, query]);

  const handleGenerateAiQuiz = async () => {
    if (!lessonId) return;
    setGeneratingAi(true);
    try {
      const created = await backendApi.assessments.aiGenerate(lessonId);
      await loadAssessments(selectedCourseId);
      setSelectedAssessmentId(created.id);
      void modal.response({
        tone: 'success',
        badge: 'AI Generated',
        title: '5-Question Mastery Quiz Created',
        message: `"${created.title}" has been generated from lesson content and added to the course.`,
        details: [
          { label: 'Course', value: selectedCourse?.title || '—' },
          { label: 'Passing Score', value: `${created.passingScore}%` },
        ],
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'AI Quiz Generation Failed',
        message: err instanceof ApiError ? err.message : 'Unable to generate AI quiz.',
      });
    } finally {
      setGeneratingAi(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Grading Studio"
        description="Automated rubric evaluations, AI mastery quiz authoring, and learner competency analytics."
        actions={
          <Button variant="secondary" onClick={() => void loadCourses()} loading={loading}>
            Refresh
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Total Submissions</span>
            <Users size={16} className="text-fg-brand" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{stats.total}</p>
          <p className="mt-0.5 text-caption text-fg-secondary">{stats.pending} pending review</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>AI-Graded Evaluations</span>
            <Sparkles size={16} className="text-accent-blue" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{stats.aiGraded}</p>
          <p className="mt-0.5 text-caption text-fg-secondary">Automated rubric scoring</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Pass Rate</span>
            <Award size={16} className="text-fg-success" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{stats.passRate}%</p>
          <p className="mt-0.5 text-caption text-fg-secondary">{stats.passed} learners passed</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Average Score</span>
            <TrendingUp size={16} className="text-fg-warning" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{stats.avgScore}%</p>
          <div className="mt-2">
            <ProgressBar value={stats.avgScore} />
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Select
            label="Course"
            value={selectedCourseId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedCourseId(id);
              const firstL = courses.find((c) => c.id === id)?.modules?.[0]?.lessons?.[0]?.id || '';
              setLessonId(firstL);
            }}
            options={
              courses.length > 0
                ? courses.map((c) => ({ value: c.id, label: `${c.title} (${c.status})` }))
                : [{ value: '', label: 'No courses available' }]
            }
          />
          <Select
            label="Assessment / Rubric Queue"
            value={selectedAssessmentId}
            onChange={(e) => setSelectedAssessmentId(e.target.value)}
            options={
              assessments.length > 0
                ? assessments.map((a) => ({
                    value: a.id,
                    label: `${a.title} (${a.type} · ${a._count.submissions} submissions)`,
                  }))
                : [{ value: '', label: 'No assessments in this course' }]
            }
          />
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-fg-brand" aria-hidden />
              <h2 className="text-title-lg text-fg">AI Mastery Quiz Generator</h2>
            </div>
            <Badge tone="brand">AI Powered</Badge>
          </div>
          <p className="text-body-sm text-fg-secondary">
            Automatically author a 5-question comprehension check aligned to any lesson in the selected course.
          </p>
          {lessons.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No lessons found"
              description="Add modules and lessons in Course Studio to generate AI quizzes."
            />
          ) : (
            <div className="space-y-3">
              <Select
                label="Target Lesson"
                value={lessonId}
                onChange={(e) => setLessonId(e.target.value)}
                options={lessons.map((l) => ({
                  value: l.id,
                  label: `${l.moduleTitle} · ${l.title}`,
                }))}
              />
              <Button icon={Sparkles} loading={generatingAi} onClick={() => void handleGenerateAiQuiz()}>
                Generate 5-Question Mastery Quiz
              </Button>
            </div>
          )}
        </Card>

        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-title-lg text-fg">Selected Assessment Overview</h2>
            {activeAssessment && <Badge tone="brand">{activeAssessment.type}</Badge>}
          </div>
          {!activeAssessment ? (
            <EmptyState
              icon={CheckCircle2}
              title="Select an assessment"
              description="Choose an assessment above to inspect grading thresholds and learner pass rates."
            />
          ) : (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-line bg-surface p-3">
                  <div className="text-caption text-fg-secondary">Pass Threshold</div>
                  <div className="mt-1 text-title-lg font-semibold tabular text-fg">
                    {activeAssessment.passingScore}%
                  </div>
                </div>
                <div className="rounded-lg border border-line bg-surface p-3">
                  <div className="text-caption text-fg-secondary">Questions</div>
                  <div className="mt-1 text-title-lg font-semibold tabular text-fg">
                    {activeAssessment._count.questions}
                  </div>
                </div>
                <div className="rounded-lg border border-line bg-surface p-3">
                  <div className="text-caption text-fg-secondary">Lesson</div>
                  <div className="mt-1 truncate text-body-sm font-semibold text-fg">
                    {activeAssessment.lesson?.title || '—'}
                  </div>
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-caption text-fg-secondary">
                  <span>Cohort Pass Rate</span>
                  <span className="tabular font-semibold text-fg">{stats.passRate}%</span>
                </div>
                <ProgressBar value={stats.passRate} />
              </div>
            </div>
          )}
        </Card>
      </div>

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-title-lg text-fg">AI Evaluation &amp; Submission Queue</h2>
            <p className="text-caption text-fg-secondary">
              Inspect learner responses, submitted code, and AI rubric feedback.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-56">
              <SearchField
                value={query}
                onChange={setQuery}
                placeholder="Search learner..."
              />
            </div>
            <div className="flex flex-wrap rounded-lg border border-line bg-surface p-0.5">
              {(['ALL', 'AI_GRADED', 'PASSED', 'FAILED', 'PENDING'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilter(st)}
                  className={`rounded-md px-2.5 py-1 text-caption font-medium transition ${
                    filter === st ? 'bg-canvas text-fg shadow-sm' : 'text-fg-secondary hover:text-fg'
                  }`}
                >
                  {st === 'AI_GRADED' ? 'AI Graded' : st}
                </button>
              ))}
            </div>
            {filteredSubmissions.length > 0 && (
              <Button
                size="small"
                variant="secondary"
                icon={Download}
                onClick={() =>
                  exportCsv(
                    `ai-grading-${selectedAssessmentId.slice(0, 8)}.csv`,
                    [
                      { header: 'Learner', value: (s) => s.enrollment.user.fullName },
                      { header: 'Email', value: (s) => s.enrollment.user.email },
                      { header: 'Status', value: (s) => s.status },
                      { header: 'Score', value: (s) => (s.grade ? `${s.grade.score}/${s.grade.maxScore}` : 'Pending') },
                      { header: 'AI Graded', value: (s) => (s.grade?.gradedByAi ? 'YES' : 'NO') },
                      { header: 'Feedback', value: (s) => s.grade?.feedback ?? '' },
                      { header: 'Submitted At', value: (s) => s.submittedAt },
                    ],
                    filteredSubmissions,
                  )
                }
              >
                Export CSV
              </Button>
            )}
          </div>
        </div>

        {filteredSubmissions.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="No matching submissions"
            description="Learner quiz, assignment, and code challenge submissions will appear here."
          />
        ) : (
          <div className="divide-y divide-line">
            {filteredSubmissions.map((sub) => {
              const pct = sub.grade
                ? Math.round((sub.grade.score / Math.max(1, sub.grade.maxScore)) * 100)
                : 0;
              return (
                <div
                  key={sub.id}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-fg">{sub.enrollment.user.fullName}</span>
                      <Badge tone={sub.grade?.passed ? 'success' : sub.grade ? 'danger' : 'highlight'}>
                        {sub.grade ? (sub.grade.passed ? 'PASSED' : 'FAILED') : sub.status}
                      </Badge>
                      {sub.grade?.gradedByAi && <Badge tone="brand">AI Rubric</Badge>}
                    </div>
                    <p className="truncate text-caption text-fg-secondary">
                      {sub.enrollment.user.email} · {new Date(sub.submittedAt).toLocaleString()}
                      {sub.grade?.feedback ? ` · ${sub.grade.feedback}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {sub.grade && (
                      <div className="w-28 space-y-1">
                        <div className="flex justify-between text-caption tabular text-fg-secondary">
                          <span>Score</span>
                          <span className="font-semibold text-fg">{pct}%</span>
                        </div>
                        <ProgressBar value={pct} />
                      </div>
                    )}
                    <Button
                      size="small"
                      variant="secondary"
                      icon={Eye}
                      onClick={() =>
                        void modal.inspect({
                          title: sub.enrollment.user.fullName,
                          subtitle: `${sub.enrollment.user.email} · Submitted ${new Date(sub.submittedAt).toLocaleString()}`,
                          badge: {
                            label: sub.grade?.gradedByAi ? 'AI GRADED' : sub.status,
                            tone: sub.grade?.passed ? 'success' : 'highlight',
                          },
                          details: [
                            { label: 'Status', value: sub.status },
                            {
                              label: 'Score',
                              value: sub.grade ? `${sub.grade.score} / ${sub.grade.maxScore}` : 'Pending',
                            },
                            { label: 'AI Feedback', value: sub.grade?.feedback || 'No feedback recorded yet.' },
                            ...Object.entries(sub.answersJson ?? {}).map(([k, v]) => ({
                              label: k.replace(/_/g, ' '),
                              value: typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v ?? '—'),
                            })),
                          ],
                        })
                      }
                    >
                      Inspect Evaluation
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
