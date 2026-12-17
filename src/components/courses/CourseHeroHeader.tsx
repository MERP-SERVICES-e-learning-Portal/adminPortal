import { Archive, BookOpen, Clock, Eye, Layers, Pencil, Plus, Send, Trash2, Users } from 'lucide-react';
import { Badge, Button, Card } from '@/components/ui';
import type { BackendCourse, CourseAnalyticsSummary } from '@/lib/backendApi';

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
  onRequestArchive,
  onRequestDelete,
}: {
  course: BackendCourse;
  analytics: CourseAnalyticsSummary | null;
  onAddModule: () => void;
  onEditCourse: () => void;
  onLivePreview: () => void;
  onRequestPublish: () => void;
  onRequestArchive: () => void;
  onRequestDelete: () => void;
}) {
  const modules = course.modules ?? [];
  const totalLessons = modules.reduce((sum, m) => sum + m.lessons.length, 0);
  const totalSeconds = modules.reduce(
    (sum, m) => sum + m.lessons.reduce((lSum, l) => lSum + (l.durationSeconds || 0), 0),
    0,
  );
  const priceLabel =
    course.priceCents > 0
      ? `$${(course.priceCents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })} ${course.currency || 'USD'}`
      : 'Free';

  const statusTone =
    course.status === 'PUBLISHED' ? 'success' : course.status === 'ARCHIVED' ? 'neutral' : 'highlight';

  return (
    <Card className="overflow-hidden border-line bg-canvas shadow-sm">
      <div className="bg-gradient-to-r from-[var(--color-bg-brand-subtle)] via-canvas to-surface p-6">
        <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-start">
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone} dot>
                {course.status}
              </Badge>
              <Badge tone="brand">{course.category || 'General'}</Badge>
              <Badge tone="neutral">{priceLabel}</Badge>
              <span className="mono-id text-caption text-fg-secondary">/{course.slug}</span>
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
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button variant="secondary" icon={Eye} onClick={onLivePreview}>
              Live Preview
            </Button>
            <Button variant="secondary" icon={Pencil} onClick={onEditCourse}>
              Edit Course
            </Button>
            <Button variant="secondary" icon={Plus} onClick={onAddModule}>
              Add Module
            </Button>
            {course.status === 'DRAFT' && (
              <Button icon={Send} onClick={onRequestPublish}>
                Submit for Publish
              </Button>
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
    </Card>
  );
}
