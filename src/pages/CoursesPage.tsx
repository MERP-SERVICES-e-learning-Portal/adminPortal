import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Archive, ArrowDown, ArrowUp, BookOpen, Check, ChevronDown, ChevronRight, ClipboardList, CheckCircle2, Clock, Eye, EyeOff, ExternalLink, Film, Globe, Link2, Lock, MessageSquare, Pencil, Plus, RefreshCw, RotateCcw, Save, ShieldCheck, SlidersHorizontal, Sparkles, Trash2, Unlock, UploadCloud, Users, Wrench, Zap } from 'lucide-react';
import { Avatar, Badge, Button, Card, Checkbox, CopyButton, Dialog, EmptyState, FileDrop, IconButton, Menu, ProgressBar, SearchField, SectionHeader, SegmentedControl, Select, StatCard, Switch, Tabs, TextArea, TextInput, useToast, type BadgeTone } from '@/components/ui';
import { AdminPage, useAdmin } from '@/layouts/AdminShell';
import { FollowUpModal } from '@/components/AdminModals';
import { CourseThumbnail, COURSE_ICONS, GRADIENTS } from '@/components/CourseThumbnail';
import { ActivityDialog } from './ActivityEditor';
import { hasAuthoredBrief } from '@/data/content';
import { KIND_META } from '@/components/StatusBadges';
import { CATEGORIES, courseStats, DEFAULT_AUTOMATION_RULES, getDefaultToolsForCategory, TOOL_PRESETS, type Activity, type Course, type CourseAutomationRules, type Level } from '@/data/courses';
import { courseProgress, meetsCompletion } from '@/store/AdminStore';
import { cn, DAY_MS, formatNGN, relativeDays, uid } from '@/lib/utils';

const STATUS_TONE: Record<Course['status'], BadgeTone> = { published: 'success', draft: 'highlight', archived: 'neutral' };
const STATUS_LABEL: Record<Course['status'], string> = { published: 'Published', draft: 'Draft', archived: 'Archived' };

