import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, BookOpen, ClipboardCheck, Layers, Plus } from 'lucide-react';
import {
  Badge, Button, Card, Dialog, EmptyState, PageHeader, TextInput, useModal, useToast,
} from '@/components/ui';
import { PaginationBar } from '@/components/PaginationBar';
import { getCachedCourseCover } from '@/lib/courseMedia';
import { CourseHeroHeader } from '@/components/courses/CourseHeroHeader';
import { CreateCourseModal } from '@/components/courses/CreateCourseModal';
import { EditCourseModal } from '@/components/courses/EditCourseModal';
import { LiveCoursePreviewModal } from '@/components/courses/LiveCoursePreviewModal';
import { CurriculumTab } from '@/components/courses/CurriculumTab';
import { CourseAssessmentsTab } from '@/components/courses/CourseAssessmentsTab';
import { SmartCourseSearch } from '@/components/courses/SmartCourseSearch';
import {
  backendApi,
  type AssessmentItem,
  type BackendCourse,
  type PaginatedResult,
} from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

type StudioTab = 'curriculum' | 'assessments';
type StatusFilter = 'ALL' | 'PUBLISHED' | 'COMING_SOON' | 'DRAFT' | 'ARCHIVED';

export default function BackendCoursesPage() {
  const toast = useToast();
  const modal = useModal();
  const queryClient = useQueryClient();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [page, setPage] = useState(1);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BackendCourse | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [addModuleOpen, setAddModuleOpen] = useState(false);
  const [moduleTitle, setModuleTitle] = useState('');
  const [addingModule, setAddingModule] = useState(false);

  const [selected, setSelected] = useState<BackendCourse | null>(null);
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [activeTab, setActiveTab] = useState<StudioTab>('curriculum');

  const { data: coursesPage, isFetching: loading } = useQuery<PaginatedResult<BackendCourse>>({
    queryKey: ['courses', query.trim(), page],
    queryFn: ({ signal }) => backendApi.admin.listOrgCourses({ page, limit: 20, q: query.trim(), signal }),
  });

  const courses = useMemo(() => {
    const items = coursesPage?.items ?? [];
    if (statusFilter === 'ALL') return items;
    return items.filter((c) => c.status === statusFilter);
  }, [coursesPage?.items, statusFilter]);

  const loadCourseStudio = useCallback(
    async (courseId: string) => {
      try {
        const [detail, courseAssessments] = await Promise.all([
          backendApi.courses.getById(courseId),
          backendApi.assessments.listForCourse(courseId).catch(() => []),
        ]);
        setSelected(detail);
        setAssessments(courseAssessments);
      } catch (err) {
        toast(err instanceof ApiError ? err.message : 'Failed to load course detail', 'danger');
      }
    },
    [toast],
  );

  useEffect(() => {
    if (!selected && courses[0]) {
      void loadCourseStudio(courses[0].id);
    }
  }, [courses, selected, loadCourseStudio]);

  const handleAddModule = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !moduleTitle.trim()) return;
    setAddingModule(true);
    try {
      const nextOrder = (selected.modules?.length || 0) + 1;
      await backendApi.courses.addModule(selected.id, {
        title: moduleTitle.trim(),
        sortOrder: nextOrder,
      });
      setModuleTitle('');
      setAddModuleOpen(false);
      toast('Module added');
      await loadCourseStudio(selected.id);
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Could Not Add Module',
        message: err instanceof ApiError ? err.message : 'Unable to add module.',
      });
    } finally {
      setAddingModule(false);
    }
  };

  const handleRequestPublish = async (course: BackendCourse) => {
    const ok = await modal.confirm({
      tone: 'primary',
      badge: 'Super Admin Approval',
      title: 'Submit Course for Publish?',
      message: 'This sends the course to the Super Admin vetting queue for live learner publication.',
      confirmLabel: 'Submit for Publish',
      details: [
        { label: 'Course', value: course.title },
        { label: 'Modules', value: String(course.modules?.length ?? 0) },
      ],
    });
    if (!ok) return;
    try {
      await backendApi.admin.requestPublishCourse(course.id, 'Curriculum verified and ready for learners.');
      void modal.response({
        tone: 'success',
        badge: 'PENDING APPROVAL',
        title: 'Publish Request Submitted',
        message: `"${course.title}" has been queued for Super Admin publish approval.`,
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Publish Request Failed',
        message: err instanceof ApiError ? err.message : 'Unable to submit publish request.',
      });
    }
  };

  const handleRequestArchive = async (course: BackendCourse) => {
    const ok = await modal.confirm({
      tone: 'warning',
      badge: 'Archive Request',
      title: 'Request Course Archival?',
      message: 'Archiving removes the course from new learner enrollments once approved by Super Admin.',
      confirmLabel: 'Request Archive',
      details: [{ label: 'Course', value: course.title }],
    });
    if (!ok) return;
    try {
      await backendApi.admin.requestArchiveCourse(course.id, 'Course scheduled for archival.');
      void modal.response({
        tone: 'info',
        badge: 'ARCHIVAL QUEUED',
        title: 'Archive Request Submitted',
        message: `Archive request for "${course.title}" has been submitted to Super Admin.`,
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Archive Request Failed',
        message: err instanceof ApiError ? err.message : 'Unable to submit archive request.',
      });
    }
  };

  const handleToggleComingSoon = async (course: BackendCourse) => {
    const nextStatus = course.status === 'COMING_SOON' ? 'DRAFT' : 'COMING_SOON';
    try {
      const updated = await backendApi.courses.updateStatus(course.id, nextStatus);
      setSelected((prev) => (prev ? { ...prev, status: updated.status } : prev));
      void queryClient.invalidateQueries({ queryKey: ['courses'] });
      void modal.response({
        tone: 'success',
        badge: updated.status,
        title: nextStatus === 'COMING_SOON' ? 'Course Marked Coming Soon' : 'Course Moved to Draft',
        message:
          nextStatus === 'COMING_SOON'
            ? `"${course.title}" is now visible on the public catalogue with a Coming Soon waitlist.`
            : `"${course.title}" has been returned to Draft status.`,
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Status Update Failed',
        message: err instanceof ApiError ? err.message : 'Unable to update course status.',
      });
    }
  };

  const handleGenerateAiQuizForLesson = async (lessonId: string, lessonTitle: string) => {
    try {
      const created = await backendApi.assessments.aiGenerate(lessonId);
      if (selected) await loadCourseStudio(selected.id);
      void modal.response({
        tone: 'success',
        badge: 'AI Quiz Ready',
        title: '5-Question Quiz Generated',
        message: `AI generated "${created.title}" for lesson "${lessonTitle}".`,
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'AI Quiz Generation Failed',
        message: err instanceof ApiError ? err.message : 'Unable to generate AI quiz.',
      });
    }
  };

  const handleRequestDeleteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await backendApi.admin.requestDeleteCourse(
        deleteTarget.id,
        deleteReason.trim() || 'Course deletion requested from Course Studio.',
      );
      const deletedTitle = deleteTarget.title;
      setDeleteTarget(null);
      setDeleteReason('');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
      void modal.response({
        tone: 'info',
        badge: 'SUPER ADMIN APPROVAL',
        title: 'Delete Request Submitted',
        message: `Deletion of "${deletedTitle}" has been routed to the Super Admin Vetting Queue (Maker-Checker governance).`,
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Delete Request Failed',
        message: err instanceof ApiError ? err.message : 'Unable to submit course deletion request.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Course Studio"
        description="Structure modules and lessons, upload course videos, attach assessments, and monitor learner completion."
        actions={
          <Button icon={Plus} onClick={() => setCreateModalOpen(true)}>
            New Course
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="space-y-3">
          <Card className="space-y-3 p-4">
            <SmartCourseSearch
              value={query}
              onChange={(val) => {
                setQuery(val);
                setPage(1);
              }}
              onSelectCourse={(courseId) => {
                void loadCourseStudio(courseId);
              }}
            />
            <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-line bg-surface p-1.5">
              {(['ALL', 'PUBLISHED', 'COMING_SOON', 'DRAFT', 'ARCHIVED'] as const).map((st) => {
                const count =
                  st === 'ALL'
                    ? (coursesPage?.items ?? []).length
                    : (coursesPage?.items ?? []).filter((c) => c.status === st).length;
                const dotColor =
                  st === 'PUBLISHED'
                    ? 'bg-accent-green'
                    : st === 'COMING_SOON'
                      ? 'bg-accent-blue'
                      : st === 'DRAFT'
                        ? 'bg-accent-orange'
                        : st === 'ARCHIVED'
                          ? 'bg-fg-tertiary'
                          : 'bg-brand';
                const label =
                  st === 'ALL'
                    ? 'All'
                    : st === 'PUBLISHED'
                      ? 'Published'
                      : st === 'COMING_SOON'
                        ? 'Soon'
                        : st === 'DRAFT'
                          ? 'Drafts'
                          : 'Archived';
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-caption font-medium transition ${
                      statusFilter === st ? 'bg-canvas text-fg shadow-sm' : 'text-fg-secondary hover:text-fg'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                      {label}
                    </span>
                    <span className="tabular text-[11px] opacity-75">{count}</span>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="divide-y divide-line overflow-hidden">
            {courses.length === 0 && !loading ? (
              <div className="p-4">
                <EmptyState
                  icon={BookOpen}
                  title="No courses found"
                  description="Adjust your search or create a new draft course."
                />
              </div>
            ) : (
              courses.map((c) => {
                const isSelected = selected?.id === c.id;
                const thumb = c.thumbnailUrl || getCachedCourseCover(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => void loadCourseStudio(c.id)}
                    className={`flex w-full items-start gap-3 p-3.5 text-left transition hover:bg-surface ${
                      isSelected ? 'bg-brand-subtle/60 border-l-2 border-l-brand' : ''
                    }`}
                  >
                    {thumb ? (
                      <img src={thumb} alt="" className="h-11 w-16 shrink-0 rounded-md object-cover border border-line" />
                    ) : (
                      <span className="flex h-11 w-16 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-fg-brand">
                        <BookOpen size={16} aria-hidden />
                      </span>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="line-clamp-2 text-body-sm font-semibold text-fg">{c.title}</span>
                        <Badge
                          tone={c.status === 'PUBLISHED' ? 'success' : c.status === 'ARCHIVED' ? 'neutral' : 'highlight'}
                        >
                          {c.status}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between text-caption text-fg-secondary">
                        <span>{c.category}</span>
                        <span>{c.priceCents > 0 ? `$${(c.priceCents / 100).toFixed(0)}` : 'Free'}</span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </Card>

          {coursesPage && coursesPage.totalPages > 1 && (
            <PaginationBar
              page={coursesPage.page}
              totalPages={coursesPage.totalPages}
              total={coursesPage.total}
              onPageChange={setPage}
            />
          )}
        </aside>

        <section className="min-w-0 space-y-5">
          {!selected ? (
            <Card className="p-10">
              <EmptyState
                icon={BookOpen}
                title="Select or create a course"
                description="Choose a course from the catalog on the left or create a new draft course to launch the Course Studio."
                action={
                  <Button icon={Plus} onClick={() => setCreateModalOpen(true)}>
                    New Course
                  </Button>
                }
              />
            </Card>
          ) : (
            <>
              <CourseHeroHeader
                course={selected}
                analytics={null}
                onAddModule={() => setAddModuleOpen(true)}
                onEditCourse={() => setEditModalOpen(true)}
                onLivePreview={() => setPreviewOpen(true)}
                onRequestPublish={() => void handleRequestPublish(selected)}
                onToggleComingSoon={() => void handleToggleComingSoon(selected)}
                onRequestArchive={() => void handleRequestArchive(selected)}
                onRequestDelete={() => {
                  setDeleteReason('');
                  setDeleteTarget(selected);
                }}
                onCoverUpdated={(url) => {
                  setSelected((prev) => (prev ? { ...prev, thumbnailUrl: url } : null));
                  void queryClient.invalidateQueries({ queryKey: ['courses'] });
                }}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'curriculum', label: 'Curriculum & Video', icon: Layers },
                      { id: 'assessments', label: `Assessments (${assessments.length})`, icon: ClipboardCheck },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-label-md transition ${
                          active
                            ? 'bg-brand text-fg-onbrand shadow-sm'
                            : 'bg-surface text-fg-secondary hover:bg-surface-hover hover:text-fg'
                        }`}
                      >
                        <Icon size={15} aria-hidden />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
                <Button
                  to={`/analytics?courseId=${selected.id}`}
                  variant="secondary"
                  size="small"
                  icon={BarChart3}
                >
                  Course Analytics
                </Button>
              </div>

              {activeTab === 'curriculum' && (
                <CurriculumTab
                  course={selected}
                  onCourseUpdated={() => loadCourseStudio(selected.id)}
                  onGenerateAiQuizForLesson={(lessonId, lessonTitle) =>
                    void handleGenerateAiQuizForLesson(lessonId, lessonTitle)
                  }
                />
              )}

              {activeTab === 'assessments' && (
                <CourseAssessmentsTab
                  course={selected}
                  assessments={assessments}
                  onRefreshAssessments={() => loadCourseStudio(selected.id)}
                />
              )}
            </>
          )}
        </section>
      </div>

      <CreateCourseModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreated={(created) => {
          void queryClient.invalidateQueries({ queryKey: ['courses'] });
          void loadCourseStudio(created.id);
        }}
      />

      <EditCourseModal
        course={selected}
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        onUpdated={(updated) => {
          void queryClient.invalidateQueries({ queryKey: ['courses'] });
          void loadCourseStudio(updated.id);
        }}
      />

      {selected && (
        <LiveCoursePreviewModal
          course={selected}
          assessments={assessments}
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
        />
      )}

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Request Course Deletion"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" form="delete-course-form" variant="danger" loading={deleting}>
              Submit to Super Admin
            </Button>
          </>
        }
      >
        <form id="delete-course-form" onSubmit={(e) => void handleRequestDeleteSubmit(e)} className="space-y-3">
          <p className="text-body-sm text-fg-secondary">
            Deleting <strong className="text-fg">{deleteTarget?.title}</strong> requires Super Admin Maker-Checker
            approval before learners lose access.
          </p>
          <TextInput
            label="Governance Reason"
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
            placeholder="Replaced by updated curriculum version"
            required
          />
        </form>
      </Dialog>

      <Dialog
        open={addModuleOpen}
        onClose={() => setAddModuleOpen(false)}
        title="Add Curriculum Module"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddModuleOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="add-module-form" loading={addingModule}>
              Add Module
            </Button>
          </>
        }
      >
        <form id="add-module-form" onSubmit={(e) => void handleAddModule(e)} className="space-y-3">
          <TextInput
            label="Module Title"
            value={moduleTitle}
            onChange={(e) => setModuleTitle(e.target.value)}
            placeholder="Module 1: Distributed Consensus & Raft"
            required
          />
        </form>
      </Dialog>
    </div>
  );
}
