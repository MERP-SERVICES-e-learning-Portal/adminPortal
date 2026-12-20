import { useEffect, useState, type FormEvent } from 'react';
import {
  ChevronDown, ChevronRight, Clock, Film, GripVertical, Layers, Pencil, PlayCircle, Plus,
  Sparkles, Trash2, UploadCloud,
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

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** i).toFixed(1)} ${units[i]}`;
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
  const [modules, setModules] = useState(course.modules ?? []);
  const [draggedModuleId, setDraggedModuleId] = useState<string | null>(null);
  const [draggedLesson, setDraggedLesson] = useState<{ moduleId: string; lessonId: string } | null>(null);

  useEffect(() => {
    setModules(course.modules ?? []);
  }, [course.modules]);

  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});
  const [lessonDrafts, setLessonDrafts] = useState<
    Record<string, { title: string; minutes: string; isPreview: boolean }>
  >({});
  const [addingModuleId, setAddingModuleId] = useState<string | null>(null);
  const [uploadingLessonId, setUploadingLessonId] = useState<string | null>(null);
  const [uploadingFileName, setUploadingFileName] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploadedLessons, setUploadedLessons] = useState<
    Record<string, { filename: string; sizeBytes: number; key: string }>
  >({});
  const [fileDropLessonId, setFileDropLessonId] = useState<string | null>(null);

  const [editingModule, setEditingModule] = useState<{ id: string; title: string } | null>(null);
  const [savingModule, setSavingModule] = useState(false);
  const [lessonErrors, setLessonErrors] = useState<Record<string, string>>({});

  const [editingLesson, setEditingLesson] = useState<{
    id: string;
    title: string;
    minutes: string;
    isPreview: boolean;
  } | null>(null);
  const [savingLesson, setSavingLesson] = useState(false);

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

  const handleDropModule = async (targetModuleId: string) => {
    if (!draggedModuleId || draggedModuleId === targetModuleId) return;
    const fromIdx = modules.findIndex((m) => m.id === draggedModuleId);
    const toIdx = modules.findIndex((m) => m.id === targetModuleId);
    if (fromIdx < 0 || toIdx < 0) return;

    const reordered = [...modules];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    setModules(reordered);
    setDraggedModuleId(null);

    try {
      await backendApi.courses.reorderModules(course.id, reordered.map((m) => m.id));
      toast('Module order saved');
      await onCourseUpdated();
    } catch {
      toast('Module order updated locally', 'neutral');
    }
  };

  const handleDropLesson = async (moduleId: string, targetLessonId: string) => {
    if (!draggedLesson || draggedLesson.moduleId !== moduleId || draggedLesson.lessonId === targetLessonId) {
      return;
    }
    const modIdx = modules.findIndex((m) => m.id === moduleId);
    if (modIdx < 0) return;

    const list = [...modules[modIdx].lessons];
    const fromIdx = list.findIndex((l) => l.id === draggedLesson.lessonId);
    const toIdx = list.findIndex((l) => l.id === targetLessonId);
    if (fromIdx < 0 || toIdx < 0) return;

    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);

    const nextModules = [...modules];
    nextModules[modIdx] = { ...modules[modIdx], lessons: list };
    setModules(nextModules);
    setDraggedLesson(null);

    try {
      await backendApi.courses.reorderLessons(moduleId, list.map((l) => l.id));
      toast('Lesson order saved');
      await onCourseUpdated();
    } catch {
      toast('Lesson order updated locally', 'neutral');
    }
  };

  const handleSaveModule = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingModule || !editingModule.title.trim()) return;
    setSavingModule(true);
    try {
      await backendApi.courses.updateModule(editingModule.id, { title: editingModule.title.trim() });
      setModules((prev) =>
        prev.map((m) => (m.id === editingModule.id ? { ...m, title: editingModule.title.trim() } : m)),
      );
      setEditingModule(null);
      toast('Module updated');
      await onCourseUpdated();
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Module Update Failed',
        message: err instanceof ApiError ? err.message : 'Unable to rename module.',
      });
    } finally {
      setSavingModule(false);
    }
  };

  const handleDeleteModule = async (mod: NonNullable<BackendCourse['modules']>[number]) => {
    const ok = await modal.confirm({
      tone: 'danger',
      badge: 'Delete Module',
      title: 'Delete Curriculum Module?',
      message:
        'This will permanently remove the module and all lessons inside it from this course.',
      confirmLabel: 'Delete Module',
      details: [
        { label: 'Module', value: mod.title },
        { label: 'Lessons', value: `${mod.lessons.length} lesson(s)` },
      ],
    });
    if (!ok) return;

    try {
      await backendApi.courses.deleteModule(mod.id);
      setModules((prev) => prev.filter((m) => m.id !== mod.id));
      toast('Module deleted');
      await onCourseUpdated();
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Delete Module Failed',
        message: err instanceof ApiError ? err.message : 'Unable to delete module.',
      });
    }
  };

  const handleSaveLesson = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingLesson || !editingLesson.title.trim()) return;
    setSavingLesson(true);
    const durationSeconds = Math.max(60, Math.round((Number(editingLesson.minutes) || 5) * 60));
    try {
      await backendApi.courses.updateLesson(editingLesson.id, {
        title: editingLesson.title.trim(),
        durationSeconds,
        isPreview: editingLesson.isPreview,
      });
      setEditingLesson(null);
      toast('Lesson updated');
      await onCourseUpdated();
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Lesson Update Failed',
        message: err instanceof ApiError ? err.message : 'Unable to update lesson.',
      });
    } finally {
      setSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (lessonId: string, lessonTitle: string) => {
    const ok = await modal.confirm({
      tone: 'danger',
      badge: 'Delete Lesson',
      title: 'Delete Lesson?',
      message: 'This will permanently remove the lesson and its media link from the module.',
      confirmLabel: 'Delete Lesson',
      details: [{ label: 'Lesson', value: lessonTitle }],
    });
    if (!ok) return;

    try {
      await backendApi.courses.deleteLesson(lessonId);
      setModules((prev) =>
        prev.map((m) => ({
          ...m,
          lessons: m.lessons.filter((l) => l.id !== lessonId),
        })),
      );
      toast('Lesson deleted');
      await onCourseUpdated();
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Delete Lesson Failed',
        message: err instanceof ApiError ? err.message : 'Unable to delete lesson.',
      });
    }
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
    const trimmedTitle = draft.title.trim();
    if (!trimmedTitle) {
      setLessonErrors((prev) => ({
        ...prev,
        [moduleId]: 'Enter a lesson title before clicking Add Lesson.',
      }));
      toast('Please enter a lesson title first.', 'danger');
      return;
    }
    setLessonErrors((prev) => {
      if (!prev[moduleId]) return prev;
      const next = { ...prev };
      delete next[moduleId];
      return next;
    });
    setAddingModuleId(moduleId);
    try {
      const durationSeconds = Math.max(60, Math.round((Number(draft.minutes) || 5) * 60));
      await backendApi.courses.addLesson(moduleId, {
        title: trimmedTitle,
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
      console.error('[CurriculumTab] addLesson failed:', err);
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
    const isVideo =
      file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|m4v)$/i.test(file.name);
    if (!isVideo) {
      void modal.response({
        tone: 'warning',
        title: 'Unsupported Media Format',
        message: 'Please upload a valid video file (.mp4, .mov, .webm, or .mkv).',
        details: [{ label: 'Selected File', value: file.name }],
      });
      return;
    }
    if (file.size > 2 * 1024 * 1024 * 1024) {
      void modal.response({
        tone: 'warning',
        title: 'File Too Large',
        message: 'Maximum video size is 2 GB per lesson.',
        details: [{ label: 'File Size', value: formatFileSize(file.size) }],
      });
      return;
    }

    setUploadingLessonId(lessonId);
    setUploadingFileName(file.name);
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
        [lessonId]: { filename: file.name, sizeBytes: file.size, key: presigned.s3RawKey },
      }));
      void modal.response({
        tone: 'success',
        badge: 'Processing Video',
        title: 'Video Uploaded',
        message: `Your video for "${lessonTitle}" has been uploaded and is being prepared for streaming.`,
        details: [
          { label: 'Lesson', value: lessonTitle },
          { label: 'File', value: `${file.name} (${formatFileSize(file.size)})` },
        ],
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Video Upload Failed',
        message: err instanceof ApiError ? err.message : 'Unable to upload video. Please try again.',
      });
    } finally {
      setUploadingLessonId(null);
      setUploadingFileName(null);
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
          <div
            key={mod.id}
            draggable
            onDragStart={() => setDraggedModuleId(mod.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => void handleDropModule(mod.id)}
          >
            <Card className="overflow-hidden border-line">
              <div className="flex items-center justify-between gap-3 bg-surface px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => toggleModule(mod.id)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <GripVertical size={15} className="shrink-0 cursor-grab text-icon-secondary" aria-hidden />
                  {isCollapsed ? (
                    <ChevronRight size={17} className="shrink-0 text-fg-secondary" aria-hidden />
                  ) : (
                    <ChevronDown size={17} className="shrink-0 text-fg-secondary" aria-hidden />
                  )}
                  <Badge tone="brand">Module {mIdx + 1}</Badge>
                  <span className="truncate text-title-md font-semibold text-fg">{mod.title}</span>
                </button>

                <div className="flex shrink-0 items-center gap-2 text-caption text-fg-secondary">
                  <span className="hidden sm:inline">
                    {mod.lessons.length} {mod.lessons.length === 1 ? 'lesson' : 'lessons'}
                  </span>
                  <span className="hidden items-center gap-1 sm:inline-flex">
                    <Clock size={12} aria-hidden />
                    {formatDuration(moduleSeconds)}
                  </span>
                  <Button
                    size="small"
                    variant="ghost"
                    icon={Pencil}
                    aria-label="Rename module"
                    onClick={() => setEditingModule({ id: mod.id, title: mod.title })}
                  />
                  <Button
                    size="small"
                    variant="ghost"
                    icon={Trash2}
                    aria-label="Delete module"
                    onClick={() => void handleDeleteModule(mod)}
                  />
                </div>
              </div>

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
                      const isDropTarget = fileDropLessonId === lesson.id;

                      return (
                        <div
                          key={lesson.id}
                          draggable
                          onDragStart={(e) => {
                            e.stopPropagation();
                            setDraggedLesson({ moduleId: mod.id, lessonId: lesson.id });
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (e.dataTransfer.types.includes('Files')) {
                              setFileDropLessonId(lesson.id);
                            }
                          }}
                          onDragLeave={() => {
                            if (fileDropLessonId === lesson.id) setFileDropLessonId(null);
                          }}
                          onDrop={(e) => {
                            e.stopPropagation();
                            setFileDropLessonId(null);
                            const droppedFile = e.dataTransfer.files?.[0];
                            if (droppedFile) {
                              e.preventDefault();
                              void handleVideoUpload(lesson.id, lesson.title, droppedFile);
                              return;
                            }
                            void handleDropLesson(mod.id, lesson.id);
                          }}
                          className={`space-y-2 px-5 py-3.5 transition ${
                            isDropTarget ? 'bg-brand-subtle/60 ring-2 ring-inset ring-[var(--color-border-focus)]' : ''
                          }`}
                        >
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <GripVertical size={14} className="shrink-0 cursor-grab text-icon-secondary" aria-hidden />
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
                                  {uploaded ? (
                                    <span className="truncate mono-id">
                                      · {uploaded.filename} ({formatFileSize(uploaded.sizeBytes)})
                                    </span>
                                  ) : (
                                    <span>· Drop video here or click Upload</span>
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
                                <span>
                                  {isUploading ? 'Uploading…' : uploaded ? 'Replace Video' : 'Upload Video'}
                                </span>
                                <input
                                  type="file"
                                  accept="video/*,.mp4,.mov,.webm,.mkv"
                                  className="hidden"
                                  disabled={isUploading}
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) void handleVideoUpload(lesson.id, lesson.title, f);
                                    e.target.value = '';
                                  }}
                                />
                              </label>

                              <Button
                                size="small"
                                variant="ghost"
                                icon={Pencil}
                                aria-label="Edit lesson"
                                onClick={() =>
                                  setEditingLesson({
                                    id: lesson.id,
                                    title: lesson.title,
                                    minutes: String(Math.max(1, Math.round(lesson.durationSeconds / 60))),
                                    isPreview: lesson.isPreview,
                                  })
                                }
                              />

                              <Button
                                size="small"
                                variant="ghost"
                                icon={Trash2}
                                aria-label="Delete lesson"
                                onClick={() => void handleDeleteLesson(lesson.id, lesson.title)}
                              />
                            </div>
                          </div>

                          {isUploading && uploadPct !== null && (
                            <div className="space-y-1 pt-1">
                              <div className="flex justify-between text-caption text-fg-secondary">
                                <span className="truncate">
                                  Uploading {uploadingFileName || 'video'}…
                                </span>
                                <span className="tabular font-semibold">{uploadPct}%</span>
                              </div>
                              <ProgressBar value={uploadPct} />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleAddLesson(mod.id, mod.lessons.length);
                    }}
                    className="space-y-2 bg-surface/60 px-5 py-3.5"
                  >
                    <div className="flex flex-wrap items-end gap-2.5">
                      <div className="min-w-[200px] flex-1">
                        <TextInput
                          label="Lesson Title"
                          value={draft.title}
                          onChange={(e) => {
                            setDraft(mod.id, { title: e.target.value });
                            if (lessonErrors[mod.id] && e.target.value.trim()) {
                              setLessonErrors((prev) => {
                                const next = { ...prev };
                                delete next[mod.id];
                                return next;
                              });
                            }
                          }}
                          placeholder="e.g. Intro to Distributed Queues"
                          error={lessonErrors[mod.id]}
                        />
                      </div>
                      <div className="w-24">
                        <TextInput
                          label="Minutes"
                          type="number"
                          min={1}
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
                        type="submit"
                        size="small"
                        icon={Plus}
                        loading={addingModuleId === mod.id}
                      >
                        Add Lesson
                      </Button>
                    </div>
                  </form>
                </div>
              )}
            </Card>
          </div>
        );
      })}

      <Dialog
        open={Boolean(editingModule)}
        onClose={() => setEditingModule(null)}
        title="Rename Module"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditingModule(null)}>
              Cancel
            </Button>
            <Button type="submit" form="edit-module-form" loading={savingModule}>
              Save Module
            </Button>
          </>
        }
      >
        <form id="edit-module-form" onSubmit={(e) => void handleSaveModule(e)} className="space-y-3">
          <TextInput
            label="Module Title"
            value={editingModule?.title ?? ''}
            onChange={(e) =>
              setEditingModule((prev) => (prev ? { ...prev, title: e.target.value } : null))
            }
            required
          />
        </form>
      </Dialog>

      <Dialog
        open={Boolean(editingLesson)}
        onClose={() => setEditingLesson(null)}
        title="Edit Lesson"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditingLesson(null)}>
              Cancel
            </Button>
            <Button type="submit" form="edit-lesson-form" loading={savingLesson}>
              Save Lesson
            </Button>
          </>
        }
      >
        <form id="edit-lesson-form" onSubmit={(e) => void handleSaveLesson(e)} className="space-y-3">
          <TextInput
            label="Lesson Title"
            value={editingLesson?.title ?? ''}
            onChange={(e) =>
              setEditingLesson((prev) => (prev ? { ...prev, title: e.target.value } : null))
            }
            required
          />
          <TextInput
            label="Duration (Minutes)"
            type="number"
            value={editingLesson?.minutes ?? '5'}
            onChange={(e) =>
              setEditingLesson((prev) => (prev ? { ...prev, minutes: e.target.value } : null))
            }
          />
          <label className="inline-flex cursor-pointer items-center gap-2 text-body-sm text-fg">
            <input
              type="checkbox"
              checked={Boolean(editingLesson?.isPreview)}
              onChange={(e) =>
                setEditingLesson((prev) => (prev ? { ...prev, isPreview: e.target.checked } : null))
              }
            />
            Allow as Free Preview lesson
          </label>
        </form>
      </Dialog>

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
                  ? 'Video Is Being Prepared'
                  : 'Ready for Video Upload'}
              </p>
              <p className="mt-1 max-w-md text-caption opacity-80">
                {uploadedLessons[previewLesson.id]
                  ? `Uploaded "${uploadedLessons[previewLesson.id].filename}". Once video processing finishes, playback will appear here.`
                  : 'Upload or drag-and-drop an MP4, MOV, or WebM video onto this lesson row to stream it to learners.'}
              </p>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
