import { useState } from 'react';
import {
  Archive, BookOpen, Camera, Clock, Eye, Image as ImageIcon, Layers, Pencil, Plus, Send, Trash2, Users,
} from 'lucide-react';
import { Badge, Button, Card, ProgressBar, useModal } from '@/components/ui';
import type { BackendCourse, CourseAnalyticsSummary } from '@/lib/backendApi';
import { getCachedCourseCover, uploadCourseCoverImage } from '@/lib/courseMedia';
import { formatNGN } from '@/lib/format';

function formatTotalDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0m';
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h === 0) return `${m}m`;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function CourseHeroHeader({
  course,
  analytics,
  onAddModule,
  onEditCourse,
  onLivePreview,
  onRequestPublish,
  onToggleComingSoon,
  onRequestArchive,
  onRequestDelete,
  onCoverUpdated,
}: {
  course: BackendCourse;
  analytics: CourseAnalyticsSummary | null;
  onAddModule: () => void;
  onEditCourse: () => void;
  onLivePreview: () => void;
  onRequestPublish: () => void;
  onToggleComingSoon?: () => void;
  onRequestArchive: () => void;
  onRequestDelete: () => void;
  onCoverUpdated?: (url: string) => void;
}) {
  const modal = useModal();
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [localCoverUrl, setLocalCoverUrl] = useState<string | null>(null);

  const coverUrl = localCoverUrl || course.thumbnailUrl || getCachedCourseCover(course.id);

  const modules = course.modules ?? [];
  const totalLessons = modules.reduce((sum, m) => sum + m.lessons.length, 0);
  const totalSeconds = modules.reduce(
    (sum, m) => sum + m.lessons.reduce((lSum, l) => lSum + (l.durationSeconds || 0), 0),
    0,
  );
  const priceLabel =
    course.priceCents > 0
      ? (!course.currency || course.currency === 'NGN' || course.currency === 'USD'
          ? formatNGN(course.priceCents / 100)
          : `${(course.priceCents / 100).toLocaleString()} ${course.currency}`)
      : 'Free';

  const statusTone =
    course.status === 'PUBLISHED' ? 'success' : course.status === 'ARCHIVED' ? 'neutral' : 'highlight';

  const handleCoverSelect = async (file: File | undefined) => {
    if (!file) return;
    setUploadPct(0);
    try {
      const url = await uploadCourseCoverImage(course.id, file, setUploadPct);
      setLocalCoverUrl(url);
      onCoverUpdated?.(url);
      void modal.response({
        tone: 'success',
        badge: 'Cover Updated',
        title: 'Course Image Uploaded',
        message: `Your cover image for "${course.title}" is now live in the Course Studio.`,
        details: [{ label: 'File', value: file.name }],
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Image Upload Failed',
        message: err instanceof Error ? err.message : 'Unable to upload course cover image.',
      });
    } finally {
      setUploadPct(null);
    }
  };

  return (
    <Card className="overflow-hidden border-line bg-canvas shadow-sm">
      <div className="bg-gradient-to-r from-[var(--color-bg-brand-subtle)] via-canvas to-surface p-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
          <div className="group relative aspect-video w-full shrink-0 overflow-hidden rounded-xl border border-line bg-surface xl:w-60">
            {coverUrl ? (
              <img
                src={coverUrl}
                alt={`${course.title} cover`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-fg-secondary">
                <ImageIcon size={24} aria-hidden />
                <span className="text-caption font-medium">No cover image</span>
              </div>
            )}
            <label className="absolute inset-0 flex cursor-pointer items-end justify-center bg-gradient-to-t from-black/65 via-black/15 to-transparent p-2.5 opacity-90 transition sm:opacity-0 sm:group-hover:opacity-100">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-3 py-1 text-caption font-semibold text-fg shadow-md">
                <Camera size={13} aria-hidden />
                {coverUrl ? 'Change Cover' : 'Upload Cover'}
              </span>
              <input
                type="file"
                accept="image/*,.png,.jpg,.jpeg,.webp"
                className="hidden"
                disabled={uploadPct !== null}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  void handleCoverSelect(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone} dot>
                {course.status}
              </Badge>
              <Badge tone="brand">{course.category || 'General'}</Badge>
              <Badge tone="neutral">{priceLabel}</Badge>
            </div>

            <h2 className="text-h1 text-fg">{course.title}</h2>
            <p className="max-w-3xl text-body-md text-fg-secondary">{course.description}</p>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-caption font-medium text-fg-secondary">
              <span className="inline-flex items-center gap-1.5">
                <Layers size={14} className="text-fg-brand" aria-hidden />
                {modules.length} {modules.length === 1 ? 'Module' : 'Modules'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BookOpen size={14} className="text-accent-blue" aria-hidden />
                {totalLessons} {totalLessons === 1 ? 'Lesson' : 'Lessons'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock size={14} className="text-fg-warning" aria-hidden />
                {formatTotalDuration(totalSeconds)} total runtime
              </span>
              {analytics && (
                <span className="inline-flex items-center gap-1.5">
                  <Users size={14} className="text-fg-success" aria-hidden />
                  {analytics.totalEnrollments} enrolled · {analytics.completionRatePct}% completion
                </span>
              )}
            </div>

            {uploadPct !== null && (
              <div className="max-w-xs space-y-1 pt-1">
                <div className="flex justify-between text-caption text-fg-secondary">
                  <span>Uploading cover image…</span>
                  <span className="tabular">{uploadPct}%</span>
                </div>
                <ProgressBar value={uploadPct} />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-canvas/70 px-3 py-2 text-caption">
              <span className="font-semibold text-fg">Publishing Lifecycle:</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                  course.status === 'DRAFT'
                    ? 'bg-highlight text-fg-warning'
                    : 'bg-tint-success text-fg-success'
                }`}
              >
                1. Draft Curriculum
              </span>
              <span className="text-fg-tertiary">→</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                  course.status === 'PUBLISHED'
                    ? 'bg-tint-success text-fg-success'
                    : 'bg-subtle text-fg-secondary'
                }`}
              >
                2. Super Admin Review
              </span>
              <span className="text-fg-tertiary">→</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                  course.status === 'PUBLISHED'
                    ? 'bg-tint-success text-fg-success'
                    : course.status === 'ARCHIVED'
                      ? 'bg-subtle text-fg-secondary'
                      : 'bg-subtle text-fg-tertiary'
                }`}
              >
                {course.status === 'ARCHIVED' ? '3. Archived' : '3. Live to Learners'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button variant="secondary" icon={Eye} onClick={onLivePreview}>
                Live Preview
              </Button>
              <Button variant="secondary" icon={Pencil} onClick={onEditCourse}>
                Edit Course
              </Button>
              <Button variant="secondary" icon={Plus} onClick={onAddModule}>
                Add Module
              </Button>
              {(course.status === 'DRAFT' || course.status === 'COMING_SOON') && (
                <>
                  {onToggleComingSoon && (
                    <Button variant="secondary" icon={Clock} onClick={onToggleComingSoon}>
                      {course.status === 'COMING_SOON' ? 'Move to Draft' : 'Mark Coming Soon'}
                    </Button>
                  )}
                  <Button icon={Send} onClick={onRequestPublish}>
                    Submit for Publish
                  </Button>
                </>
              )}
              {course.status === 'PUBLISHED' && (
                <Button variant="secondary" icon={Archive} onClick={onRequestArchive}>
                  Request Archive
                </Button>
              )}
              <Button variant="danger" icon={Trash2} onClick={onRequestDelete}>
                Delete
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
