import { useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, CalendarClock, Check, CheckCircle2, Eye, EyeOff, FileText, Film, Link2, Plus, Sparkles, Trash2, UploadCloud, Wrench } from 'lucide-react';
import { Badge, Button, Checkbox, Dialog, FileDrop, IconButton, SegmentedControl, Select, Switch, TextArea, TextInput, useToast } from '@/components/ui';
import { FORMAT_LABEL, getQuiz, getQuizPassCount, getTaskContent, LESSON_DESCRIPTION, type ActivityRef } from '@/data/content';
import { getDefaultToolsForCategory, type Activity, type ActivityKind, type Course, type ExtraLesson, type GradingCriterion, type LearningResource, type LessonVideo, type QuizQuestion, type SubmissionFormat, type TaskBrief } from '@/data/courses';
import { cn, uid } from '@/lib/utils';

/**
 * Activity details editor (PRD §6.5, §7.2) — everything the Admin authors inside a learning activity:
 * task brief, tools & outcome, submission formats, grading, resources, deadline, and assessment questions.
 */
type Tab = 'brief' | 'outcome' | 'lessons' | 'grading' | 'questions' | 'resources' | 'deadline';
const VIDEO_EXT = ['.mp4', '.mov', '.webm', '.m4v'];
const FORMATS: SubmissionFormat[] = ['text', 'pdf', 'image', 'zip', 'link'];
const RESOURCE_EXT = ['.pdf', '.docx', '.pptx', '.xlsx', '.zip', '.png', '.jpg', '.jpeg', '.fig'];
const fmtBytes = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

/** Editable list of short text lines (instructions, requirements). */
function LineList({ label, items, onChange, placeholder, numbered, error }: { label: string; items: string[]; onChange: (v: string[]) => void; placeholder: string; numbered?: boolean; error?: string }) {
  const set = (i: number, v: string) => onChange(items.map((x, j) => (j === i ? v : x)));
  const move = (i: number, d: -1 | 1) => { const n = [...items]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-label-md">{label}</legend>
      {items.map((it, i) => (
        <div key={i} className="flex items-center gap-1.5">
          {numbered && <span className="w-5 shrink-0 text-center text-label-sm tabular text-fg-tertiary">{i + 1}</span>}
          <input aria-label={`${label} ${i + 1}`} value={it} placeholder={placeholder} onChange={(e) => set(i, e.target.value)}
            className="h-9 min-w-0 flex-1 rounded-md border border-line bg-canvas px-3 text-[14px] outline-none focus:border-line-focus" />
          <IconButton icon={ArrowUp} label="Move up" size="small" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} />
          <IconButton icon={ArrowDown} label="Move down" size="small" variant="ghost" disabled={i === items.length - 1} onClick={() => move(i, 1)} />
          <IconButton icon={Trash2} label={`Remove ${label.toLowerCase()} ${i + 1}`} size="small" variant="ghost" onClick={() => onChange(items.filter((_, j) => j !== i))} />
        </div>
      ))}
      {error && <p className="text-caption text-fg-danger" role="alert">{error}</p>}
      <Button size="small" variant="ghost" icon={Plus} className="self-start" onClick={() => onChange([...items, ''])}>Add line</Button>
    </fieldset>
  );
}

