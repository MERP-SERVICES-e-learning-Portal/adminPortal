import { useState } from 'react';
import {
  ChevronDown, ChevronRight, Clock, Film, Layers, PlayCircle, Plus, Sparkles, UploadCloud,
} from 'lucide-react';
import { Badge, Button, Card, Dialog, EmptyState, ProgressBar, TextInput, useModal, useToast } from '@/components/ui';
import { backendApi, type BackendCourse } from '@/lib/backendApi';
import { ApiError, uploadToPresignedUrl } from '@/lib/http';

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0m';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export function CurriculumTab({
  course,
  onCourseUpdated,
  onGenerateAiQuizForLesson,
}: {
  course: BackendCourse;
  onCourseUpdated: () => Promise<void>;
  onGenerateAiQuizForLesson: (lessonId: string, lessonTitle: string) => void;
}) {
  const toast = useToast();
  const modal = useModal();
  const modules = course.modules ?? [];

  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});
  const [lessonDrafts, setLessonDrafts] = useState<
    Record<string, { title: string; minutes: string; isPreview: boolean }>
  >({});
  const [addingModuleId, setAddingModuleId] = useState<string | null>(null);
  const [uploadingLessonId, setUploadingLessonId] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploadedLessons, setUploadedLessons] = useState<Record<string, { filename: string; key: string }>>({});
  const [previewLesson, setPreviewLesson] = useState<{
    id: string;
    title: string;
    moduleTitle: string;
    durationSeconds: number;
    isPreview: boolean;
  } | null>(null);

  const toggleModule = (moduleId: string) => {
    setCollapsedModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
  };

  const getDraft = (moduleId: string) =>
    lessonDrafts[moduleId] ?? { title: '', minutes: '8', isPreview: false };

  const setDraft = (
    moduleId: string,
    patch: Partial<{ title: string; minutes: string; isPreview: boolean }>,
  ) => {
    setLessonDrafts((prev) => ({
      ...prev,
      [moduleId]: { ...getDraft(moduleId), ...patch },
    }));
  };

  const handleAddLesson = async (moduleId: string, existingCount: number) => {
    const draft = getDraft(moduleId);
    if (!draft.title.trim()) return;
    setAddingModuleId(moduleId);
    try {
      const durationSeconds = Math.max(60, Math.round((Number(draft.minutes) || 5) * 60));
      await backendApi.courses.addLesson(moduleId, {
        title: draft.title.trim(),
        sortOrder: existingCount + 1,
        durationSeconds,
        isPreview: draft.isPreview,
      });
      setLessonDrafts((prev) => ({
        ...prev,
        [moduleId]: { title: '', minutes: '8', isPreview: false },
      }));
      toast('Lesson added to module');
      await onCourseUpdated();
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Failed to Add Lesson',
        message: err instanceof ApiError ? err.message : 'Unable to add lesson.',
      });
    } finally {
      setAddingModuleId(null);
    }
  };

  const handleVideoUpload = async (lessonId: string, lessonTitle: string, file: File) => {
    setUploadingLessonId(lessonId);
    setUploadPct(0);
    try {
      const presigned = await backendApi.courses.presignMedia(
        lessonId,
        file.name,
        file.type || 'video/mp4',
      );
      await uploadToPresignedUrl(presigned.uploadUrl, file, setUploadPct);
      await backendApi.courses.registerMedia(lessonId, presigned.s3RawKey);
      setUploadedLessons((prev) => ({
        ...prev,
        [lessonId]: { filename: file.name, key: presigned.s3RawKey },
      }));
      void modal.response({
        tone: 'success',
        badge: 'HLS Queued',
        title: 'Video Uploaded to S3',
        message: `Raw media for "${lessonTitle}" was uploaded directly to S3 and queued for adaptive HLS transcoding.`,
        details: [
          { label: 'Lesson', value: lessonTitle },
          { label: 'File', value: file.name },
          { label: 'S3 Key', value: presigned.s3RawKey, mono: true },
        ],
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'S3 Video Upload Failed',
        message: err instanceof ApiError ? err.message : 'Unable to upload video to S3.',
      });
    } finally {
      setUploadingLessonId(null);
      setUploadPct(null);
    }
  };

  if (modules.length === 0) {
    return (
      <Card className="p-8">
        <EmptyState
          icon={Layers}
          title="No curriculum modules yet"
          description='Click "Add Module" in the course header above to structure your first section and lessons.'
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {modules.map((mod, mIdx) => {
        const isCollapsed = Boolean(collapsedModules[mod.id]);
        const moduleSeconds = mod.lessons.reduce((sum, l) => sum + (l.durationSeconds || 0), 0);
        const draft = getDraft(mod.id);

        return (
          <Card key={mod.id} className="overflow-hidden border-line">
            <button
              type="button"
              onClick={() => toggleModule(mod.id)}
              className="flex w-full items-center justify-between gap-3 bg-surface px-5 py-3.5 text-left transition hover:bg-surface-hover"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {isCollapsed ? (
                  <ChevronRight size={17} className="shrink-0 text-fg-secondary" aria-hidden />
                ) : (
                  <ChevronDown size={17} className="shrink-0 text-fg-secondary" aria-hidden />
                )}
                <Badge tone="brand">Module {mIdx + 1}</Badge>
                <span className="truncate text-title-md font-semibold text-fg">{mod.title}</span>
              </div>
              <div className="flex shrink-0 items-center gap-3 text-caption text-fg-secondary">
                <span>
                  {mod.lessons.length} {mod.lessons.length === 1 ? 'lesson' : 'lessons'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock size={12} aria-hidden />
                  {formatDuration(moduleSeconds)}
                </span>
              </div>
            </button>

            {!isCollapsed && (
              <div className="divide-y divide-line">
                {mod.lessons.length === 0 ? (
                  <div className="px-5 py-4 text-caption text-fg-secondary">
                    No lessons in this module yet. Add the first lesson below.
                  </div>
                ) : (
                  mod.lessons.map((lesson, lIdx) => {
                    const uploaded = uploadedLessons[lesson.id];
                    const isUploading = uploadingLessonId === lesson.id;
                    return (
                      <div key={lesson.id} className="space-y-2 px-5 py-3.5">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-subtle text-caption font-semibold text-fg-secondary">
                              {lIdx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium text-fg">{lesson.title}</span>
                                {lesson.isPreview && <Badge tone="info">Free Preview</Badge>}
                                {uploaded && <Badge tone="success">Media Queued</Badge>}
                              </div>
                              <div className="flex items-center gap-2 text-caption text-fg-secondary">
                                <span>{formatDuration(lesson.durationSeconds)}</span>
                                {uploaded && (
                                  <span className="truncate mono-id">· {uploaded.filename}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              size="small"
                              variant="secondary"
                              icon={PlayCircle}
                              onClick={() =>
                                setPreviewLesson({
                                  id: lesson.id,
                                  title: lesson.title,
                                  moduleTitle: mod.title,
                                  durationSeconds: lesson.durationSeconds,
                                  isPreview: lesson.isPreview,
                                })
                              }
                            >
                              Preview
                            </Button>

                            <Button
                              size="small"
                              variant="secondary"
                              icon={Sparkles}
                              onClick={() => onGenerateAiQuizForLesson(lesson.id, lesson.title)}
                            >
                              AI Quiz
                            </Button>

                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-caption font-medium text-fg transition hover:bg-surface-hover">
                              <UploadCloud size={14} aria-hidden />
                              <span>{isUploading ? 'Uploading…' : 'Upload Video'}</span>
                              <input
                                type="file"
                                accept="video/*"
                                className="hidden"
                                disabled={isUploading}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) void handleVideoUpload(lesson.id, lesson.title, f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                        </div>

                        {isUploading && uploadPct !== null && (
                          <div className="space-y-1 pt-1">
                            <div className="flex justify-between text-caption text-fg-secondary">
                              <span>Uploading raw video to S3…</span>
                              <span className="tabular">{uploadPct}%</span>
                            </div>
                            <ProgressBar value={uploadPct} />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                <div className="flex flex-wrap items-end gap-2.5 bg-surface/60 px-5 py-3.5">
                  <div className="min-w-[200px] flex-1">
                    <TextInput
                      label=""
                      value={draft.title}
                      onChange={(e) => setDraft(mod.id, { title: e.target.value })}
                      placeholder="New lesson title..."
                    />
                  </div>
                  <div className="w-24">
                    <TextInput
                      label=""
                      type="number"
                      value={draft.minutes}
                      onChange={(e) => setDraft(mod.id, { minutes: e.target.value })}
                      placeholder="Min"
                    />
                  </div>
                  <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line bg-canvas px-3 text-caption font-medium text-fg">
                    <input
                      type="checkbox"
                      checked={draft.isPreview}
                      onChange={(e) => setDraft(mod.id, { isPreview: e.target.checked })}
                    />
                    Free Preview
                  </label>
                  <Button
                    size="small"
                    icon={Plus}
                    loading={addingModuleId === mod.id}
                    onClick={() => void handleAddLesson(mod.id, mod.lessons.length)}
                  >
                    Add Lesson
                  </Button>
                </div>
              </div>
            )}
          </Card>
        );
      })}

      <Dialog
        open={Boolean(previewLesson)}
        onClose={() => setPreviewLesson(null)}
        title={previewLesson?.title || 'Lesson Preview'}
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => setPreviewLesson(null)}>
            Close Preview
          </Button>
        }
      >
        {previewLesson && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-body-sm text-fg-secondary">
                Module: <strong className="text-fg">{previewLesson.moduleTitle}</strong>
              </span>
              <div className="flex items-center gap-2">
                {previewLesson.isPreview && <Badge tone="info">Free Preview</Badge>}
                <Badge tone="neutral">{formatDuration(previewLesson.durationSeconds)}</Badge>
              </div>
            </div>

            <div className="flex aspect-video flex-col items-center justify-center rounded-xl border border-line bg-inverse/95 p-6 text-center text-fg-inverse">
              <Film size={36} className="mb-3 opacity-80" aria-hidden />
              <p className="text-title-md font-semibold">
                {uploadedLessons[previewLesson.id]
                  ? 'HLS Video Transcoding Queued'
                  : 'Ready for S3 Video Upload'}
              </p>
              <p className="mt-1 max-w-md text-caption opacity-80">
                {uploadedLessons[previewLesson.id]
                  ? `Uploaded "${uploadedLessons[previewLesson.id].filename}". Once the media worker completes HLS segmentation, adaptive playback renders here.`
                  : 'Upload an MP4/MOV video on this lesson row to stream adaptive HLS video to learners.'}
              </p>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
