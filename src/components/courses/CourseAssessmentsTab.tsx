import { useEffect, useState, type FormEvent } from 'react';
import { ClipboardCheck, Eye, Plus, Sparkles } from 'lucide-react';
import { Badge, Button, Card, EmptyState, TextInput, useModal } from '@/components/ui';
import {
  backendApi,
  type AssessmentItem,
  type BackendCourse,
  type SubmissionItem,
} from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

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
  const [type, setType] = useState<'QUIZ' | 'ASSIGNMENT'>('QUIZ');
  const [prompt, setPrompt] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [creating, setCreating] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);

  const [selectedAssessmentId, setSelectedAssessmentId] = useState(assessments[0]?.id ?? '');
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);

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

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!lessonId || !title.trim() || !prompt.trim()) return;
    setCreating(true);
    try {
      const created = await backendApi.assessments.create(lessonId, {
        title: title.trim(),
        type,
        passingScore: 70,
        questions: [
          {
            prompt: prompt.trim(),
            correctAnswer: type === 'QUIZ' ? correctAnswer.trim() : undefined,
            points: 10,
          },
        ],
      });
      setTitle('');
      setPrompt('');
      setCorrectAnswer('');
      setSelectedAssessmentId(created.id);
      await onRefreshAssessments();
      void modal.response({
        tone: 'success',
        badge: type,
        title: 'Assessment Created',
        message: `"${created.title}" is now attached to the selected lesson.`,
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
            <h3 className="text-title-lg text-fg">Add Course Assessment</h3>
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
              description="Assessments attach to lessons in your curriculum."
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
                    Grading Mode
                  </label>
                  <select
                    id="studio-type"
                    value={type}
                    onChange={(e) => setType(e.target.value as 'QUIZ' | 'ASSIGNMENT')}
                    className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-body-sm text-fg"
                  >
                    <option value="QUIZ">QUIZ (Auto-Grade)</option>
                    <option value="ASSIGNMENT">ASSIGNMENT (AI Rubric)</option>
                  </select>
                </div>
              </div>
              <TextInput
                label="Assessment Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Module Mastery Check"
              />
              <TextInput
                label="Question Prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Explain how idempotency keys prevent duplicate charges."
              />
              {type === 'QUIZ' && (
                <TextInput
                  label="Expected Answer"
                  value={correctAnswer}
                  onChange={(e) => setCorrectAnswer(e.target.value)}
                  placeholder="Deduplication key per request"
                />
              )}
              <Button type="submit" icon={Plus} loading={creating}>
                Create Assessment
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
              description="Create a quiz/assignment on the left or generate an AI mastery quiz."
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
                        Pass: {a.passingScore}% · {a._count.submissions} submissions
                      </p>
                    </div>
                    <Button
                      size="small"
                      variant={isSelected ? 'primary' : 'secondary'}
                      onClick={() => setSelectedAssessmentId(a.id)}
                    >
                      Submissions
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {selectedAssessmentId && (
        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-title-lg text-fg">Learner Submissions</h3>
            <Badge tone="neutral">{submissions.length}</Badge>
          </div>
          {submissions.length === 0 ? (
            <p className="text-body-sm text-fg-secondary">
              No learner submissions recorded for this assessment yet.
            </p>
          ) : (
            <div className="divide-y divide-line">
              {submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-fg">{sub.enrollment.user.fullName}</span>
                      <Badge tone={sub.grade?.passed ? 'success' : 'warning'}>{sub.status}</Badge>
                      {sub.grade?.gradedByAi && <Badge tone="brand">AI Graded</Badge>}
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
                        subtitle: sub.enrollment.user.email,
                        badge: {
                          label: sub.grade?.gradedByAi ? 'AI GRADED' : sub.status,
                          tone: sub.grade?.passed ? 'success' : 'highlight',
                        },
                        details: [
                          { label: 'Submission ID', value: sub.id, mono: true },
                          {
                            label: 'Score',
                            value: sub.grade ? `${sub.grade.score} / ${sub.grade.maxScore}` : 'Pending',
                          },
                          { label: 'Feedback', value: sub.grade?.feedback || 'No feedback recorded.' },
                        ],
                      })
                    }
                  >
                    Inspect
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
