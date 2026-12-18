import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ClipboardCheck, Download, Eye, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Badge, Button, Card, EmptyState, TextInput, useModal } from '@/components/ui';
import {
  DEFAULT_WORKSPACE_CONFIG,
  PracticalWorkspaceEditor,
  type PracticalWorkspaceConfig,
} from './PracticalWorkspaceEditor';
import {
  backendApi,
  type AssessmentItem,
  type BackendCourse,
  type SubmissionItem,
} from '@/lib/backendApi';
import { exportCsv } from '@/lib/csv';
import { ApiError } from '@/lib/http';

interface DraftQuestion {
  id: string;
  prompt: string;
  correctAnswer: string;
  points: string;
}

export function CourseAssessmentsTab({
  course,
  assessments,
  onRefreshAssessments,
}: {
  course: BackendCourse;
  assessments: AssessmentItem[];
  onRefreshAssessments: () => Promise<void>;
}) {
  const modal = useModal();
  const lessons = (course.modules ?? []).flatMap((m) =>
    m.lessons.map((l) => ({ ...l, moduleTitle: m.title })),
  );

  const [lessonId, setLessonId] = useState(lessons[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'QUIZ' | 'ASSIGNMENT' | 'CODE_CHALLENGE'>('CODE_CHALLENGE');
  const [passingScore, setPassingScore] = useState('70');
  const [questions, setQuestions] = useState<DraftQuestion[]>([
    { id: 'q1', prompt: '', correctAnswer: '', points: '25' },
  ]);
  const [workspaceConfig, setWorkspaceConfig] = useState<PracticalWorkspaceConfig>(DEFAULT_WORKSPACE_CONFIG);
  const [creating, setCreating] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);

  const [selectedAssessmentId, setSelectedAssessmentId] = useState(assessments[0]?.id ?? '');
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [subFilter, setSubFilter] = useState<'ALL' | 'PASSED' | 'FAILED' | 'PENDING'>('ALL');

  useEffect(() => {
    if (!lessonId && lessons[0]) setLessonId(lessons[0].id);
  }, [lessons, lessonId]);

  useEffect(() => {
    if (!selectedAssessmentId && assessments[0]) {
      setSelectedAssessmentId(assessments[0].id);
    }
  }, [assessments, selectedAssessmentId]);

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

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      if (subFilter === 'ALL') return true;
      if (subFilter === 'PENDING') return !s.grade;
      if (subFilter === 'PASSED') return Boolean(s.grade?.passed);
      return Boolean(s.grade && !s.grade.passed);
    });
  }, [submissions, subFilter]);

  const addQuestionRow = () => {
    setQuestions((prev) => [
      ...prev,
      { id: `q_${Date.now()}_${prev.length + 1}`, prompt: '', correctAnswer: '', points: '25' },
    ]);
  };

  const updateQuestion = (id: string, patch: Partial<DraftQuestion>) => {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };

  const removeQuestion = (id: string) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const validQuestions = questions.filter((q) => q.prompt.trim());
    if (!lessonId || !title.trim() || validQuestions.length === 0) return;

    setCreating(true);
    try {
      const created = await backendApi.assessments.create(lessonId, {
        title: title.trim(),
        type,
        passingScore: Math.min(100, Math.max(1, Number(passingScore) || 70)),
        rubricJson:
          type !== 'QUIZ'
            ? {
                criteria: workspaceConfig.rubricCriteria,
                workspace: workspaceConfig,
              }
            : undefined,
        questions: validQuestions.map((q) => ({
          prompt: q.prompt.trim(),
          correctAnswer: type === 'QUIZ' ? q.correctAnswer.trim() : undefined,
          points: Math.max(1, Number(q.points) || 10),
        })),
      });
      setTitle('');
      setQuestions([{ id: 'q1', prompt: '', correctAnswer: '', points: '25' }]);
      setSelectedAssessmentId(created.id);
      await onRefreshAssessments();
      void modal.response({
        tone: 'success',
        badge: type,
        title: 'Assessment & Workspace Created',
        message: `"${created.title}" has been synced to the lesson with ${validQuestions.length} question(s).`,
        details: [
          { label: 'Assessment', value: created.title },
          { label: 'Mode', value: type },
          { label: 'Passing Score', value: `${passingScore}%` },
          ...(type !== 'QUIZ'
            ? [{ label: 'Synced Workspace', value: workspaceConfig.mode }]
            : []),
        ],
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Creation Failed',
        message: err instanceof ApiError ? err.message : 'Unable to create assessment.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleAiGenerate = async () => {
    if (!lessonId) return;
    setGeneratingAi(true);
    try {
      const created = await backendApi.assessments.aiGenerate(lessonId);
      setSelectedAssessmentId(created.id);
      await onRefreshAssessments();
      void modal.response({
        tone: 'success',
        badge: 'AI Generated',
        title: 'AI Mastery Quiz Ready',
        message: `Generated "${created.title}" with 5 lesson-aligned questions.`,
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'AI Generation Failed',
        message: err instanceof ApiError ? err.message : 'Unable to generate AI quiz.',
      });
    } finally {
      setGeneratingAi(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-title-lg text-fg">Author Practical Assessment</h3>
            {lessons.length > 0 && (
              <Button
                size="small"
                variant="secondary"
                icon={Sparkles}
                loading={generatingAi}
                onClick={() => void handleAiGenerate()}
              >
                AI 5-Q Quiz
              </Button>
            )}
          </div>

          {lessons.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="Add lessons first"
              description="Assessments and practical labs attach directly to curriculum lessons."
            />
          ) : (
            <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="studio-lesson" className="mb-1.5 block text-caption font-medium text-fg-secondary">
                    Target Lesson
                  </label>
                  <select
                    id="studio-lesson"
                    value={lessonId}
                    onChange={(e) => setLessonId(e.target.value)}
                    className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-body-sm text-fg"
                  >
                    {lessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.moduleTitle} · {l.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="studio-type" className="mb-1.5 block text-caption font-medium text-fg-secondary">
                    Evaluation Mode
                  </label>
                  <select
                    id="studio-type"
                    value={type}
                    onChange={(e) =>
                      setType(e.target.value as 'QUIZ' | 'ASSIGNMENT' | 'CODE_CHALLENGE')
                    }
                    className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-body-sm text-fg"
                  >
                    <option value="CODE_CHALLENGE">CODE CHALLENGE (In-Course Editor)</option>
                    <option value="ASSIGNMENT">ASSIGNMENT (AI Rubric Grader)</option>
                    <option value="QUIZ">QUIZ (Auto-Grade)</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
                <TextInput
                  label="Assessment Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Lab 1: Reliable Payment Handler"
                />
                <TextInput
                  label="Pass %"
                  type="number"
                  value={passingScore}
                  onChange={(e) => setPassingScore(e.target.value)}
                />
              </div>

              <div className="space-y-2.5 rounded-lg border border-line p-3">
                <div className="flex items-center justify-between">
                  <span className="text-caption font-semibold text-fg-secondary">
                    Questions &amp; Tasks ({questions.length})
                  </span>
                  <Button type="button" size="small" variant="secondary" icon={Plus} onClick={addQuestionRow}>
                    Add Question
                  </Button>
                </div>
                {questions.map((q, idx) => (
                  <div key={q.id} className="space-y-2 rounded-lg border border-line bg-surface p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-caption font-semibold text-fg">Task / Question {idx + 1}</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={q.points}
                          onChange={(e) => updateQuestion(q.id, { points: e.target.value })}
                          className="w-16 rounded border border-line bg-canvas px-2 py-1 text-caption text-fg"
                          aria-label="Points"
                        />
                        <span className="text-caption text-fg-secondary">pts</span>
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeQuestion(q.id)}
                            className="text-fg-danger hover:opacity-80"
                            aria-label="Remove question"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                    <TextInput
                      label=""
                      value={q.prompt}
                      onChange={(e) => updateQuestion(q.id, { prompt: e.target.value })}
                      placeholder="Prompt or coding task instructions..."
                    />
                    {type === 'QUIZ' && (
                      <TextInput
                        label=""
                        value={q.correctAnswer}
                        onChange={(e) => updateQuestion(q.id, { correctAnswer: e.target.value })}
                        placeholder="Expected exact answer..."
                      />
                    )}
                  </div>
                ))}
              </div>

              {type !== 'QUIZ' && (
                <PracticalWorkspaceEditor value={workspaceConfig} onChange={setWorkspaceConfig} />
              )}

              <Button type="submit" icon={Plus} loading={creating}>
                Create &amp; Sync Assessment
              </Button>
            </form>
          )}
        </Card>

        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-title-lg text-fg">Course Assessments</h3>
            <Badge tone="brand">{assessments.length}</Badge>
          </div>
          {assessments.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No assessments yet"
              description="Create a practical task or quiz on the left or generate an AI mastery quiz."
            />
          ) : (
            <div className="divide-y divide-line">
              {assessments.map((a) => {
                const isSelected = selectedAssessmentId === a.id;
                return (
                  <div
                    key={a.id}
                    className={`flex items-center justify-between gap-2 rounded-lg px-2 py-2.5 ${
                      isSelected ? 'bg-surface' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-semibold text-fg">{a.title}</span>
                        <Badge tone="brand">{a.type}</Badge>
                      </div>
                      <p className="text-caption text-fg-secondary">
                        Lesson: {a.lesson?.title || '—'} · Pass: {a.passingScore}% · {a._count.questions} Qs ·{' '}
                        {a._count.submissions} submissions
                      </p>
                    </div>
                    <Button
                      size="small"
                      variant={isSelected ? 'primary' : 'secondary'}
                      onClick={() => setSelectedAssessmentId(a.id)}
                    >
                      Logs ({a._count.submissions})
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {selectedAssessmentId && (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-title-lg text-fg">Submission &amp; Grading Logs</h3>
              <p className="text-caption text-fg-secondary">
                Inspect learner answers, submitted code, AI rubric evaluations, and pass/fail outcomes.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-lg border border-line bg-surface p-0.5">
                {(['ALL', 'PASSED', 'FAILED', 'PENDING'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSubFilter(st)}
                    className={`rounded-md px-2.5 py-1 text-caption font-medium transition ${
                      subFilter === st ? 'bg-canvas text-fg shadow-sm' : 'text-fg-secondary hover:text-fg'
                    }`}
                  >
                    {st}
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
                      `assessment-logs-${selectedAssessmentId.slice(0, 8)}.csv`,
                      [
                        { header: 'Learner', value: (s) => s.enrollment.user.fullName },
                        { header: 'Email', value: (s) => s.enrollment.user.email },
                        { header: 'Status', value: (s) => s.status },
                        { header: 'Score', value: (s) => (s.grade ? `${s.grade.score}/${s.grade.maxScore}` : 'Pending') },
                        { header: 'Passed', value: (s) => (s.grade?.passed ? 'YES' : 'NO') },
                        { header: 'AI Graded', value: (s) => (s.grade?.gradedByAi ? 'YES' : 'NO') },
                        { header: 'Feedback', value: (s) => s.grade?.feedback ?? '' },
                        { header: 'Submitted At', value: (s) => s.submittedAt },
                      ],
                      filteredSubmissions,
                    )
                  }
                >
                  Export Logs
                </Button>
              )}
            </div>
          </div>

          {filteredSubmissions.length === 0 ? (
            <p className="text-body-sm text-fg-secondary">
              No learner submissions match this filter yet.
            </p>
          ) : (
            <div className="divide-y divide-line">
              {filteredSubmissions.map((sub) => (
                <div
                  key={sub.id}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-fg">{sub.enrollment.user.fullName}</span>
                      <Badge tone={sub.grade?.passed ? 'success' : sub.grade ? 'danger' : 'highlight'}>
                        {sub.grade ? (sub.grade.passed ? 'PASSED' : 'FAILED') : sub.status}
                      </Badge>
                      {sub.grade?.gradedByAi && <Badge tone="brand">AI Rubric</Badge>}
                    </div>
                    <p className="text-caption text-fg-secondary">
                      {sub.enrollment.user.email} · {new Date(sub.submittedAt).toLocaleString()}
                      {sub.grade ? ` · Score ${sub.grade.score}/${sub.grade.maxScore}` : ''}
                    </p>
                  </div>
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
                            value: sub.grade ? `${sub.grade.score} / ${sub.grade.maxScore}` : 'Pending',
                          },
                          { label: 'Feedback Log', value: sub.grade?.feedback || 'No feedback recorded.' },
                        ],
                        rawPayload: JSON.stringify(sub.answersJson ?? {}, null, 2),
                      })
                    }
                  >
                    Inspect Log &amp; Code
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
