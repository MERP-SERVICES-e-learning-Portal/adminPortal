import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, BookOpen, Plus, Send, UploadCloud } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, ProgressBar, SearchField, TextInput, useToast } from '@/components/ui';
import { PaginationBar } from '@/components/PaginationBar';
import { backendApi, type BackendCourse, type CourseAnalyticsSummary, type PaginatedResult } from '@/lib/backendApi';
import { ApiError, uploadToPresignedUrl } from '@/lib/http';

export default function BackendCoursesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  // Create course form
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [priceUsd, setPriceUsd] = useState('49');
  const [category, setCategory] = useState('Engineering');
  const [creating, setCreating] = useState(false);

  // Selected course detail, module/lesson forms & analytics
  const [selected, setSelected] = useState<BackendCourse | null>(null);
  const [analytics, setAnalytics] = useState<CourseAnalyticsSummary | null>(null);
  const [moduleTitle, setModuleTitle] = useState('');
  const [lessonTitleByModule, setLessonTitleByModule] = useState<Record<string, string>>({});
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploadingLessonId, setUploadingLessonId] = useState<string | null>(null);

  const { data: coursesPage, isFetching: loading, refetch: loadCourses } = useQuery<PaginatedResult<BackendCourse>>({
    queryKey: ['courses', query.trim(), page],
    queryFn: ({ signal }) => backendApi.admin.listOrgCourses({ page, limit: 20, q: query.trim(), signal }),
  });
  const courses = coursesPage?.items ?? [];

  const selectCourse = async (courseId: string) => {
    try {
      const [detail, kpis] = await Promise.all([
        backendApi.courses.getById(courseId),
        backendApi.analytics.getCourseAnalytics(courseId).catch(() => null),
      ]);
      setSelected(detail);
      setAnalytics(kpis);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to load course detail', 'danger');
    }
  };

  const handleCreateCourse = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !slug.trim()) return;
    setCreating(true);
    try {
      const created = await backendApi.courses.create({
        title: title.trim(),
        slug: slug.trim(),
        description: description.trim() || title.trim(),
        priceCents: Math.max(0, Math.round((Number(priceUsd) || 0) * 100)),
        currency: 'USD',
        category: category.trim() || 'Engineering',
      });
      toast('Draft course created');
      setTitle('');
      setSlug('');
      setDescription('');
      await selectCourse(created.id);
      await queryClient.invalidateQueries({ queryKey: ['courses'] });
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to create course', 'danger');
    } finally {
      setCreating(false);
    }
  };

  const handleAddModule = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !moduleTitle.trim()) return;
    try {
      const nextOrder = (selected.modules?.length || 0) + 1;
      await backendApi.courses.addModule(selected.id, {
        title: moduleTitle.trim(),
        sortOrder: nextOrder,
      });
      setModuleTitle('');
      toast('Module added');
      await selectCourse(selected.id);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to add module', 'danger');
    }
  };

  const handleAddLesson = async (moduleId: string, existingCount: number) => {
    const lessonTitle = (lessonTitleByModule[moduleId] || '').trim();
    if (!selected || !lessonTitle) return;
    try {
      await backendApi.courses.addLesson(moduleId, {
        title: lessonTitle,
        sortOrder: existingCount + 1,
        durationSeconds: 300,
      });
      setLessonTitleByModule((prev) => ({ ...prev, [moduleId]: '' }));
      toast('Lesson added');
      await selectCourse(selected.id);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to add lesson', 'danger');
    }
  };

  const handleRequestPublish = async (courseId: string) => {
    try {
      await backendApi.admin.requestPublishCourse(courseId, 'Curriculum verified and ready for learners.');
      toast('Publish request submitted to Super Admin vetting queue');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to request publish', 'danger');
    }
  };

  const handleRequestArchive = async (courseId: string) => {
    try {
      await backendApi.admin.requestArchiveCourse(courseId, 'Course scheduled for archival.');
      toast('Archive request submitted to Super Admin vetting queue');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to request archive', 'danger');
    }
  };

  const handleVideoUpload = async (lessonId: string, file: File) => {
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
      toast('Video uploaded to S3 and queued for HLS transcoding');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'S3 upload failed', 'danger');
    } finally {
      setUploadingLessonId(null);
      setUploadPct(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Courses, S3 Media & Analytics"
        description="Manage curriculum, upload raw video directly to S3, and submit draft courses for Super Admin publish approval."
      />

      <Card className="space-y-4 p-5">
        <h2 className="text-title-sm font-semibold">Create Draft Course</h2>
        <form onSubmit={(e) => void handleCreateCourse(e)} className="grid gap-3 md:grid-cols-3">
          <TextInput
            label="Course Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Distributed Systems Architecture"
          />
          <TextInput
            label="URL Slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="distributed-systems"
          />
          <TextInput
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Enterprise backend engineering"
          />
          <TextInput
            label="Price (USD)"
            type="number"
            value={priceUsd}
            onChange={(e) => setPriceUsd(e.target.value)}
            placeholder="49"
          />
          <TextInput
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Engineering"
          />
          <div className="self-end">
            <Button type="submit" icon={Plus} loading={creating}>
              Create draft course
            </Button>
          </div>
        </form>
      </Card>

      <div className="flex items-center justify-between gap-3">
        <SearchField value={query} onChange={(v) => { setQuery(v); setPage(1); }} placeholder="Search courses..." className="max-w-sm" />
        <Button variant="secondary" onClick={() => void loadCourses()} loading={loading}>
          Refresh
        </Button>
      </div>

      {courses.length === 0 && !loading ? (
        <EmptyState
          icon={BookOpen}
          title="No courses found"
          description="Create a draft course above to start building modules, lessons, and assessments."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {courses.map((c: BackendCourse) => (
            <Card key={c.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate font-semibold text-fg">{c.title}</span>
                  <Badge tone={c.status === 'PUBLISHED' ? 'success' : 'warning'}>{c.status}</Badge>
                </div>
                <p className="truncate text-caption text-fg-secondary">
                  {c.category} · {c.priceCents > 0 ? `$${(c.priceCents / 100).toFixed(2)}` : 'Free'} · {c.description}
                </p>
              </div>
              <Button size="small" variant="secondary" onClick={() => void selectCourse(c.id)}>
                Manage
              </Button>
            </Card>
          ))}
        </div>
      )}

      {coursesPage && (
        <PaginationBar
          page={coursesPage.page}
          totalPages={coursesPage.totalPages}
          total={coursesPage.total}
          onPageChange={setPage}
        />
      )}

      {selected && (
        <Card className="space-y-5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-title-md font-semibold">{selected.title}</h2>
              <p className="text-caption text-fg-secondary">
                {selected.category || 'General'} · Status: {selected.status === 'PUBLISHED' ? 'Live' : selected.status === 'DRAFT' ? 'Draft' : 'Archived'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {selected.status === 'DRAFT' && (
                <Button icon={Send} onClick={() => void handleRequestPublish(selected.id)}>
                  Request Super Admin Publish
                </Button>
              )}
              {selected.status === 'PUBLISHED' && (
                <Button variant="ghost" onClick={() => void handleRequestArchive(selected.id)}>
                  Request Archive
                </Button>
              )}
            </div>
          </div>

          {analytics && (
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-line p-3">
                <div className="flex items-center gap-1.5 text-caption text-fg-secondary"><BarChart3 size={14} /> Enrollments</div>
                <div className="mt-1 text-title-md font-semibold">{analytics.totalEnrollments}</div>
              </div>
              <div className="rounded-lg border border-line p-3">
                <div className="text-caption text-fg-secondary">Completion Rate</div>
                <div className="mt-1 text-title-md font-semibold">{analytics.completionRatePct}%</div>
              </div>
              <div className="rounded-lg border border-line p-3">
                <div className="text-caption text-fg-secondary">Avg Progress</div>
                <div className="mt-1 text-title-md font-semibold">{analytics.averageProgressPct}%</div>
              </div>
              <div className="rounded-lg border border-line p-3">
                <div className="text-caption text-fg-secondary">Active (7d)</div>
                <div className="mt-1 text-title-md font-semibold">{analytics.activeLast7Days}</div>
              </div>
            </div>
          )}

          <form onSubmit={(e) => void handleAddModule(e)} className="flex flex-wrap items-end gap-2">
            <div className="min-w-[240px] flex-1">
              <TextInput
                label="Add Module"
                value={moduleTitle}
                onChange={(e) => setModuleTitle(e.target.value)}
                placeholder="Module title (e.g., System Architecture)"
              />
            </div>
            <Button type="submit" size="small" icon={Plus}>
              Add module
            </Button>
          </form>

          <div className="space-y-3">
            {(selected.modules || []).map((m) => (
              <div key={m.id} className="space-y-3 rounded-lg border border-line p-3">
                <div className="font-semibold text-fg">{m.title}</div>
                <div className="space-y-2">
                  {m.lessons.map((l) => (
                    <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-surface px-3 py-2">
                      <span className="text-body-sm">{l.title}</span>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-caption font-medium text-fg-link hover:underline">
                        <UploadCloud size={14} />
                        <span>{uploadingLessonId === l.id ? `Uploading ${uploadPct ?? 0}%` : 'Upload video to S3'}</span>
                        <input
                          type="file"
                          accept="video/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleVideoUpload(l.id, f);
                          }}
                        />
                      </label>
                      {uploadingLessonId === l.id && uploadPct !== null && (
                        <div className="w-full">
                          <ProgressBar value={uploadPct} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={lessonTitleByModule[m.id] || ''}
                    onChange={(e) =>
                      setLessonTitleByModule((prev) => ({ ...prev, [m.id]: e.target.value }))
                    }
                    placeholder="New lesson title..."
                    className="min-w-[220px] flex-1 rounded-lg border border-line bg-canvas px-3 py-1.5 text-body-sm"
                  />
                  <Button
                    type="button"
                    size="small"
                    variant="secondary"
                    icon={Plus}
                    onClick={() => void handleAddLesson(m.id, m.lessons.length)}
                  >
                    Add lesson
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
