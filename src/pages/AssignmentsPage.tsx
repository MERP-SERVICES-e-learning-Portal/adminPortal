import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ClipboardCheck, Download, Eye, Plus, Sparkles } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useModal, useToast } from '@/components/ui';
import {
  DEFAULT_WORKSPACE_CONFIG,
  PracticalWorkspaceEditor,
  type PracticalWorkspaceConfig,
} from '@/components/courses/PracticalWorkspaceEditor';
import {
  backendApi,
  type AssessmentItem,
  type BackendCourse,
  type SubmissionItem,
} from '@/lib/backendApi';
import { exportCsv } from '@/lib/csv';
import { ApiError } from '@/lib/http';

export default function AssignmentsPage({ mode = 'assessments' }: { mode?: 'assessments' | 'ai-grading' }) {
  const toast = useToast();
  const modal = useModal();
  const isAiGrading = mode === 'ai-grading';
  const [courses, setCourses] = useState<BackendCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState('');
  const [loading, setLoading] = useState(true);

  // Create Assessment form
  const [lessonId, setLessonId] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'QUIZ' | 'ASSIGNMENT' | 'CODE_CHALLENGE'>('CODE_CHALLENGE');
  const [questionPrompt, setQuestionPrompt] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [workspaceConfig, setWorkspaceConfig] = useState<PracticalWorkspaceConfig>(DEFAULT_WORKSPACE_CONFIG);
  const [creating, setCreating] = useState(false);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await backendApi.admin.listOrgCourses({ page: 1, limit: 50 });
      const list = res.items;
      setCourses(list);
      if (list[0]) {
        setSelectedCourseId(list[0].id);
        const firstLesson = list[0].modules?.[0]?.lessons?.[0]?.id || '';
        setLessonId(firstLesson);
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

  const currentLessons =
    courses
      .find((c) => c.id === selectedCourseId)
      ?.modules?.flatMap((m) => m.lessons) || [];

  const [generatingAi, setGeneratingAi] = useState(false);

  const handleAiGenerateQuiz = async () => {
    if (!lessonId) return;
    setGeneratingAi(true);
    try {
      await backendApi.assessments.aiGenerate(lessonId);
      await loadAssessments(selectedCourseId);
      void modal.response({
        tone: 'success',
        badge: 'AI Generated',
        title: '5-Question Mastery Quiz Ready',
        message: 'The AI-authored quiz has been generated from the lesson content and saved.',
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

  const handleCreateAssessment = async (e: FormEvent) => {
    e.preventDefault();
    if (!lessonId || !title.trim() || !questionPrompt.trim()) return;
    setCreating(true);
    try {
      await backendApi.assessments.create(lessonId, {
        title: title.trim(),
        type,
        passingScore: 70,
        rubricJson:
          type !== 'QUIZ'
            ? { criteria: workspaceConfig.rubricCriteria, workspace: workspaceConfig }
            : undefined,
        questions: [
          {
            prompt: questionPrompt.trim(),
            correctAnswer: type === 'QUIZ' ? correctAnswer.trim() : undefined,
            points: 10,
          },
        ],
      });
      setTitle('');
      setQuestionPrompt('');
      setCorrectAnswer('');
      await loadAssessments(selectedCourseId);
      void modal.response({
        tone: 'success',
        badge: type,
        title: 'Assessment Synced',
        message: 'Assessment and practical workspace have been saved to the course lesson.',
      });
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to create assessment', 'danger');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAiGrading ? 'AI Grading Studio' : 'Assessments'}
        description={
          isAiGrading
            ? 'Generate AI mastery quizzes from lesson content and inspect AI-graded rubric evaluations.'
            : 'Author quizzes and assignments across courses and review learner submissions.'
        }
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
            onChange={(e) => {
              setSelectedCourseId(e.target.value);
              const firstL = courses.find((c) => c.id === e.target.value)?.modules?.[0]?.lessons?.[0]?.id || '';
              setLessonId(firstL);
            }}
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

      {currentLessons.length > 0 && !isAiGrading && (
        <Card className="space-y-4 p-5">
          <h2 className="text-title-sm font-semibold">Create Assessment / Quiz</h2>
          <form onSubmit={(e) => void handleCreateAssessment(e)} className="grid gap-3 md:grid-cols-2">
            <div>
              <label htmlFor="assessment-lesson" className="mb-1.5 block text-label-md text-fg">
                Target Lesson
              </label>
              <select
                id="assessment-lesson"
                value={lessonId}
                onChange={(e) => setLessonId(e.target.value)}
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm"
              >
                {currentLessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="assessment-type" className="mb-1.5 block text-label-md text-fg">
                Grading Mode
              </label>
              <select
                id="assessment-type"
                value={type}
                onChange={(e) => setType(e.target.value as 'QUIZ' | 'ASSIGNMENT' | 'CODE_CHALLENGE')}
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm"
              >
                <option value="CODE_CHALLENGE">CODE CHALLENGE (In-Course Editor)</option>
                <option value="ASSIGNMENT">ASSIGNMENT (AI Rubric Grader)</option>
                <option value="QUIZ">QUIZ (Instant Auto-Grade)</option>
              </select>
            </div>
            <TextInput
              label="Assessment Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Module 1 Mastery Quiz"
            />
            <TextInput
              label="Question Prompt"
              value={questionPrompt}
              onChange={(e) => setQuestionPrompt(e.target.value)}
              placeholder="What problem does the Transactional Outbox solve?"
            />
            {type === 'QUIZ' && (
              <TextInput
                label="Expected Answer"
                value={correctAnswer}
                onChange={(e) => setCorrectAnswer(e.target.value)}
                placeholder="Dual-write inconsistency"
              />
            )}
            {type !== 'QUIZ' && (
              <div className="md:col-span-2">
                <PracticalWorkspaceEditor value={workspaceConfig} onChange={setWorkspaceConfig} />
              </div>
            )}
            <div className="flex flex-wrap gap-2 md:col-span-2">
              <Button type="submit" icon={Plus} loading={creating}>
                Create assessment
              </Button>
            </div>
          </form>
        </Card>
      )}

      {currentLessons.length > 0 && isAiGrading && (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-fg-brand" aria-hidden />
                <h2 className="text-title-lg text-fg">AI Mastery Quiz Generator</h2>
              </div>
              <p className="text-caption text-fg-secondary">
                Select a lesson and generate a 5-question mastery quiz automatically.
              </p>
            </div>
            <Badge tone="brand">AI Powered</Badge>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[240px] flex-1">
              <label htmlFor="ai-lesson" className="mb-1.5 block text-label-md text-fg">
                Target Lesson
              </label>
              <select
                id="ai-lesson"
                value={lessonId}
                onChange={(e) => setLessonId(e.target.value)}
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-body-sm"
              >
                {currentLessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </div>
            <Button
              type="button"
              icon={Sparkles}
              loading={generatingAi}
              onClick={() => void handleAiGenerateQuiz()}
            >
              Generate 5-Question Quiz
            </Button>
          </div>
        </Card>
      )}

      {submissions.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No submissions yet"
          description="Learner quiz and assignment submissions will appear here with auto/AI grades."
        />
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          <div className="flex items-center justify-between bg-surface px-4 py-3">
            <span className="text-title-md font-semibold text-fg">
              Submission &amp; Grading Logs ({submissions.length})
            </span>
            <Button
              size="small"
              variant="secondary"
              icon={Download}
              onClick={() =>
                exportCsv(
                  `submissions-${selectedAssessmentId.slice(0, 8)}.csv`,
                  [
                    { header: 'Learner', value: (s) => s.enrollment.user.fullName },
                    { header: 'Email', value: (s) => s.enrollment.user.email },
                    { header: 'Status', value: (s) => s.status },
                    { header: 'Score', value: (s) => (s.grade ? `${s.grade.score}/${s.grade.maxScore}` : 'Pending') },
                    { header: 'Feedback', value: (s) => s.grade?.feedback ?? '' },
                    { header: 'Submitted At', value: (s) => s.submittedAt },
                  ],
                  submissions,
                )
              }
            >
              Export Logs
            </Button>
          </div>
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
              <div className="flex items-center gap-2">
                <span className="text-caption text-fg-tertiary">
                  {new Date(sub.submittedAt).toLocaleString()}
                </span>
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
                        { label: 'Submission ID', value: sub.id, mono: true },
                        { label: 'Status', value: sub.status },
                        {
                          label: 'Score',
                          value: sub.grade ? `${sub.grade.score} / ${sub.grade.maxScore}` : 'Pending grade',
                        },
                        { label: 'Feedback', value: sub.grade?.feedback || 'No feedback recorded yet.' },
                      ],
                      rawPayload: JSON.stringify(sub.answersJson ?? {}, null, 2),
                    })
                  }
                >
                  Inspect
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