/** PRD §8.5 — Courses list. */
export default function AdminCourses() {
  const A = useAdmin();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') || 'all') as Course['status'] | 'all';
  const [q, setQ] = useState('');
  const rows = A.state.courses.filter((c) => (status === 'all' || c.status === status) && (!q.trim() || c.title.toLowerCase().includes(q.trim().toLowerCase())));
  const count = (s: Course['status'] | 'all') => A.state.courses.filter((c) => s === 'all' || c.status === s).length;

  return (
    <AdminPage title="Courses" heading="Courses" description="Create, edit, publish and archive courses"
      actions={<Button icon={Plus} to="/courses/new">New course</Button>}>
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-5">
          <SegmentedControl ariaLabel="Filter by status" value={status} onChange={(v) => setParams(v === 'all' ? {} : { status: v }, { replace: true })}
            options={[{ value: 'all', label: 'All', count: count('all') }, { value: 'published', label: 'Published', count: count('published') }, { value: 'draft', label: 'Draft', count: count('draft') }, { value: 'archived', label: 'Archived', count: count('archived') }]} />
          <SearchField value={q} onChange={setQ} placeholder="Search courses" className="md:w-64" shadow={false} />
        </div>
        {rows.length ? (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[820px] text-left">
              <thead>
                <tr className="border-y border-line bg-surface text-label-sm text-fg-secondary">
                  {['Course', 'Price', 'Students', 'Curriculum', 'Status'].map((h, i) => <th key={h} scope="col" className={cn('py-2 font-medium', i === 0 ? 'px-5' : 'px-3')}>{h}</th>)}
                  <th scope="col" className="px-5 py-2"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const st = courseStats(c);
                  const students = A.state.enrolments.filter((e) => e.courseId === c.id).length;
                  return (
                    <tr key={c.id} className="border-b border-line last:border-0 hover:bg-surface">
                      <td className="px-5 py-3">
                        <Link to={`/courses/${c.id}`} className="flex items-center gap-3 hover:text-fg-brand">
                          <CourseThumbnail course={c} size="sm" className="w-14 shrink-0 rounded-sm" />
                          <span className="min-w-0"><span className="block truncate text-label-lg">{c.title}</span><span className="block text-caption text-fg-secondary">{c.category} · {c.level} · {c.instructor}</span></span>
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-body-md tabular">{formatNGN(c.price)}</td>
                      <td className="px-3 py-3 text-body-md tabular">{students}</td>
                      <td className="px-3 py-3 text-body-md text-fg-secondary">{c.modules.length} modules · {st.lessons} activities</td>
                      <td className="px-3 py-3"><Badge tone={STATUS_TONE[c.status]} dot>{STATUS_LABEL[c.status]}</Badge></td>
                      <td className="px-5 py-3 text-right">
                        <Menu items={[
                          { label: 'Edit', icon: Pencil, onSelect: () => navigate(`/courses/${c.id}`) },
                          c.status === 'published'
                            ? { label: 'Unpublish', icon: EyeOff, onSelect: () => { A.setCourseStatus(c.id, 'draft'); toast(`${c.title} moved to draft`, 'neutral'); } }
                            : { label: 'Publish', icon: Eye, onSelect: () => { if (!courseStats(c).lessons) { toast('Add at least one activity before publishing', 'danger'); return; } A.setCourseStatus(c.id, 'published'); toast(`${c.title} published`); } },
                          { label: 'View public page', icon: ExternalLink, onSelect: () => navigate(`/courses/${c.slug}`) },
                          c.status === 'archived'
                            ? { label: 'Restore to draft', icon: RotateCcw, onSelect: () => { A.setCourseStatus(c.id, 'draft'); toast('Course restored', 'neutral'); } }
                            : { label: 'Archive', icon: Archive, danger: true, onSelect: () => { A.setCourseStatus(c.id, 'archived'); toast(`${c.title} archived — enrolled students keep access`, 'neutral'); } },
                        ]} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <div className="border-t border-line p-5"><EmptyState icon={BookOpen} title="No courses in this view" action={<Button size="small" icon={Plus} to="/courses/new">New course</Button>} /></div>}
      </Card>
    </AdminPage>
  );
}

/* ------------------------------------------------------------------ */
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const blankActivity = (): Activity => ({ id: uid('a'), title: '', kind: 'task', lessonTitle: '', lessonMins: 30, live: false });
const blankCourse = (): Course => ({
  id: uid('c'), slug: '', title: '', tagline: '', description: '', category: 'Design', level: 'Beginner', durationWeeks: 4, hoursTotal: 12, price: 50000,
  accent: 'brand', icon: 'design', skills: [], outcomes: [], liveClasses: 0, instructor: '', rating: 0, learners: 0, status: 'draft',
  modules: [{ id: uid('m'), title: 'Module 1', activities: [blankActivity()] }],
});

/* ------------------------------------------------------------------ */
const VIDEO_EXT = ['.mp4', '.mov', '.webm', '.m4v'];
const MAX_VIDEO_GB = 4;
const fmtBytes = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`);

/**
 * Recorded lesson — upload a video file or link an approved video host (PRD §6.3).
 * Frontend build: the upload is simulated (progress only); the file is not stored.
 */
function RecordingDialog({ activity, onClose, onSave }: { activity: Activity; onClose: () => void; onSave: (video: Activity['video']) => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<'upload' | 'link'>(activity.video?.source === 'link' ? 'link' : 'upload');
  const [file, setFile] = useState<{ name: string; size: number } | null>(activity.video?.source === 'upload' ? { name: activity.video.fileName, size: activity.video.sizeBytes } : null);
  const [progress, setProgress] = useState(activity.video?.source === 'upload' ? 100 : 0);
  const [fileErr, setFileErr] = useState<string>();
  const [url, setUrl] = useState(activity.video?.source === 'link' ? activity.video.url : '');
  const [urlErr, setUrlErr] = useState<string>();
  const uploading = !!file && progress < 100;

  const pick = (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (!VIDEO_EXT.some((e) => f.name.toLowerCase().endsWith(e))) { setFileErr(`“${f.name}” isn’t a supported video. Use MP4, MOV, WEBM or M4V.`); return; }
    if (f.size > MAX_VIDEO_GB * 1e9) { setFileErr(`Videos must be ${MAX_VIDEO_GB} GB or smaller.`); return; }
    setFileErr(undefined); setFile({ name: f.name, size: f.size }); setProgress(0);
    const t = window.setInterval(() => setProgress((p) => { const n = Math.min(100, p + 4 + Math.random() * 9); if (n >= 100) window.clearInterval(t); return n; }), 120);
  };

  const save = () => {
    if (mode === 'upload') {
      if (!file) { setFileErr('Choose a video file to upload.'); return; }
      if (uploading) return;
      onSave({ source: 'upload', fileName: file.name, sizeBytes: file.size, uploadedAt: new Date().toISOString() });
    } else {
      try { const u = new URL(url.trim()); if (u.protocol !== 'https:') throw new Error(); } catch { setUrlErr('Enter a full https:// link to the video.'); return; }
      onSave({ source: 'link', url: url.trim(), addedAt: new Date().toISOString() });
    }
    toast('Recording attached — remember to save the course', 'neutral');
    onClose();
  };

  return (
    <Dialog open onClose={onClose} title="Lesson recording" size="lg"
      footer={<>
        {activity.video && <Button variant="danger" className="sm:mr-auto" icon={Trash2} onClick={() => { onSave(undefined); toast('Recording removed — remember to save the course', 'neutral'); onClose(); }}>Remove recording</Button>}
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button icon={Check} disabled={uploading} onClick={save}>{uploading ? `Uploading ${Math.round(progress)}%` : 'Use this recording'}</Button>
      </>}>
      <div className="flex flex-col gap-4">
        <div className="rounded-md bg-surface px-3 py-2.5">
          <p className="text-caption text-fg-secondary">Recorded lesson for</p>
          <p className="text-label-lg">{activity.lessonTitle || 'Untitled lesson'}{activity.title ? <span className="text-fg-secondary"> · {activity.title}</span> : null}</p>
        </div>
        <SegmentedControl ariaLabel="Recording source" value={mode} onChange={setMode} options={[{ value: 'upload', label: 'Upload video' }, { value: 'link', label: 'Video link' }]} />
        {mode === 'upload' ? (
          <div className="flex flex-col gap-3">
            {!file || fileErr ? (
              <FileDrop accept={VIDEO_EXT} onFiles={pick} error={fileErr} hint={`MP4, MOV, WEBM or M4V · up to ${MAX_VIDEO_GB} GB`} />
            ) : (
              <div className="flex items-center gap-3 rounded-md border border-line p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-subtle text-fg-brand"><Film size={18} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2"><span className="truncate text-label-lg">{file.name}</span><span className="shrink-0 text-caption text-fg-secondary tabular">{uploading ? `${Math.round(progress)}%` : fmtBytes(file.size)}</span></div>
                  {uploading ? <ProgressBar className="mt-2" value={progress} size="sm" label={`Uploading ${file.name}`} />
                    : <p className="mt-0.5 flex items-center gap-1 text-caption text-fg-success"><CheckCircle2 size={12} />Uploaded</p>}
                </div>
                {!uploading && <Button size="small" variant="secondary" icon={UploadCloud} onClick={() => { setFile(null); setProgress(0); }}>Replace</Button>}
              </div>
            )}
          </div>
        ) : (
          <TextInput label="Video URL" leadingIcon={Link2} placeholder="https://vimeo.com/… or https://player.mux.com/…" value={url}
            onChange={(e) => { setUrl(e.target.value); setUrlErr(undefined); }} error={urlErr}
            helper="Use a private or unlisted link from an approved host (e.g. Vimeo, Mux, Bunny Stream, YouTube unlisted)." />
        )}
        <p className="flex items-start gap-2 text-caption text-fg-tertiary"><ShieldCheck size={14} className="mt-px shrink-0" />Paid recordings are only streamed to enrolled students through signed, expiring URLs — never public links (PRD §6.3).</p>
      </div>
    </Dialog>
  );
}

const ACCENT_OPTIONS: { id: Course['accent']; label: string }[] = [
  { id: 'brand', label: 'Plum' },
  { id: 'violet', label: 'Violet' },
  { id: 'blue', label: 'Cobalt' },
  { id: 'green', label: 'Emerald' },
  { id: 'orange', label: 'Amber' },
  { id: 'yellow', label: 'Gold' },
  { id: 'pink', label: 'Rose' },
  { id: 'black', label: 'Midnight' },
];

const ICON_OPTIONS: { id: Course['icon']; label: string }[] = [
  { id: 'design', label: 'Design' },
  { id: 'product', label: 'Product' },
  { id: 'code', label: 'Code' },
  { id: 'data', label: 'Data' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'career', label: 'Career' },
  { id: 'security', label: 'Security' },
  { id: 'nocode', label: 'No-Code' },
];

/** PRD §6.3 / §7 — Course builder: Course → Module → Learning activity. */
export function CourseEditor() {
  const { courseId = 'new' } = useParams();
  const A = useAdmin();
  const toast = useToast();
  const navigate = useNavigate();
  const isNew = courseId === 'new';
  const original = useMemo(() => A.state.courses.find((x) => x.id === courseId || x.slug === courseId), [A.state.courses, courseId]);
  const [c, setC] = useState<Course>(() => (original ? JSON.parse(JSON.stringify(original)) : blankCourse()));
  const [autoSlug, setAutoSlug] = useState(() => isNew || !original?.slug || original.slug === slugify(original.title));
  const [editorParams] = useSearchParams();
  const [tab, setTab] = useState<'details' | 'curriculum' | 'learners' | 'publishing'>(() => { const t = editorParams.get('tab'); return t === 'curriculum' || t === 'publishing' || t === 'learners' ? t : 'details'; });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [recording, setRecording] = useState<{ mi: number; ai: number } | null>(null);
  const [details, setDetails] = useState<{ mi: number; ai: number } | null>(null);
  const [followUpTarget, setFollowUpTarget] = useState<{ userId?: string; label: string } | null>(null);
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});
  const [learnerFilter, setLearnerFilter] = useState<'all' | 'pending' | 'stalled' | 'on_track' | 'completed'>('all');
  const [learnerQuery, setLearnerQuery] = useState('');
  const [learnerPage, setLearnerPage] = useState(1);

  const set = <K extends keyof Course>(k: K, v: Course[K]) => {
    setC((x) => {
      const next = { ...x, [k]: v };
      if (k === 'title' && autoSlug) next.slug = slugify(String(v));
      return next;
    });
    setDirty(true);
  };
  const setModule = (mi: number, patch: Partial<Course['modules'][number]>) => { setC((x) => ({ ...x, modules: x.modules.map((m, i) => (i === mi ? { ...m, ...patch } : m)) })); setDirty(true); };
  const setAct = (mi: number, ai: number, patch: Partial<Activity>) => setModule(mi, { activities: c.modules[mi].activities.map((a, i) => (i === ai ? { ...a, ...patch } : a)) });
  const moveAct = (mi: number, ai: number, d: -1 | 1) => { const acts = [...c.modules[mi].activities]; const j = ai + d; if (j < 0 || j >= acts.length) return; [acts[ai], acts[j]] = [acts[j], acts[ai]]; setModule(mi, { activities: acts }); };
  const removeAct = (mi: number, ai: number) => {
    const act = c.modules[mi].activities[ai];
    if (A.activityHasRecords(act.id)) { toast('Students have progress on this activity — it can’t be deleted. Unpublish the course or edit it instead.', 'danger'); return; }
    setModule(mi, { activities: c.modules[mi].activities.filter((_, i) => i !== ai) });
  };
  const removeModule = (mi: number) => {
    if (c.modules[mi].activities.some((a) => A.activityHasRecords(a.id))) { toast('This module has activities with student progress and can’t be deleted.', 'danger'); return; }
    setC((x) => ({ ...x, modules: x.modules.filter((_, i) => i !== mi) })); setDirty(true);
  };

  const validate = (publish: boolean) => {
    const e: Record<string, string> = {};
    if (!c.title.trim()) e.title = 'Give the course a title.';
    if (!c.tagline.trim()) e.tagline = 'Add a one-line tagline for the catalogue.';
    if (!c.instructor.trim()) e.instructor = 'Who teaches this course?';
    if (!(c.price >= 0)) e.price = 'Enter a valid price.';
    const slug = slugify(c.slug || c.title);
    if (A.state.courses.some((x) => x.slug === slug && x.id !== c.id)) e.slug = 'Another course already uses this URL.';
    const emptyActs = c.modules.flatMap((m) => m.activities).filter((a) => !a.title.trim() || !a.lessonTitle.trim());
    if (emptyActs.length) e.curriculum = `${emptyActs.length} activit${emptyActs.length === 1 ? 'y is' : 'ies are'} missing a title or lesson.`;
    if (publish && !c.modules.some((m) => m.activities.length)) e.curriculum = 'Add at least one activity before publishing.';
    setErrors(e);
    if (e.title || e.tagline || e.instructor || e.slug) setTab('details');
    else if (e.price) setTab('publishing');
    else if (e.curriculum) setTab('curriculum');
    return !Object.keys(e).length;
  };

  const save = (status?: Course['status']) => {
    const next: Course = { ...c, status: status || c.status, slug: slugify(c.slug || c.title) };
    if (!validate(next.status === 'published')) { toast('Fix the highlighted fields', 'danger'); return; }
    A.saveCourse(next); setC(next); setDirty(false);
    toast(isNew ? 'Course created' : status === 'published' && c.status !== 'published' ? 'Course published' : 'Changes saved');
    if (isNew) navigate(`/courses/${next.id}`, { replace: true });
  };

  const st = courseStats(c);
  const courseTools = c.tools?.length ? c.tools : getDefaultToolsForCategory(c.category);
  const automation: CourseAutomationRules = { ...DEFAULT_AUTOMATION_RULES, ...(c.automation || {}) };
  const setAutomation = (key: keyof CourseAutomationRules, val: boolean) => {
    set('automation', { ...automation, [key]: val });
    toast(val ? 'Automation rule enabled' : 'Automation rule paused', 'neutral');
  };
  const toggleCourseTool = (tool: (typeof TOOL_PRESETS)[number]) => {
    const exists = courseTools.some((t) => t.id === tool.id);
    const next = exists ? courseTools.filter((t) => t.id !== tool.id) : [...courseTools, tool];
    set('tools', next);
  };
  const makeActivityWithTools = (): Activity => ({
    ...blankActivity(),
    toolIds: courseTools.map((t) => t.id),
  });

  const cohortRows = useMemo(() => {
    if (isNew) return [];
    const enrolments = A.state.enrolments.filter((e) => e.courseId === c.id);
    return enrolments.map((en) => {
      const student = A.state.users.find((u) => u.id === en.userId);
      const prog = courseProgress(A.state, en.userId, c);
      const completed = meetsCompletion(A.state, en.userId, c);
      const subs = A.state.submissions.filter((s) => s.courseId === c.id && s.userId === en.userId);
      const pendingSubs = subs.filter((s) => !s.review).length;
      const graded = subs.filter((s) => s.review);
      const avgScore = graded.length
        ? Math.round(graded.reduce((sum, s) => sum + ((s.review!.score / s.review!.maxScore) * 100), 0) / graded.length)
        : null;
      const sortedDates = subs.map((s) => s.submittedAt).sort();
      const lastActive = sortedDates[sortedDates.length - 1] || en.enrolledAt;
      const daysIdle = Math.floor((Date.now() - +new Date(lastActive)) / DAY_MS);
      const stalled = !completed && daysIdle >= 7;
      return { en, student, prog, completed, pendingSubs, avgScore, lastActive, daysIdle, stalled };
    }).filter((r) => Boolean(r.student));
  }, [A.state, c, isNew]);

  const active7d = cohortRows.filter((r) => r.daysIdle <= 7).length;
  const stalledRows = cohortRows.filter((r) => r.stalled);
  const courseSubs = useMemo(() => A.state.submissions.filter((s) => s.courseId === c.id), [A.state.submissions, c.id]);
  const coursePendingReviews = courseSubs.filter((s) => !s.review).length;
  const courseGraded = courseSubs.filter((s) => s.review);
  const courseApprovalRate = courseGraded.length
    ? Math.round((courseGraded.filter((s) => s.review?.decision === 'approved').length / courseGraded.length) * 100)
    : 100;
  const courseRevenue = A.state.payments.filter((p) => p.courseId === c.id && p.status === 'success').reduce((n, p) => n + p.amount, 0);

  const taskBottlenecks = useMemo(() => {
    if (isNew) return [];
    return c.modules.flatMap((m, mi) =>
      m.activities
        .filter((a) => a.kind === 'task')
        .map((a, ai) => {
          const subs = courseSubs.filter((s) => s.activityId === a.id);
          const waiting = subs.filter((s) => !s.review).length;
          const approved = subs.filter((s) => s.review?.decision === 'approved').length;
          const graded = subs.filter((s) => s.review);
          const avg = graded.length
            ? Math.round(graded.reduce((sum, s) => sum + (s.review!.score / s.review!.maxScore) * 100, 0) / graded.length)
            : null;
          return { id: a.id, code: `${mi + 1}.${ai + 1}`, title: a.title || 'Untitled task', total: subs.length, waiting, approved, avg };
        }),
    );
  }, [c.modules, courseSubs, isNew]);

  const filteredCohort = useMemo(() => {
    const q = learnerQuery.trim().toLowerCase();
    return cohortRows.filter((r) => {
      if (learnerFilter === 'pending' && r.pendingSubs === 0) return false;
      if (learnerFilter === 'stalled' && !r.stalled) return false;
      if (learnerFilter === 'completed' && !r.completed) return false;
      if (learnerFilter === 'on_track' && (r.completed || r.stalled)) return false;
      if (q && !r.student!.name.toLowerCase().includes(q) && !r.student!.email.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [cohortRows, learnerFilter, learnerQuery]);

  if (!isNew && !original) {
    return (
      <AdminPage title="Course not found">
        <EmptyState title="Course not found" action={<Button to="/courses">Back to courses</Button>} />
      </AdminPage>
    );
  }

  const PAGE_SIZE = 10;
  const totalPages = Math.max(1, Math.ceil(filteredCohort.length / PAGE_SIZE));
  const safePage = Math.min(learnerPage, totalPages);
  const pagedCohort = filteredCohort.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const normalizedSlug = slugify(c.slug || c.title);
  const slugTaken = Boolean(normalizedSlug && A.state.courses.some((x) => x.slug === normalizedSlug && x.id !== c.id));
  const readinessItems = [
    { label: 'Title & catalogue tagline', ok: Boolean(c.title.trim() && c.tagline.trim()) },
    { label: 'Instructor assigned', ok: Boolean(c.instructor.trim()) },
    { label: 'Unique URL slug', ok: Boolean(normalizedSlug && !slugTaken) },
    { label: 'At least 1 curriculum activity', ok: c.modules.some((m) => m.activities.length > 0) },
  ];
  const readinessOk = readinessItems.filter((r) => r.ok).length;

  return (
    <AdminPage title={isNew ? 'New course' : c.title} crumbs={[{ label: 'Courses', to: '/courses' }]}
      heading={<span className="flex flex-wrap items-center gap-3">{isNew ? 'New course' : c.title || 'Untitled course'}<Badge tone={STATUS_TONE[c.status]} dot>{STATUS_LABEL[c.status]}</Badge></span>}
      description={`${c.modules.length} modules · ${st.lessons} activities · ${cohortRows.length} active learners${dirty ? ' · unsaved changes' : ''}`}
      actions={<>
        {!isNew && <Button variant="ghost" icon={ExternalLink} to={`/courses/${c.slug}`}>Preview</Button>}
        <Button variant="secondary" icon={Save} onClick={() => save()}>Save</Button>
        {c.status !== 'published' && <Button icon={Eye} onClick={() => save('published')}>Publish</Button>}
      </>}>
      <Tabs className="mb-5" value={tab} onChange={setTab} options={[
        { value: 'details', label: 'Details' },
        { value: 'curriculum', label: 'Curriculum', count: st.lessons },
        ...(!isNew ? [{ value: 'learners' as const, label: 'Learners & Tracker', count: cohortRows.length }] : []),
        { value: 'publishing', label: 'Pricing & publishing' },
      ]} />

      <div key={tab} className="animate-fade-up">
      {tab === 'details' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] [&>*]:min-w-0">
          {/* Left: Structured 3-Section Form */}
          <div className="flex flex-col gap-6">
            <Card className="flex flex-col gap-4">
              <SectionHeader
                title="Course identity"
                subtitle="How this program appears in the academy catalogue and search"
              />
              <TextInput
                label="Course title"
                value={c.title}
                onChange={(e) => set('title', e.target.value)}
                error={errors.title}
                placeholder="e.g. UI/UX Design Foundations"
              />
              <TextInput
                label="Tagline"
                value={c.tagline}
                onChange={(e) => set('tagline', e.target.value)}
                error={errors.tagline}
                helper={`${c.tagline.length}/120 characters · Shown on catalogue cards.`}
              />
              <TextArea
                label="Description"
                value={c.description}
                onChange={(e) => set('description', e.target.value)}
                className="min-h-[110px]"
                placeholder="Summarize what students will build and achieve..."
              />
            </Card>

            <Card className="flex flex-col gap-4">
              <SectionHeader
                title="Program structure & instruction"
                subtitle="Pacing, difficulty level, and lead instructor"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Category"
                  value={c.category}
                  onChange={(e) => set('category', e.target.value as Course['category'])}
                  options={CATEGORIES.map((x) => ({ value: x, label: x }))}
                />
                <Select
                  label="Difficulty level"
                  value={c.level}
                  onChange={(e) => set('level', e.target.value as Level)}
                  options={['Beginner', 'Intermediate', 'Advanced'].map((x) => ({ value: x, label: x }))}
                />
                <TextInput
                  label="Duration (weeks)"
                  type="number"
                  min={1}
                  value={c.durationWeeks}
                  onChange={(e) => set('durationWeeks', Number(e.target.value))}
                />
                <TextInput
                  label="Total hours"
                  type="number"
                  min={1}
                  value={c.hoursTotal}
                  onChange={(e) => set('hoursTotal', Number(e.target.value))}
                />
                <TextInput
                  label="Lead instructor"
                  value={c.instructor}
                  onChange={(e) => set('instructor', e.target.value)}
                  error={errors.instructor}
                />
                <TextInput
                  label="Planned live classes"
                  type="number"
                  min={0}
                  value={c.liveClasses}
                  onChange={(e) => set('liveClasses', Number(e.target.value))}
                />
              </div>
            </Card>

            <Card className="flex flex-col gap-4">
              <SectionHeader
                title="Learning outcomes & skills"
                subtitle="Key competencies displayed on the course overview page"
                action={
                  <Badge tone="neutral">
                    {c.outcomes.filter((o) => o.trim()).length} outcomes
                  </Badge>
                }
              />
              <TextArea
                label="Learning outcomes"
                helper="Enter one outcome per line."
                value={c.outcomes.join('\n')}
                onChange={(e) => set('outcomes', e.target.value.split('\n').filter((l, i, arr) => l.trim() || i === arr.length - 1))}
                className="min-h-[104px]"
              />
              <div>
                <TextInput
                  label="Skills & tags"
                  helper="Separate skills with commas."
                  value={c.skills.join(', ')}
                  onChange={(e) => set('skills', e.target.value.split(',').map((x) => x.trimStart()))}
                />
                {c.skills.some((s) => s.trim()) && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {c.skills.filter((s) => s.trim()).map((s, idx) => (
                      <Badge key={`${s}-${idx}`} tone="neutral">{s.trim()}</Badge>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Right: Visual Preview, Automated Slug & Readiness */}
          <div className="flex flex-col gap-6">
            <Card padded={false} className="overflow-hidden">
              <CourseThumbnail course={c} />
              <div className="flex flex-col gap-4 p-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-label-md text-fg">Card theme</span>
                    <span className="text-caption text-fg-secondary">
                      {ACCENT_OPTIONS.find((a) => a.id === c.accent)?.label || 'Plum'}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-8 gap-2">
                    {ACCENT_OPTIONS.map((opt) => {
                      const active = c.accent === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={opt.label}
                          aria-label={`Select ${opt.label} theme`}
                          onClick={() => set('accent', opt.id)}
                          className={cn(
                            'h-7 w-7 rounded-full transition-transform duration-150 hover:scale-110',
                            active ? 'ring-2 ring-[var(--color-border-focus)] ring-offset-2 ring-offset-[var(--color-bg-canvas)]' : 'ring-1 ring-black/10',
                          )}
                          style={{ background: GRADIENTS[opt.id] }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-line pt-3.5">
                  <span className="text-label-md text-fg">Subject icon</span>
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {ICON_OPTIONS.map((opt) => {
                      const Icon = COURSE_ICONS[opt.id];
                      const active = c.icon === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => set('icon', opt.id)}
                          className={cn(
                            'flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-medium transition-all duration-150',
                            active
                              ? 'border-line-focus bg-brand-subtle text-fg-brand'
                              : 'border-line bg-surface/50 text-fg-secondary hover:border-line-strong hover:text-fg',
                          )}
                        >
                          <Icon size={15} aria-hidden />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Card>

            {/* Automated Backend-Ready URL Slug Card */}
            <Card className="flex flex-col gap-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Globe size={15} className="text-fg-brand" aria-hidden />
                    <h3 className="text-label-lg text-fg">Course URL & slug</h3>
                  </div>
                  <p className="mt-0.5 text-caption text-fg-secondary">
                    {autoSlug ? 'Automatically synced with course title.' : 'Custom URL path enabled.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextAuto = !autoSlug;
                    setAutoSlug(nextAuto);
                    if (nextAuto) set('slug', slugify(c.title));
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-medium text-fg-secondary transition hover:border-line-strong hover:text-fg"
                  title={autoSlug ? 'Switch to manual slug' : 'Auto-sync slug from title'}
                >
                  {autoSlug ? <Lock size={11} aria-hidden /> : <Unlock size={11} aria-hidden />}
                  {autoSlug ? 'Auto' : 'Manual'}
                </button>
              </div>

              <div className={cn(
                'flex items-center overflow-hidden rounded-lg border bg-canvas transition-colors focus-within:border-line-focus',
                errors.slug || slugTaken ? 'border-accent-red' : 'border-line',
              )}>
                <span className="shrink-0 border-r border-line bg-surface px-2.5 py-2 text-caption text-fg-tertiary">
                  /courses/
                </span>
                <input
                  aria-label="Course URL slug"
                  value={c.slug}
                  placeholder={slugify(c.title) || 'course-url'}
                  onChange={(e) => {
                    setAutoSlug(false);
                    set('slug', slugify(e.target.value));
                  }}
                  className="min-w-0 flex-1 bg-transparent px-2.5 py-2 text-body-sm text-fg outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                {slugTaken || errors.slug ? (
                  <span className="text-caption font-medium text-fg-danger">
                    {errors.slug || 'URL already in use by another course'}
                  </span>
                ) : normalizedSlug ? (
                  <span className="inline-flex items-center gap-1 text-caption font-medium text-fg-success">
                    <CheckCircle2 size={13} aria-hidden /> Available
                  </span>
                ) : (
                  <span className="text-caption text-fg-tertiary">Enter a title to generate URL</span>
                )}

                <div className="flex items-center gap-1.5">
                  {!autoSlug && c.title.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setAutoSlug(true);
                        set('slug', slugify(c.title));
                      }}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-caption text-fg-brand transition hover:bg-brand-subtle"
                    >
                      <RefreshCw size={11} aria-hidden /> Sync
                    </button>
                  )}
                  {normalizedSlug && (
                    <CopyButton value={`/courses/${normalizedSlug}`} label="Copy course path" />
                  )}
                </div>
              </div>
            </Card>

            {/* Publish Readiness Checklist */}
            <Card className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-label-lg text-fg">Publish readiness</h3>
                <Badge tone={readinessOk === readinessItems.length ? 'success' : 'neutral'}>
                  {readinessOk}/{readinessItems.length}
                </Badge>
              </div>
              <ul className="space-y-2">
                {readinessItems.map((item) => (
                  <li key={item.label} className="flex items-center gap-2 text-body-sm">
                    <CheckCircle2
                      size={15}
                      className={item.ok ? 'shrink-0 text-fg-success' : 'shrink-0 text-fg-tertiary'}
                      aria-hidden
                    />
                    <span className={item.ok ? 'text-fg' : 'text-fg-secondary'}>{item.label}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}

      {tab === 'curriculum' && (
        <div className="flex flex-col gap-5">
          {/* Compact Expandable Course Toolkit Bar */}
          <Card className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-subtle text-fg-brand">
                  <Wrench size={15} aria-hidden />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-label-lg text-fg">Workspace tools</h3>
                    <Badge tone="brand">{courseTools.length} active</Badge>
                  </div>
                  <p className="text-caption text-fg-secondary">
                    {courseTools.length
                      ? courseTools.map((t) => t.name).join(' · ')
                      : 'No tools linked yet — new tasks auto-inherit selected tools.'}
                  </p>
                </div>
              </div>
              <Button
                size="small"
                variant="secondary"
                icon={SlidersHorizontal}
                onClick={() => setToolsExpanded((v) => !v)}
              >
                {toolsExpanded ? 'Done' : 'Configure tools'}
              </Button>
            </div>

            {toolsExpanded && (
              <div className="flex flex-wrap gap-2 border-t border-line pt-3 animate-fade-up">
                {TOOL_PRESETS.map((tool) => {
                  const active = courseTools.some((t) => t.id === tool.id);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => toggleCourseTool(tool)}
                      title={tool.purpose}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-caption font-medium transition-all duration-150',
                        active
                          ? 'border-line-focus bg-brand-subtle text-fg-brand shadow-xs'
                          : 'border-line bg-surface/60 text-fg-secondary hover:border-line-strong hover:text-fg',
                      )}
                    >
                      {active && <Check size={12} aria-hidden />}
                      <span>{tool.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {errors.curriculum && (
            <p className="rounded-lg bg-tint-danger px-3.5 py-2.5 text-body-md text-fg-danger" role="alert">
              {errors.curriculum}
            </p>
          )}

          {(() => {
            const generic = c.modules.flatMap((m) => m.activities).filter((a) => a.kind === 'task' && !hasAuthoredBrief(a)).length;
            const missing = c.modules.flatMap((m) => m.activities).reduce((n, a) => n + (a.video ? 0 : 1) + (a.extraLessons || []).filter((x) => !x.video).length, 0);
            if (!generic && !missing) return null;
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface/70 px-4 py-2.5 text-caption text-fg-secondary">
                <div className="flex flex-wrap items-center gap-3">
                  {generic > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <ClipboardList size={14} className="text-fg-brand" aria-hidden />
                      {generic} task{generic === 1 ? '' : 's'} using starter brief
                    </span>
                  )}
                  {missing > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-fg-warning">
                      <Film size={14} aria-hidden />
                      {missing} lesson{missing === 1 ? '' : 's'} missing video
                    </span>
                  )}
                </div>
                <span className="text-fg-tertiary">Click Edit on any activity to customize</span>
              </div>
            );
          })()}

          {/* Collapsible Accordion Module Cards */}
          {c.modules.map((m, mi) => {
            const modTasks = m.activities.filter((a) => a.kind === 'task').length;
            const modMins = m.activities.reduce((n, a) => n + a.lessonMins, 0);
            const isCollapsed = !!collapsedModules[m.id];
            return (
              <Card key={m.id} padded={false} className="overflow-hidden transition-shadow duration-200 hover:shadow-sm">
                <div className="flex items-center gap-2.5 border-b border-line bg-surface px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setCollapsedModules((prev) => ({ ...prev, [m.id]: !prev[m.id] }))}
                    aria-label={isCollapsed ? `Expand Module ${mi + 1}` : `Collapse Module ${mi + 1}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-fg-secondary transition hover:bg-canvas hover:text-fg"
                  >
                    {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                  </button>
                  <Badge tone="neutral">Module {mi + 1}</Badge>
                  <input
                    aria-label={`Module ${mi + 1} title`}
                    value={m.title}
                    onChange={(e) => setModule(mi, { title: e.target.value })}
                    className="h-8 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 text-label-lg text-fg outline-none hover:border-line focus:border-line-focus focus:bg-canvas"
                  />
                  <span className="hidden text-caption text-fg-tertiary sm:inline">
                    {m.activities.length} items · {modTasks} tasks · {modMins} mins
                  </span>
                  <IconButton icon={Trash2} label={`Delete module ${mi + 1}`} size="small" variant="ghost" onClick={() => removeModule(mi)} />
                </div>

                {!isCollapsed && (
                  <>
                    <ul className="divide-y divide-line">
                      {m.activities.map((a, ai) => {
                        const K = KIND_META[a.kind];
                        const isTask = a.kind === 'task';
                        return (
                          <li
                            key={a.id}
                            className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-surface-hover/50 lg:flex-row lg:items-center lg:justify-between"
                          >
                            <div className="flex min-w-0 items-start gap-3">
                              <span className="mt-0.5 flex h-6 w-8 shrink-0 items-center justify-center rounded-md bg-surface text-caption font-semibold tabular text-fg-secondary">
                                {mi + 1}.{ai + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setDetails({ mi, ai })}
                                    className="truncate text-left text-label-lg text-fg transition hover:text-fg-brand"
                                  >
                                    {a.title || 'Untitled activity'}
                                  </button>
                                  <Badge tone={isTask ? 'brand' : a.kind === 'assessment' ? 'highlight' : 'neutral'}>
                                    {K.label}
                                  </Badge>
                                  {a.live && <Badge tone="info">Live walkthrough</Badge>}
                                  {a.published === false && <Badge tone="neutral" icon={EyeOff}>Hidden</Badge>}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-fg-secondary">
                                  <span className="inline-flex items-center gap-1">
                                    <Film size={12} aria-hidden /> {a.lessonTitle || 'No lesson title'}
                                  </span>
                                  <span className="inline-flex items-center gap-1 tabular">
                                    <Clock size={12} aria-hidden /> {a.lessonMins} mins
                                    {!!a.extraLessons?.length && ` (+${a.extraLessons.length} extra)`}
                                  </span>
                                  {a.portfolioArtifact && (
                                    <span className="inline-flex items-center gap-1 text-fg-brand">
                                      <Sparkles size={12} aria-hidden /> {a.portfolioArtifact}
                                    </span>
                                  )}
                                  {!!a.toolIds?.length && (
                                    <span className="inline-flex items-center gap-1">
                                      <Wrench size={12} aria-hidden /> {a.toolIds.length} tool{a.toolIds.length > 1 ? 's' : ''}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-1.5 pl-11 lg:pl-0">
                              <Button
                                size="small"
                                variant={a.video ? 'ghost' : 'secondary'}
                                icon={a.video ? CheckCircle2 : UploadCloud}
                                className={cn(a.video && 'text-fg-success')}
                                onClick={() => setRecording({ mi, ai })}
                              >
                                {a.video ? 'Video ready' : 'Add video'}
                              </Button>
                              <Button
                                size="small"
                                variant="secondary"
                                icon={Pencil}
                                onClick={() => setDetails({ mi, ai })}
                              >
                                Edit
                              </Button>
                              <Menu
                                label={`Actions for ${a.title || 'activity'}`}
                                items={[
                                  { label: a.live ? 'Remove live walkthrough' : 'Mark as live walkthrough', icon: Zap, onSelect: () => setAct(mi, ai, { live: !a.live }) },
                                  ...(ai > 0 ? [{ label: 'Move up', icon: ArrowUp, onSelect: () => moveAct(mi, ai, -1) }] : []),
                                  ...(ai < m.activities.length - 1 ? [{ label: 'Move down', icon: ArrowDown, onSelect: () => moveAct(mi, ai, 1) }] : []),
                                  { label: 'Delete activity', icon: Trash2, danger: true, onSelect: () => removeAct(mi, ai) },
                                ]}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="border-t border-line bg-surface/40 px-4 py-2.5">
                      <Button
                        size="small"
                        variant="ghost"
                        icon={Plus}
                        onClick={() => setModule(mi, { activities: [...m.activities, makeActivityWithTools()] })}
                      >
                        Add activity
                      </Button>
                    </div>
                  </>
                )}
              </Card>
            );
          })}

          <Button
            variant="secondary"
            icon={Plus}
            className="self-start"
            onClick={() => {
              setC((x) => ({
                ...x,
                modules: [...x.modules, { id: uid('m'), title: `Module ${x.modules.length + 1}`, activities: [makeActivityWithTools()] }],
              }));
              setDirty(true);
            }}
          >
            Add module
          </Button>
        </div>
      )}

      {tab === 'learners' && !isNew && (
        <div className="flex flex-col gap-6">
          {/* Scale-Ready Submission Pipeline KPI Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard label="Currently taking" value={String(cohortRows.length)} footer={<span>{active7d} active in last 7d</span>} icon={Users} accent="brand" />
            <StatCard label="Submissions" value={String(courseSubs.length)} footer={<span>Across {taskBottlenecks.length} tasks</span>} icon={ClipboardList} accent="blue" />
            <StatCard label="Waiting review" value={String(coursePendingReviews)} footer={<Link to="/assignments" className="text-fg-link hover:underline">Open review queue →</Link>} icon={Clock} accent={coursePendingReviews ? 'orange' : 'green'} />
            <StatCard label="Approval rate" value={`${courseApprovalRate}%`} footer={<span>{courseGraded.length} graded submissions</span>} icon={CheckCircle2} accent="green" />
            <StatCard label="Course revenue" value={formatNGN(courseRevenue)} footer={<span>Settled purchases</span>} icon={Sparkles} accent="yellow" />
          </div>

          {/* Automated Student Lifecycle Rules + Task Bottleneck Radar */}
          <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
            <Card className="flex flex-col gap-4">
              <SectionHeader
                title="Automated learner workflows"
                subtitle="Hands-free check-ins and notifications that scale to millions of students"
                action={<Badge tone="success" icon={Zap}>Automated</Badge>}
              />
              <div className="divide-y divide-line">
                {[
                  { key: 'welcomeKickoff' as const, title: 'Welcome & workspace kickoff', desc: 'Send starter guide and integrated tools as soon as a student enrols.' },
                  { key: 'inactivityCheckIn' as const, title: '7-day gentle check-in', desc: 'Automatically nudge learners who pause for 7 days without submitting.' },
                  { key: 'instantGradingAlert' as const, title: 'Instant grading notification', desc: 'Notify learners in the LMS and by email the moment a reviewer grades their task.' },
                  { key: 'autoCertificate' as const, title: 'Automatic certificate issuance', desc: 'Issue a verified certificate as soon as all required tasks are approved.' },
                ].map((rule) => (
                  <div key={rule.key} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-label-md text-fg">{rule.title}</p>
                      <p className="mt-0.5 text-caption text-fg-secondary">{rule.desc}</p>
                    </div>
                    <Switch
                      label={rule.title}
                      checked={automation[rule.key]}
                      onChange={(v) => setAutomation(rule.key, v)}
                    />
                  </div>
                ))}
              </div>
            </Card>

            <Card padded={false} className="overflow-hidden flex flex-col">
              <div className="border-b border-line px-5 py-4">
                <h2 className="text-h3 text-fg">Task submission radar</h2>
                <p className="mt-0.5 text-caption text-fg-secondary">
                  Aggregated by task so you spot review bottlenecks instantly at any scale.
                </p>
              </div>
              {taskBottlenecks.length === 0 ? (
                <div className="p-6 text-body-sm text-fg-secondary">No practical tasks in this course yet.</div>
              ) : (
                <ul className="divide-y divide-line">
                  {taskBottlenecks.slice(0, 6).map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-label-md text-fg">
                          <span className="mr-1.5 text-caption tabular text-fg-tertiary">{t.code}</span>
                          {t.title}
                        </p>
                        <p className="text-caption text-fg-secondary">
                          {t.total} submitted · {t.approved} approved{t.avg !== null ? ` · ${t.avg}% avg` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {t.waiting > 0 ? (
                          <Button size="small" variant="secondary" to="/assignments">
                            {t.waiting} waiting
                          </Button>
                        ) : (
                          <Badge tone="success">Caught up</Badge>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {/* Searchable, Segmented & Paginated Learner Tracker */}
          <Card padded={false} className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-line px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-h3 text-fg">Enrolled learner tracker</h2>
                  <p className="mt-0.5 text-caption text-fg-secondary">
                    Filter by status or search to inspect individual progress and send targeted follow-ups.
                  </p>
                </div>
                {stalledRows.length > 0 && (
                  <Button
                    size="small"
                    icon={MessageSquare}
                    onClick={() => setFollowUpTarget({ label: `${stalledRows.length} stalled learner${stalledRows.length > 1 ? 's' : ''}` })}
                  >
                    Nudge paused ({stalledRows.length})
                  </Button>
                )}
              </div>

              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <SegmentedControl
                  ariaLabel="Filter learners"
                  value={learnerFilter}
                  onChange={(v) => { setLearnerFilter(v); setLearnerPage(1); }}
                  options={[
                    { value: 'all', label: 'All', count: cohortRows.length },
                    { value: 'pending', label: 'Waiting review', count: cohortRows.filter((r) => r.pendingSubs > 0).length },
                    { value: 'stalled', label: 'Paused 7d+', count: stalledRows.length },
                    { value: 'on_track', label: 'On track' },
                    { value: 'completed', label: 'Completed' },
                  ]}
                />
                <SearchField
                  value={learnerQuery}
                  onChange={(v) => { setLearnerQuery(v); setLearnerPage(1); }}
                  placeholder="Search student name or email"
                  className="md:w-64"
                  shadow={false}
                />
              </div>
            </div>

            {pagedCohort.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon={Users}
                  title="No matching learners"
                  description="Adjust your filter or search query to view enrolled students."
                />
              </div>
            ) : (
              <>
                <div className="relative overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left">
                    <thead>
                      <tr className="border-b border-line bg-surface text-label-sm text-fg-secondary">
                        <th className="px-5 py-2.5 font-medium">Student</th>
                        <th className="px-3 py-2.5 font-medium">Progress</th>
                        <th className="px-3 py-2.5 font-medium">Pending</th>
                        <th className="px-3 py-2.5 font-medium">Avg. score</th>
                        <th className="px-3 py-2.5 font-medium">Last active</th>
                        <th className="px-3 py-2.5 font-medium">Status</th>
                        <th className="px-5 py-2.5 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedCohort.map(({ student, prog, completed, pendingSubs, avgScore, lastActive, stalled }) => (
                        <tr key={student!.id} className="border-b border-line last:border-0 hover:bg-surface-hover/60">
                          <td className="px-5 py-3">
                            <Link to={`/students/${student!.id}`} className="flex items-center gap-3 group">
                              <Avatar name={student!.name} size={34} accent="brand" />
                              <div className="min-w-0">
                                <p className="truncate text-label-md text-fg group-hover:text-fg-brand">{student!.name}</p>
                                <p className="truncate text-caption text-fg-secondary">{student!.email}</p>
                              </div>
                            </Link>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2.5">
                              <ProgressBar value={prog.pct} size="sm" className="w-24" label={`${student!.name} progress`} />
                              <span className="text-caption tabular text-fg-secondary">{prog.pct}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-body-sm tabular">
                            {pendingSubs > 0 ? <Badge tone="warning">{pendingSubs} waiting</Badge> : <span className="text-fg-tertiary">0</span>}
                          </td>
                          <td className="px-3 py-3 text-body-sm tabular text-fg">
                            {avgScore !== null ? `${avgScore}%` : '—'}
                          </td>
                          <td className="px-3 py-3 text-caption tabular text-fg-secondary">
                            {relativeDays(lastActive)}
                          </td>
                          <td className="px-3 py-3">
                            <Badge tone={completed ? 'success' : stalled ? 'warning' : 'info'}>
                              {completed ? 'Completed' : stalled ? 'Needs follow-up' : 'On track'}
                            </Badge>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <Button
                              size="small"
                              variant="secondary"
                              icon={MessageSquare}
                              onClick={() => setFollowUpTarget({ userId: student!.id, label: student!.name })}
                            >
                              Follow up
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-between border-t border-line px-5 py-3 text-caption text-fg-secondary">
                    <span>
                      Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredCohort.length)} of {filteredCohort.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button size="small" variant="secondary" disabled={safePage <= 1} onClick={() => setLearnerPage((p) => Math.max(1, p - 1))}>
                        Previous
                      </Button>
                      <Button size="small" variant="secondary" disabled={safePage >= totalPages} onClick={() => setLearnerPage((p) => Math.min(totalPages, p + 1))}>
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      )}

      {tab === 'publishing' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="flex flex-col gap-4">
            <SectionHeader title="Pricing" subtitle="Individual course purchase · Nigerian Naira" />
            <TextInput label="Price (₦)" type="number" min={0} step={500} value={c.price} onChange={(e) => set('price', Number(e.target.value))} error={errors.price} helper={formatNGN(c.price || 0)} />
          </Card>
          <Card className="flex flex-col gap-4">
            <SectionHeader title="Status" subtitle="Only published courses appear in the catalogue" />
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Course status">
              {(['draft', 'published', 'archived'] as Course['status'][]).map((s) => (
                <button key={s} type="button" role="radio" aria-checked={c.status === s} onClick={() => set('status', s)}
                  className={cn('flex items-center gap-3 rounded-md border px-3 py-2.5 text-left transition', c.status === s ? 'border-line-focus bg-brand-subtle' : 'border-line hover:bg-surface')}>
                  <span className={cn('flex h-4 w-4 items-center justify-center rounded-full border-2', c.status === s ? 'border-[var(--color-text-brand)]' : 'border-line-strong')}>{c.status === s && <span className="h-2 w-2 rounded-full bg-fg-brand" />}</span>
                  <span className="flex-1"><span className="block text-label-lg">{STATUS_LABEL[s]}</span><span className="block text-caption text-fg-secondary">{s === 'draft' ? 'Hidden from students while you build it' : s === 'published' ? 'Visible in the catalogue and purchasable' : 'Hidden from the catalogue; enrolled students keep access'}</span></span>
                </button>
              ))}
            </div>
            <p className="text-caption text-fg-tertiary">Remember to click Save.</p>
          </Card>
        </div>
      )}
      </div>
      {details && c.modules[details.mi]?.activities[details.ai] && (
        <ActivityDialog activity={c.modules[details.mi].activities[details.ai]} course={c}
          index={c.modules.slice(0, details.mi).reduce((n, m) => n + m.activities.length, 0) + details.ai}
          defaultDeadlineDays={A.state.settings.deadlineDays} onClose={() => setDetails(null)}
          onSave={(patch) => setAct(details.mi, details.ai, patch)} />
      )}
      {recording && c.modules[recording.mi]?.activities[recording.ai] && (
        <RecordingDialog activity={c.modules[recording.mi].activities[recording.ai]} onClose={() => setRecording(null)}
          onSave={(video) => setAct(recording.mi, recording.ai, { video })} />
      )}
      <FollowUpModal
        open={Boolean(followUpTarget)}
        onClose={() => setFollowUpTarget(null)}
        courseTitle={c.title}
        recipientLabel={followUpTarget?.label || ''}
        onSend={({ subject, message, channel }) => {
          A.sendLearnerFollowUp({
            userId: followUpTarget?.userId,
            courseId: c.id,
            subject,
            message,
            channel,
          });
          toast(`Follow-up sent to ${followUpTarget?.label}`);
        }}
      />
    </AdminPage>
  );
}
