import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BarChart3, BookOpen, Plus, Send, UploadCloud } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, ProgressBar, SearchField, TextInput, useToast } from '@/components/ui';
import { backendApi, type BackendCourse, type CourseAnalyticsSummary } from '@/lib/backendApi';
import { ApiError, uploadToPresignedUrl } from '@/lib/http';

export default function BackendCoursesPage() {
  const toast = useToast();
  const [courses, setCourses] = useState<BackendCourse[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Create course form
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  // Selected course detail & analytics
  const [selected, setSelected] = useState<BackendCourse | null>(null);
  const [analytics, setAnalytics] = useState<CourseAnalyticsSummary | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploadingLessonId, setUploadingLessonId] = useState<string | null>(null);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    try {
      const data = query.trim()
        ? await backendApi.courses.search(query.trim())
        : await backendApi.courses.listPublished();
      setCourses(data);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to load courses', 'danger');
    } finally {
      setLoading(false);
    }
  }, [query, toast]);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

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
      });
      toast('Draft course created');
      setTitle('');
      setSlug('');
      setDescription('');
      await selectCourse(created.id);
      await loadCourses();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to create course', 'danger');
    } finally {
      setCreating(false);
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
          <div className="md:col-span-3">
            <Button type="submit" icon={Plus} loading={creating}>
              Create draft course
            </Button>
          </div>
        </form>
      </Card>

      <div className="flex items-center justify-between gap-3">
        <SearchField value={query} onChange={setQuery} placeholder="Search published courses..." className="max-w-sm" />
        <Button variant="secondary" onClick={() => void loadCourses()} loading={loading}>
          Refresh
        </Button>
      </div>

      {courses.length === 0 && !loading ? (
        <EmptyState
          icon={BookOpen}
          title="No published courses found"
          description="Create a draft course above or submit one for Super Admin publish approval."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {courses.map((c) => (
            <Card key={c.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate font-semibold text-fg">{c.title}</span>
                  <Badge tone={c.status === 'PUBLISHED' ? 'success' : 'warning'}>{c.status}</Badge>
                </div>
                <p className="truncate text-caption text-fg-secondary">{c.description}</p>
              </div>
              <Button size="small" variant="secondary" onClick={() => void selectCourse(c.id)}>
                Manage
              </Button>
            </Card>
          ))}
        </div>
      )}

      {selected && (
        <Card className="space-y-5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-title-md font-semibold">{selected.title}</h2>
              <p className="text-caption text-fg-secondary">ID: <code>{selected.id}</code> · Status: {selected.status}</p>
            </div>
            {selected.status === 'DRAFT' && (
              <Button icon={Send} onClick={() => void handleRequestPublish(selected.id)}>
                Request Super Admin Publish
              </Button>
            )}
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

          <div className="space-y-3">
            {(selected.modules || []).map((m) => (
              <div key={m.id} className="rounded-lg border border-line p-3">
                <div className="font-semibold text-fg">{m.title}</div>
                <div className="mt-2 space-y-2">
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
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