/** Compact recording picker for an additional lesson: simulated upload or a video-host link. */
function RecordingPicker({ video, onChange, label }: { video?: LessonVideo; onChange: (v?: LessonVideo) => void; label: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [linking, setLinking] = useState(false);
  const [url, setUrl] = useState('');
  const [err, setErr] = useState<string>();
  const pick = (f?: File) => {
    if (!f) return;
    if (!VIDEO_EXT.some((e) => f.name.toLowerCase().endsWith(e))) { setErr(`“${f.name}” isn’t a supported video. Use MP4, MOV, WEBM or M4V.`); return; }
    setErr(undefined); onChange({ source: 'upload', fileName: f.name, sizeBytes: f.size, uploadedAt: new Date().toISOString() });
  };
  const addLink = () => {
    try { const u = new URL(url.trim()); if (u.protocol !== 'https:') throw new Error(); } catch { setErr('Enter a full https:// link to the video.'); return; }
    setErr(undefined); setLinking(false); setUrl(''); onChange({ source: 'link', url: url.trim(), addedAt: new Date().toISOString() });
  };
  return (
    <div className="flex flex-col gap-2">
      {video ? (
        <div className="flex items-center gap-2 rounded-md border border-line px-2.5 py-1.5">
          <CheckCircle2 size={15} className="shrink-0 text-fg-success" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-body-md">{video.source === 'upload' ? video.fileName : video.url}</span>
          <Button size="small" variant="ghost" onClick={() => onChange(undefined)} aria-label={`Remove recording for ${label}`}>Remove</Button>
        </div>
      ) : linking ? (
        <div className="flex gap-2">
          <TextInput aria-label={`Video link for ${label}`} leadingIcon={Link2} placeholder="https://vimeo.com/…" value={url} onChange={(e) => setUrl(e.target.value)} wrapperClassName="min-w-0 flex-1" />
          <Button variant="secondary" className="h-10" onClick={addLink}>Add</Button>
          <Button variant="ghost" className="h-10" onClick={() => { setLinking(false); setErr(undefined); }}>Cancel</Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-caption text-fg-warning"><Film size={13} aria-hidden />No recording yet</span>
          <Button size="small" variant="secondary" icon={UploadCloud} onClick={() => input.current?.click()} aria-label={`Upload video for ${label}`}>Upload video</Button>
          <Button size="small" variant="ghost" icon={Link2} onClick={() => setLinking(true)} aria-label={`Add video link for ${label}`}>Video link</Button>
          <input ref={input} type="file" hidden accept={VIDEO_EXT.join(',')} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      )}
      {err && <p className="text-caption text-fg-danger" role="alert">{err}</p>}
    </div>
  );
}

function Field({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-col gap-4', className)}>{children}</div>;
}

export function ActivityDialog({ activity, course, index, defaultDeadlineDays, onClose, onSave }: {
  activity: Activity; course: Course; index: number; defaultDeadlineDays: number; onClose: () => void; onSave: (patch: Partial<Activity>) => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState(activity.title);
  const [kind, setKind] = useState<ActivityKind>(activity.kind);
  const [lessonTitle, setLessonTitle] = useState(activity.lessonTitle);
  const [lessonMins, setLessonMins] = useState(activity.lessonMins);
  const [live, setLive] = useState(!!activity.live);
  const isTask = kind === 'task';
  const isQuiz = kind === 'assessment';
  const content = getTaskContent({ activity, course } as ActivityRef);

  const [brief, setBrief] = useState<TaskBrief>({ description: content.description, objective: content.objective, instructions: content.instructions, deliverable: content.deliverable, requirements: content.requirements });
  const [formats, setFormats] = useState<SubmissionFormat[]>(content.formats);
  const [maxScore, setMaxScore] = useState(content.maxScore);
  const [passOn, setPassOn] = useState(content.passScore !== null);
  const [passScore, setPassScore] = useState(content.passScore ?? Math.round(content.maxScore * 0.6));
  const [criteria, setCriteria] = useState<GradingCriterion[]>(content.criteria);
  const [resources, setResources] = useState<LearningResource[]>(activity.resources ?? []);
  const [resLink, setResLink] = useState({ name: '', url: '' });
  const [resErr, setResErr] = useState<string>();
  const [deadlineMode, setDeadlineMode] = useState<'default' | 'days' | 'none'>(activity.deadlineDays === null ? 'none' : typeof activity.deadlineDays === 'number' ? 'days' : 'default');
  const [deadlineDays, setDeadlineDays] = useState(typeof activity.deadlineDays === 'number' ? activity.deadlineDays : (index + 1) * defaultDeadlineDays);
  const [quiz, setQuiz] = useState<QuizQuestion[]>(() => JSON.parse(JSON.stringify(getQuiz(activity))));
  const [quizPass, setQuizPass] = useState(getQuizPassCount(activity));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [published, setPublished] = useState(activity.published !== false);
  const [lessonDescription, setLessonDescription] = useState(activity.lessonDescription ?? '');
  const [extras, setExtras] = useState<ExtraLesson[]>(() => JSON.parse(JSON.stringify(activity.extraLessons ?? [])));
  const [portfolioArtifact, setPortfolioArtifact] = useState(activity.portfolioArtifact ?? '');
  const [outcomeClaim, setOutcomeClaim] = useState(activity.outcomeClaim ?? '');
  const [starterUrl, setStarterUrl] = useState(activity.starterUrl ?? '');
  const [toolIds, setToolIds] = useState<string[]>(activity.toolIds ?? []);
  const courseTools = course.tools?.length ? course.tools : getDefaultToolsForCategory(course.category);
  const setExtra = (i: number, patch: Partial<ExtraLesson>) => setExtras((x) => x.map((y, j) => (j === i ? { ...y, ...patch } : y)));
  const moveExtra = (i: number, d: -1 | 1) => setExtras((x) => { const n = [...x]; const j = i + d; if (j < 0 || j >= n.length) return x; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const tabs: { value: Tab; label: string }[] = isTask
    ? [{ value: 'brief', label: 'Brief' }, { value: 'outcome', label: 'Tools & outcome' }, { value: 'lessons', label: 'Lessons' }, { value: 'grading', label: 'Submission & grading' }, { value: 'resources', label: 'Resources' }, { value: 'deadline', label: 'Deadline' }]
    : isQuiz ? [{ value: 'questions', label: 'Questions' }, { value: 'lessons', label: 'Lessons' }, { value: 'resources', label: 'Resources' }, { value: 'deadline', label: 'Deadline' }]
      : [{ value: 'lessons', label: 'Lessons' }, { value: 'resources', label: 'Resources' }];
  const [tab, setTab] = useState<Tab>(tabs[0].value);
  const criteriaTotal = criteria.reduce((n, c) => n + (Number(c.points) || 0), 0);

  const addFiles = (files: File[]) => {
    const bad = files.find((f) => !RESOURCE_EXT.some((e) => f.name.toLowerCase().endsWith(e)));
    if (bad) { setResErr(`“${bad.name}” isn’t a supported resource type.`); return; }
    setResErr(undefined);
    setResources((r) => [...r, ...files.map((f) => ({ id: uid('r'), name: f.name, sizeBytes: f.size }))]);
    toast(`${files.length} resource${files.length > 1 ? 's' : ''} uploaded (demo)`, 'neutral');
  };
  const addLink = () => {
    try { const u = new URL(resLink.url.trim()); if (u.protocol !== 'https:') throw new Error(); } catch { setResErr('Enter a full https:// link.'); return; }
    if (!resLink.name.trim()) { setResErr('Give the link a name students will recognise.'); return; }
    setResources((r) => [...r, { id: uid('r'), name: resLink.name.trim(), url: resLink.url.trim() }]); setResLink({ name: '', url: '' }); setResErr(undefined);
  };

  const save = () => {
    const e: Record<string, string> = {};
    if (isTask) {
      if (!brief.description.trim()) e.description = 'Describe the task.';
      if (!brief.objective.trim()) e.objective = 'Add the learning objective.';
      if (!brief.instructions.some((x) => x.trim())) e.instructions = 'Add at least one instruction.';
      if (!brief.deliverable.trim()) e.deliverable = 'Say what students must hand in.';
      if (!formats.length) e.formats = 'Allow at least one submission format.';
      if (!(maxScore >= 1 && maxScore <= 1000)) e.maxScore = 'Max score must be between 1 and 1000.';
      if (passOn && !(passScore >= 0 && passScore <= maxScore)) e.passScore = `Passing score must be between 0 and ${maxScore}.`;
      const named = criteria.filter((c) => c.label.trim());
      if (named.length && criteriaTotal !== maxScore) e.criteria = `Criteria add up to ${criteriaTotal} — they must total the max score (${maxScore}).`;
      if (criteria.some((c) => !c.label.trim())) e.criteria = 'Every criterion needs a name (or remove the empty row).';
    }
    if (isQuiz) {
      if (!quiz.length) e.quiz = 'Add at least one question.';
      quiz.forEach((q, i) => {
        if (!q.q.trim()) e.quiz = `Question ${i + 1} needs text.`;
        else if (q.options.filter((o) => o.trim()).length < 2) e.quiz = `Question ${i + 1} needs at least two answer options.`;
        else if (!q.options[q.answer]?.trim()) e.quiz = `Mark the correct answer for question ${i + 1}.`;
      });
      if (!(quizPass >= 1 && quizPass <= quiz.length)) e.quizPass = `Pass mark must be between 1 and ${quiz.length}.`;
    }
    if (deadlineMode === 'days' && !(deadlineDays >= 1 && deadlineDays <= 365)) e.deadline = 'Enter between 1 and 365 days.';
    extras.forEach((x, i) => {
      if (!x.title.trim()) e.lessons = `Additional lesson ${i + 2} needs a title.`;
      else if (!(x.mins >= 1 && x.mins <= 600)) e.lessons = `Lesson ${i + 2}: length must be 1–600 minutes.`;
    });
    setErrors(e);
    const firstTab: Tab | undefined = e.description || e.objective || e.instructions || e.deliverable ? 'brief' : e.lessons ? 'lessons' : e.formats || e.maxScore || e.passScore || e.criteria ? 'grading' : e.quiz || e.quizPass ? 'questions' : e.deadline ? 'deadline' : undefined;
    if (firstTab) { setTab(firstTab); return; }

    const patch: Partial<Activity> = {
      title: title.trim() || activity.title,
      kind,
      lessonTitle: lessonTitle.trim() || activity.lessonTitle,
      lessonMins: Math.max(1, Number(lessonMins) || 1),
      live,
      resources,
      published: published ? undefined : false,
      lessonDescription: lessonDescription.trim() || undefined,
      extraLessons: extras.map((x) => ({ ...x, title: x.title.trim(), description: x.description?.trim() || undefined })),
    };
    if (isTask || isQuiz) patch.deadlineDays = deadlineMode === 'none' ? null : deadlineMode === 'days' ? deadlineDays : undefined;
    if (isTask) {
      patch.brief = { description: brief.description.trim(), objective: brief.objective.trim(), instructions: brief.instructions.map((x) => x.trim()).filter(Boolean), deliverable: brief.deliverable.trim(), requirements: brief.requirements.map((x) => x.trim()).filter(Boolean) };
      patch.formats = formats; patch.maxScore = maxScore; patch.passScore = passOn ? passScore : null;
      patch.criteria = criteria.map((c) => ({ label: c.label.trim(), points: Number(c.points) || 0 }));
      patch.portfolioArtifact = portfolioArtifact.trim() || undefined;
      patch.outcomeClaim = outcomeClaim.trim() || undefined;
      patch.starterUrl = starterUrl.trim() || undefined;
      patch.toolIds = toolIds.length ? toolIds : undefined;
    }
    if (isQuiz) { patch.quiz = quiz.map((q) => ({ q: q.q.trim(), options: q.options.map((o) => o.trim()), answer: q.answer })); patch.quizPass = quizPass; }
    onSave(patch);
    toast('Activity details updated — remember to save the course', 'neutral');
    onClose();
  };

  return (
    <Dialog open onClose={onClose} title="Activity details" size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={Check} onClick={save}>Apply</Button></>}>
      <div className="flex min-h-[min(440px,60vh)] flex-col gap-4">
        <div className="grid gap-3 rounded-xl border border-line bg-surface/70 p-3.5 sm:grid-cols-2">
          <TextInput
            label="Activity title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Build interactive wireframes"
          />
          <Select
            label="Activity type"
            value={kind}
            onChange={(e) => setKind(e.target.value as ActivityKind)}
            options={[
              { value: 'task', label: 'Hands-on task' },
              { value: 'lesson', label: 'Video lesson' },
              { value: 'assessment', label: 'Quick assessment' },
            ]}
          />
          <TextInput
            label="Video lesson title"
            value={lessonTitle}
            onChange={(e) => setLessonTitle(e.target.value)}
            placeholder="e.g. Wireframing fundamentals"
          />
          <div className="flex items-end gap-3">
            <TextInput
              label="Duration (mins)"
              type="number"
              min={1}
              value={lessonMins}
              onChange={(e) => setLessonMins(Number(e.target.value))}
              wrapperClassName="w-28"
            />
            <div className="pb-2">
              <Checkbox label="Live walkthrough" checked={live} onChange={setLive} />
            </div>
          </div>
        </div>
        <SegmentedControl ariaLabel="Activity details section" value={tab} onChange={setTab} options={tabs} />

        {tab === 'brief' && (
          <Field>
            <p className="text-caption text-fg-secondary">Students read this <span className="text-fg">before</span> they watch the lesson (task-first).</p>
            <TextArea label="Task description" value={brief.description} onChange={(e) => setBrief({ ...brief, description: e.target.value })} error={errors.description} className="min-h-[80px]" />
            <TextInput label="Learning objective" value={brief.objective} onChange={(e) => setBrief({ ...brief, objective: e.target.value })} error={errors.objective} />
            <LineList label="Instructions" numbered items={brief.instructions} onChange={(v) => setBrief({ ...brief, instructions: v })} placeholder="What should the student do?" error={errors.instructions} />
            <TextArea label="Expected deliverable" value={brief.deliverable} onChange={(e) => setBrief({ ...brief, deliverable: e.target.value })} error={errors.deliverable} className="min-h-[64px]" />
            <LineList label="Submission requirements" items={brief.requirements} onChange={(v) => setBrief({ ...brief, requirements: v })} placeholder="e.g. Figma link set to view-only" />
          </Field>
        )}

        {tab === 'outcome' && (
          <Field>
            <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-subtle text-fg-brand">
                <Sparkles size={17} aria-hidden />
              </span>
              <p className="text-body-sm text-fg-secondary">
                Define what the student ships and can boldly claim they can build right after finishing this task — plus the integrated workspace tools they launch in the LMS.
              </p>
            </div>
            <TextInput
              label="Portfolio artifact shipped"
              value={portfolioArtifact}
              onChange={(e) => setPortfolioArtifact(e.target.value)}
              placeholder="e.g. Interactive Checkout Wireframe Prototype"
              helper="Shown on the student's mid-course capability card."
            />
            <TextInput
              label="Student capability statement (“I can…”)"
              value={outcomeClaim}
              onChange={(e) => setOutcomeClaim(e.target.value)}
              placeholder="e.g. I can design and test a responsive mobile checkout flow in Figma."
            />
            <TextInput
              label="Starter template / sandbox URL"
              leadingIcon={Link2}
              value={starterUrl}
              onChange={(e) => setStarterUrl(e.target.value)}
              placeholder="https://github.com/merp-academy/starter-repo or Figma template link"
            />
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 flex items-center gap-1.5 text-label-md">
                <Wrench size={14} className="text-fg-brand" aria-hidden /> Integrated course tools used
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {courseTools.map((tool) => {
                  const active = toolIds.includes(tool.id);
                  return (
                    <Checkbox
                      key={tool.id}
                      label={tool.name}
                      description={tool.purpose}
                      checked={active}
                      onChange={(checked) =>
                        setToolIds((prev) => (checked ? [...prev, tool.id] : prev.filter((id) => id !== tool.id)))
                      }
                    />
                  );
                })}
              </div>
            </fieldset>
          </Field>
        )}

        {tab === 'lessons' && (
          <Field>
            <div className="flex items-start justify-between gap-4 rounded-md border border-line px-3 py-2.5">
              <div className="flex items-start gap-2.5">
                {published ? <Eye size={16} className="mt-0.5 shrink-0 text-icon-secondary" aria-hidden /> : <EyeOff size={16} className="mt-0.5 shrink-0 text-icon-secondary" aria-hidden />}
                <div><p className="text-label-lg">Published</p><p className="text-caption text-fg-secondary">{published ? 'Students can see this activity and its lessons.' : 'Hidden from students. Their progress and submissions are kept.'}</p></div>
              </div>
              <Switch label="Published" checked={published} onChange={setPublished} />
            </div>

            <section className="flex flex-col gap-3 rounded-md border border-line p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-label-lg"><span className="text-fg-tertiary tabular">1 · </span>{activity.lessonTitle || 'Main lesson'}</p>
                <span className="text-caption text-fg-secondary">{activity.lessonMins} min · {activity.video ? 'recording attached' : 'no recording'}</span>
              </div>
              <TextArea label="Lesson description" placeholder={LESSON_DESCRIPTION(activity)} value={lessonDescription} onChange={(e) => setLessonDescription(e.target.value)} className="min-h-[72px]"
                helper="Shown under the video. Leave empty to use the default text. Title, length and recording are set on the curriculum row." />
            </section>

            {extras.map((x, i) => (
              <section key={x.id} className="flex flex-col gap-3 rounded-md border border-line p-3" aria-label={`Additional lesson ${i + 2}`}>
                <div className="flex items-center gap-1.5">
                  <span className="w-6 shrink-0 text-label-md tabular text-fg-tertiary">{i + 2}</span>
                  <input aria-label={`Lesson ${i + 2} title`} placeholder="Lesson title" value={x.title} onChange={(e) => setExtra(i, { title: e.target.value })}
                    className="h-9 min-w-0 flex-1 rounded-md border border-line bg-canvas px-3 text-[14px] outline-none focus:border-line-focus" />
                  <input aria-label={`Lesson ${i + 2} minutes`} type="number" min={1} value={x.mins} onChange={(e) => setExtra(i, { mins: Number(e.target.value) })}
                    className="h-9 w-16 rounded-md border border-line bg-canvas px-2 text-[14px] tabular outline-none focus:border-line-focus" />
                  <span className="text-caption text-fg-secondary">min</span>
                  <IconButton icon={ArrowUp} label={`Move lesson ${i + 2} up`} size="small" variant="ghost" disabled={i === 0} onClick={() => moveExtra(i, -1)} />
                  <IconButton icon={ArrowDown} label={`Move lesson ${i + 2} down`} size="small" variant="ghost" disabled={i === extras.length - 1} onClick={() => moveExtra(i, 1)} />
                  <IconButton icon={Trash2} label={`Remove lesson ${i + 2}`} size="small" variant="ghost" onClick={() => setExtras((y) => y.filter((_, j) => j !== i))} />
                </div>
                <RecordingPicker video={x.video} label={x.title || `lesson ${i + 2}`} onChange={(video) => setExtra(i, { video })} />
                <TextArea aria-label={`Lesson ${i + 2} description`} placeholder="What this lesson covers (optional)" value={x.description ?? ''} onChange={(e) => setExtra(i, { description: e.target.value })} className="min-h-[56px]" />
                <Checkbox label="Hide this lesson from students" checked={x.published === false} onChange={(v) => setExtra(i, { published: v ? false : undefined })} />
              </section>
            ))}
            {errors.lessons && <p className="text-caption text-fg-danger" role="alert">{errors.lessons}</p>}
            <Button size="small" variant="secondary" icon={Plus} className="self-start"
              onClick={() => setExtras((y) => [...y, { id: uid('xl'), title: '', mins: 15 }])}>Add another recorded lesson</Button>
            <p className="text-caption text-fg-tertiary">Students watch the lessons in this order. For lesson activities, every visible lesson must be watched to complete it.</p>
          </Field>
        )}

        {tab === 'grading' && (
          <Field>
            <fieldset>
              <legend className="mb-2 text-label-md">Accepted submission formats</legend>
              <div className="grid gap-2 sm:grid-cols-2">{FORMATS.map((f) => <Checkbox key={f} label={FORMAT_LABEL[f]} checked={formats.includes(f)} onChange={(v) => setFormats((x) => (v ? [...x, f] : x.filter((y) => y !== f)))} />)}</div>
              {errors.formats && <p className="mt-1.5 text-caption text-fg-danger" role="alert">{errors.formats}</p>}
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput label="Max score" type="number" min={1} value={maxScore} onChange={(e) => setMaxScore(Number(e.target.value))} error={errors.maxScore} />
              <div className="flex flex-col gap-1.5">
                <Checkbox label="Require a passing score" description="Approval below this score is blocked" checked={passOn} onChange={setPassOn} />
                {passOn && <TextInput aria-label="Passing score" type="number" min={0} max={maxScore} value={passScore} onChange={(e) => setPassScore(Number(e.target.value))} error={errors.passScore} helper={`out of ${maxScore}`} />}
              </div>
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-label-md">Grading criteria <span className="font-normal text-fg-tertiary">(optional rubric)</span></legend>
              {criteria.map((c, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <input aria-label={`Criterion ${i + 1}`} placeholder="e.g. Clear visual hierarchy" value={c.label} onChange={(e) => setCriteria((x) => x.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))}
                    className="h-9 min-w-0 flex-1 rounded-md border border-line bg-canvas px-3 text-[14px] outline-none focus:border-line-focus" />
                  <input aria-label={`Points for criterion ${i + 1}`} type="number" min={0} value={c.points} onChange={(e) => setCriteria((x) => x.map((y, j) => (j === i ? { ...y, points: Number(e.target.value) } : y)))}
                    className="h-9 w-20 rounded-md border border-line bg-canvas px-2 text-[14px] tabular outline-none focus:border-line-focus" />
                  <span className="text-caption text-fg-secondary">pts</span>
                  <IconButton icon={Trash2} label={`Remove criterion ${i + 1}`} size="small" variant="ghost" onClick={() => setCriteria((x) => x.filter((_, j) => j !== i))} />
                </div>
              ))}
              <div className="flex items-center justify-between gap-3">
                <Button size="small" variant="ghost" icon={Plus} onClick={() => setCriteria((x) => [...x, { label: '', points: 0 }])}>Add criterion</Button>
                {!!criteria.length && <span className={cn('text-caption tabular', criteriaTotal === maxScore ? 'text-fg-success' : 'text-fg-warning')}>Total {criteriaTotal} / {maxScore}</span>}
              </div>
              {errors.criteria && <p className="text-caption text-fg-danger" role="alert">{errors.criteria}</p>}
            </fieldset>
          </Field>
        )}

        {tab === 'questions' && (
          <Field>
            <p className="text-caption text-fg-secondary">Auto-graded. Mark the correct answer for each question.</p>
            {quiz.map((q, qi) => (
              <fieldset key={qi} className="flex flex-col gap-2 rounded-md border border-line p-3">
                <div className="flex items-center gap-1.5">
                  <legend className="sr-only">Question {qi + 1}</legend>
                  <span className="w-5 shrink-0 text-label-sm tabular text-fg-tertiary">{qi + 1}</span>
                  <input aria-label={`Question ${qi + 1}`} placeholder="Question" value={q.q} onChange={(e) => setQuiz((x) => x.map((y, j) => (j === qi ? { ...y, q: e.target.value } : y)))}
                    className="h-9 min-w-0 flex-1 rounded-md border border-line bg-canvas px-3 text-[14px] outline-none focus:border-line-focus" />
                  <IconButton icon={Trash2} label={`Remove question ${qi + 1}`} size="small" variant="ghost" onClick={() => setQuiz((x) => x.filter((_, j) => j !== qi))} />
                </div>
                {q.options.map((o, oi) => (
                  <div key={oi} className="flex items-center gap-2 pl-6">
                    <input type="radio" name={`correct-${qi}`} aria-label={`Mark option ${oi + 1} as correct`} checked={q.answer === oi} onChange={() => setQuiz((x) => x.map((y, j) => (j === qi ? { ...y, answer: oi } : y)))} className="accent-[var(--color-action-primary)]" />
                    <input aria-label={`Question ${qi + 1} option ${oi + 1}`} placeholder={`Option ${oi + 1}`} value={o}
                      onChange={(e) => setQuiz((x) => x.map((y, j) => (j === qi ? { ...y, options: y.options.map((z, k) => (k === oi ? e.target.value : z)) } : y)))}
                      className={cn('h-8 min-w-0 flex-1 rounded-md border bg-canvas px-2.5 text-[14px] outline-none focus:border-line-focus', q.answer === oi ? 'border-[var(--color-text-success)]' : 'border-line')} />
                    <IconButton icon={Trash2} label={`Remove option ${oi + 1}`} size="small" variant="ghost" disabled={q.options.length <= 2}
                      onClick={() => setQuiz((x) => x.map((y, j) => (j === qi ? { ...y, options: y.options.filter((_, k) => k !== oi), answer: y.answer === oi ? 0 : y.answer > oi ? y.answer - 1 : y.answer } : y)))} />
                  </div>
                ))}
                <Button size="small" variant="ghost" icon={Plus} className="ml-6 self-start" onClick={() => setQuiz((x) => x.map((y, j) => (j === qi ? { ...y, options: [...y.options, ''] } : y)))}>Add option</Button>
              </fieldset>
            ))}
            {errors.quiz && <p className="text-caption text-fg-danger" role="alert">{errors.quiz}</p>}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <Button size="small" variant="secondary" icon={Plus} onClick={() => setQuiz((x) => [...x, { q: '', options: ['', ''], answer: 0 }])}>Add question</Button>
              <TextInput label="Correct answers to pass" type="number" min={1} max={quiz.length} value={quizPass} onChange={(e) => setQuizPass(Number(e.target.value))} error={errors.quizPass} helper={`out of ${quiz.length}`} wrapperClassName="w-44" />
            </div>
          </Field>
        )}

        {tab === 'resources' && (
          <Field>
            <p className="text-caption text-fg-secondary">Files and links students can download from the lesson page — briefs, slides, starter files.</p>
            {resources.length ? (
              <ul className="flex flex-col gap-2">
                {resources.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 rounded-md border border-line px-3 py-2">
                    {r.url ? <Link2 size={16} className="shrink-0 text-icon-secondary" /> : <FileText size={16} className="shrink-0 text-icon-secondary" />}
                    <span className="min-w-0 flex-1"><span className="block truncate text-body-md">{r.name}</span><span className="block truncate text-caption text-fg-secondary">{r.url || (r.sizeBytes ? fmtBytes(r.sizeBytes) : '')}</span></span>
                    <IconButton icon={Trash2} label={`Remove ${r.name}`} size="small" variant="ghost" onClick={() => setResources((x) => x.filter((y) => y.id !== r.id))} />
                  </li>
                ))}
              </ul>
            ) : <p className="rounded-md bg-surface px-3 py-2.5 text-body-md text-fg-secondary">{activity.resources ? 'No resources.' : 'No resources yet — students currently see demo files.'}</p>}
            <FileDrop accept={RESOURCE_EXT} onFiles={addFiles} hint="PDF, Word, PowerPoint, Excel, ZIP, images or Figma files" />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <TextInput aria-label="Link name" placeholder="Link name (e.g. Client brief)" value={resLink.name} onChange={(e) => setResLink({ ...resLink, name: e.target.value })} wrapperClassName="sm:w-48" />
              <TextInput aria-label="Link URL" leadingIcon={Link2} placeholder="https://…" value={resLink.url} onChange={(e) => setResLink({ ...resLink, url: e.target.value })} wrapperClassName="min-w-0 flex-1" />
              <Button variant="secondary" className="h-10" icon={Plus} onClick={addLink}>Add link</Button>
            </div>
            {resErr && <p className="text-caption text-fg-danger" role="alert">{resErr}</p>}
          </Field>
        )}

        {tab === 'deadline' && (
          <Field>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Deadline">
              {([
                ['default', 'Course default', `Due ${(index + 1) * defaultDeadlineDays} days after enrolment (every ${defaultDeadlineDays} days, set in Settings)`],
                ['days', 'Custom', 'Due a set number of days after the student enrols'],
                ['none', 'No deadline', 'Students can submit any time'],
              ] as const).map(([v, t, d]) => (
                <button key={v} type="button" role="radio" aria-checked={deadlineMode === v} onClick={() => setDeadlineMode(v)}
                  className={cn('flex items-center gap-3 rounded-md border px-3 py-2.5 text-left transition', deadlineMode === v ? 'border-line-focus bg-brand-subtle' : 'border-line hover:bg-surface')}>
                  <span className={cn('flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2', deadlineMode === v ? 'border-[var(--color-text-brand)]' : 'border-line-strong')}>{deadlineMode === v && <span className="h-2 w-2 rounded-full bg-fg-brand" />}</span>
                  <span><span className="block text-label-lg">{t}</span><span className="block text-caption text-fg-secondary">{d}</span></span>
                </button>
              ))}
            </div>
            {deadlineMode === 'days' && <TextInput label="Days after enrolment" type="number" min={1} max={365} leadingIcon={CalendarClock} value={deadlineDays} onChange={(e) => setDeadlineDays(Number(e.target.value))} error={errors.deadline} wrapperClassName="sm:w-56" />}
          </Field>
        )}
      </div>
    </Dialog>
  );
}
