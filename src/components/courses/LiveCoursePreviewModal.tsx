import { useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Film, Layers, PlayCircle } from 'lucide-react';
import { Badge, Button, Dialog } from '@/components/ui';
import { DEFAULT_WORKSPACE_CONFIG, PracticalWorkspaceEditor } from './PracticalWorkspaceEditor';
import type { AssessmentItem, BackendCourse } from '@/lib/backendApi';

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0m';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export function LiveCoursePreviewModal({
  course,
  assessments,
  open,
  onClose,
}: {
  course: BackendCourse;
  assessments: AssessmentItem[];
  open: boolean;
  onClose: () => void;
}) {
  const modules = course.modules ?? [];
  const allLessons = modules.flatMap((m, mIdx) =>
    m.lessons.map((l) => ({ ...l, moduleTitle: m.title, moduleNumber: mIdx + 1 })),
  );
  const [activeLessonId, setActiveLessonId] = useState(allLessons[0]?.id ?? '');
  const activeLesson = allLessons.find((l) => l.id === activeLessonId) ?? allLessons[0] ?? null;
  const linkedAssessment = assessments.find((a) => a.lesson?.id === activeLesson?.id) ?? null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Live Learner Preview · ${course.title}`}
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Exit Preview
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">Learner View</Badge>
            <Badge tone="neutral">{course.category}</Badge>
            <span className="text-caption text-fg-secondary">
              {modules.length} modules · {allLessons.length} lessons
            </span>
          </div>
          <span className="text-caption font-medium text-fg-secondary">
            Passing Score: {course.passingScore || 70}%
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
          <div className="space-y-4">
            <div className="flex aspect-video flex-col items-center justify-center rounded-xl border border-line bg-inverse/95 p-6 text-center text-fg-inverse">
              <Film size={34} className="mb-2 opacity-80" aria-hidden />
              <p className="text-title-md font-semibold">
                {activeLesson ? activeLesson.title : 'No lessons added yet'}
              </p>
              <p className="mt-1 text-caption opacity-80">
                {activeLesson
                  ? `Module ${activeLesson.moduleNumber}: ${activeLesson.moduleTitle} · ${formatDuration(activeLesson.durationSeconds)}`
                  : 'Add modules and lessons in Curriculum Builder to preview playback.'}
              </p>
            </div>

            {linkedAssessment && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-label-md font-semibold text-fg">
                    <CheckCircle2 size={15} className="text-fg-success" aria-hidden />
                    Synced Practical Task: {linkedAssessment.title}
                  </span>
                  <Badge tone="brand">{linkedAssessment.type}</Badge>
                </div>
                <PracticalWorkspaceEditor
                  readOnlyPreview
                  value={{
                    ...DEFAULT_WORKSPACE_CONFIG,
                    mode: linkedAssessment.type === 'CODE_CHALLENGE' ? 'CODE_SANDBOX' : 'CASE_STUDY',
                  }}
                />
              </div>
            )}
          </div>

          <aside className="max-h-[460px] space-y-2 overflow-y-auto rounded-xl border border-line bg-surface p-3">
            <div className="flex items-center gap-1.5 px-1 text-caption font-semibold text-fg-secondary">
              <Layers size={13} aria-hidden />
              Course Curriculum
            </div>
            {modules.length === 0 ? (
              <p className="px-1 text-caption text-fg-secondary">No modules yet.</p>
            ) : (
              modules.map((m, idx) => (
                <div key={m.id} className="space-y-1">
                  <div className="px-1 pt-1 text-caption font-semibold text-fg">
                    {idx + 1}. {m.title}
                  </div>
                  {m.lessons.map((l) => {
                    const isCurrent = activeLesson?.id === l.id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setActiveLessonId(l.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-caption transition ${
                          isCurrent
                            ? 'bg-brand text-fg-onbrand'
                            : 'text-fg-secondary hover:bg-canvas hover:text-fg'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          {isCurrent ? <PlayCircle size={12} /> : <BookOpen size={12} />}
                          <span className="truncate">{l.title}</span>
                        </span>
                        <span className="shrink-0 inline-flex items-center gap-0.5 opacity-80">
                          <Clock size={10} />
                          {formatDuration(l.durationSeconds)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </aside>
        </div>
      </div>
    </Dialog>
  );
}
