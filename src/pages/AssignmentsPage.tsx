import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, ClipboardCheck, Download, ExternalLink, FileText, Flag, MessageSquare, RotateCcw } from 'lucide-react';
import { Avatar, Badge, Button, Card, EmptyState, IconButton, ProgressBar, SearchField, SectionHeader, SegmentedControl, Select, TextArea, useToast } from '@/components/ui';
import { AdminPage, useAdmin, type QueueRow } from '@/layouts/AdminShell';
import { StatusBadge } from '@/components/StatusBadges';
import { findActivity, getTaskContent } from '@/data/content';
import { courseProgress } from '@/store/AdminStore';
import type { AssignmentStatus } from '@/lib/status';
import { cn, formatDateTime, relativeDays } from '@/lib/utils';

type Filter = 'pending' | 'revision' | 'approved' | 'all';
const fmtSize = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`);

/** PRD §8.6 — Admin assignment assessment: review queue. */
export default function AdminAssignments() {
  const A = useAdmin();
  const [params, setParams] = useSearchParams();
  const filter = (params.get('status') || 'pending') as Filter;
  const course = params.get('course') || 'all';
  const [q, setQ] = useState('');
  const set = (key: string, v: string) => { const n = new URLSearchParams(params); if (v === 'all' && key === 'course') n.delete(key); else n.set(key, v); setParams(n, { replace: true }); };

  const base = A.queue.filter((x) => x.status !== 'superseded' && (course === 'all' || x.courseId === course));
  const match = (x: QueueRow) => filter === 'all' || (filter === 'pending' ? x.status === 'submitted' || x.status === 'under_review' : filter === 'revision' ? x.status === 'revision_required' : x.status === 'approved');
  const term = q.trim().toLowerCase();
  const rows = base.filter(match).filter((x) => !term || [x.studentName, x.taskTitle, x.courseTitle].some((s) => s.toLowerCase().includes(term)));
  if (filter === 'pending') rows.sort((a, b) => +new Date(a.submittedAt) - +new Date(b.submittedAt)); // oldest first
  const count = (f: Filter) => base.filter((x) => f === 'all' || (f === 'pending' ? x.status === 'submitted' || x.status === 'under_review' : f === 'revision' ? x.status === 'revision_required' : x.status === 'approved')).length;

  return (
    <AdminPage title="Assignments" heading="Assignments" description="Review submissions, grade them and give feedback"
      actions={<Select aria-label="Filter by course" wrapperClassName="w-full sm:w-60" value={course} onChange={(e) => set('course', e.target.value)}
        options={[{ value: 'all', label: 'All courses' }, ...A.state.courses.map((c) => ({ value: c.id, label: c.title }))]} />}>
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-5">
          <SegmentedControl ariaLabel="Filter submissions" value={filter} onChange={(v) => set('status', v)}
            options={[{ value: 'pending', label: 'Pending review', count: count('pending') }, { value: 'revision', label: 'Revision requested', count: count('revision') }, { value: 'approved', label: 'Approved', count: count('approved') }, { value: 'all', label: 'All', count: count('all') }]} />
          <SearchField value={q} onChange={setQ} placeholder="Search student or task" className="md:w-64" shadow={false} />
        </div>
        {rows.length ? (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead>
                <tr className="border-y border-line bg-surface text-label-sm text-fg-secondary">
                  <th scope="col" className="px-5 py-2 font-medium">Student</th>
                  <th scope="col" className="px-3 py-2 font-medium">Task</th>
                  <th scope="col" className="px-3 py-2 font-medium">Attempt</th>
                  <th scope="col" className="px-3 py-2 font-medium">Submitted</th>
                  <th scope="col" className="px-3 py-2 font-medium">Status</th>
                  <th scope="col" className="px-5 py-2"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.id} className="border-b border-line last:border-0 hover:bg-surface">
                    <td className="px-5 py-3"><span className="flex items-center gap-2.5"><Avatar name={x.studentName} size={28} accent="neutral" /><span className="text-label-lg">{x.studentName}</span></span></td>
                    <td className="max-w-[280px] px-3 py-3"><p className="truncate text-label-lg">{x.taskTitle}</p><p className="truncate text-caption text-fg-secondary">{x.courseTitle}</p></td>
                    <td className="px-3 py-3 text-body-md tabular text-fg-secondary">#{x.attempt}</td>
                    <td className="px-3 py-3"><span className="flex items-center gap-2 text-body-md text-fg-secondary">{relativeDays(x.submittedAt)}{x.late && <Badge tone="warning">Late</Badge>}</span></td>
                    <td className="px-3 py-3"><StatusBadge status={x.status as AssignmentStatus} /></td>
                    <td className="px-5 py-3 text-right"><Button size="small" variant={x.status === 'submitted' || x.status === 'under_review' ? 'primary' : 'secondary'} to={`/assignments/${x.id}`}>{x.review ? 'View' : 'Review'}</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="border-t border-line p-5"><EmptyState icon={ClipboardCheck} title={filter === 'pending' ? 'Queue is clear' : 'No submissions in this view'} description={filter === 'pending' ? 'New submissions will appear here as students submit work.' : 'Try another filter.'} /></div>
        )}
      </Card>
    </AdminPage>
  );
}

/* ------------------------------------------------------------------ */
/** Review & grade one submission (PRD §5.2 step 6). */
export function AdminReview() {
  const { submissionId = '' } = useParams();
  const A = useAdmin();
  const toast = useToast();
  const navigate = useNavigate();
  const sub = A.queue.find((x) => x.id === submissionId);
  const ref = sub ? findActivity(sub.activityId) : undefined;
  const content = useMemo(() => (ref ? getTaskContent(ref) : null), [ref]);
  const [score, setScore] = useState<string>('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState<string>();

  useEffect(() => {
    // New submission in the same route → reset the grading form.
    setScore(''); setFeedback(''); setError(undefined);
    if (sub && !sub.review) A.markUnderReview(sub.id);
  }, [submissionId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!sub || !ref || !content) return <Navigate to="/assignments" replace />;
  const history = A.queue.filter((x) => x.userId === sub.userId && x.activityId === sub.activityId).sort((a, b) => b.attempt - a.attempt);
  const student = A.students.find((s) => s.id === sub.userId);
  const progress = courseProgress(A.state, sub.userId, ref.course);
  const reviewed = !!sub.review;
  const superseded = sub.status === 'superseded';
  const max = content.maxScore;

  const decide = (decision: 'approved' | 'revision') => {
    const n = Number(score);
    if (score === '' || Number.isNaN(n) || n < 0 || n > max) { setError(`Enter a score between 0 and ${max}.`); return; }
    if (decision === 'approved' && content.passScore !== null && n < content.passScore) { setError(`This task’s passing score is ${content.passScore}/${max}. Request corrections instead, or adjust the score.`); return; }
    if (decision === 'revision' && feedback.trim().length < 15) { setError('Explain what needs to change (at least 15 characters) so the student can fix it.'); return; }
    if (decision === 'approved' && !feedback.trim()) { setError('Add a short note of feedback for the student.'); return; }
    A.reviewSubmission(sub.id, { score: n, maxScore: max, feedback: feedback.trim(), decision }, A.user?.name || 'Admin');
    toast(decision === 'approved' ? `Approved — ${sub.studentName} has been notified` : `Corrections requested — ${sub.studentName} has been notified`);
    const next = A.pendingQueue.filter((x) => x.id !== sub.id).sort((a, b) => +new Date(a.submittedAt) - +new Date(b.submittedAt))[0];
    navigate(next ? `/assignments/${next.id}` : '/assignments', { replace: true });
  };

  return (
    <AdminPage title={sub.taskTitle} crumbs={[{ label: 'Assignments', to: '/assignments' }]}
      eyebrow={`${sub.courseTitle} · Module ${ref.moduleIndex + 1}`} heading={sub.taskTitle}
      description={<span className="mt-1 flex flex-wrap items-center gap-2">{sub.studentName} · attempt {sub.attempt} · submitted {formatDateTime(sub.submittedAt)} <StatusBadge status={(superseded ? 'submitted' : sub.status) as AssignmentStatus} />{sub.late && <Badge tone="warning">Late</Badge>}</span>}
      actions={<IconButton icon={ArrowLeft} label="Back to queue" variant="subtle" to="/assignments" />}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] [&>*]:min-w-0">
        <div className="flex flex-col gap-5">
          <Card>
            <SectionHeader title="Submitted work" subtitle={`Attempt ${sub.attempt}`} />
            {sub.text ? <p className="mt-3 whitespace-pre-line rounded-md bg-surface p-3 text-body-lg">{sub.text}</p> : <p className="mt-3 text-body-md text-fg-tertiary">No written response.</p>}
            {!!sub.files.length && (
              <ul className="mt-4 flex flex-col gap-2">
                {sub.files.map((f) => (
                  <li key={f.name} className="flex items-center gap-3 rounded-md border border-line px-3 py-2">
                    <FileText size={16} className="shrink-0 text-icon-secondary" />
                    <span className="min-w-0 flex-1 truncate text-body-md">{f.name}</span>
                    <span className="text-caption text-fg-secondary">{fmtSize(f.size)}</span>
                    <IconButton icon={Download} label={`Download ${f.name}`} size="small" variant="ghost" onClick={() => toast(`Downloading ${f.name} (demo)`, 'neutral')} />
                  </li>
                ))}
              </ul>
            )}
            {!!sub.links.length && (
              <div className="mt-3 flex flex-wrap gap-2">{sub.links.map((l) => <a key={l} href={l} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-subtle px-3 py-1 text-label-sm text-fg-link"><ExternalLink size={12} />{l.replace(/^https?:\/\//, '')}</a>)}</div>
            )}
          </Card>

          <Card>
            <SectionHeader title="Task brief" subtitle="What the student was asked to deliver" />
            <p className="mt-3 text-body-md text-fg-secondary">{content.description}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-md bg-surface p-3"><p className="flex items-center gap-1.5 text-label-md"><Flag size={14} />Deliverable</p><p className="mt-1 text-body-md text-fg-secondary">{content.deliverable}</p></div>
              <div className="rounded-md bg-surface p-3"><p className="flex items-center gap-1.5 text-label-md"><Check size={14} />Requirements</p><ul className="mt-1 text-body-md text-fg-secondary">{content.requirements.map((r) => <li key={r}>• {r}</li>)}</ul></div>
            </div>
          </Card>

          {history.length > 1 && (
            <Card>
              <SectionHeader title="Submission history" />
              <ul className="mt-3 flex flex-col gap-2">
                {history.map((h) => (
                  <li key={h.id}>
                    <Link to={`/assignments/${h.id}`} className={cn('flex items-center gap-3 rounded-md border px-3 py-2.5 hover:bg-surface', h.id === sub.id ? 'border-line-focus' : 'border-line')}>
                      <span className="text-label-md">Attempt {h.attempt}</span>
                      <span className="text-caption text-fg-secondary">{formatDateTime(h.submittedAt)}</span>
                      <span className="flex-1" />
                      {h.review ? <span className="text-label-md tabular">{h.review.score}/{h.review.maxScore}</span> : null}
                      <StatusBadge status={(h.status === 'superseded' ? 'submitted' : h.status) as AssignmentStatus} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <aside className="flex flex-col gap-5 lg:sticky lg:top-20 lg:self-start">
          <Card>
            {reviewed ? (
              <div className="flex flex-col gap-3">
                <SectionHeader title="Review" subtitle={`${sub.review!.reviewer} · ${formatDateTime(sub.review!.reviewedAt)}`} />
                <div className="flex items-baseline gap-1"><span className="text-kpi tabular">{sub.review!.score}</span><span className="text-fg-tertiary">/{sub.review!.maxScore}</span></div>
                <Badge tone={sub.review!.decision === 'approved' ? 'success' : 'danger'} dot className="self-start">{sub.review!.decision === 'approved' ? 'Approved' : 'Corrections requested'}</Badge>
                <p className="text-body-md text-fg-secondary">{sub.review!.feedback}</p>
              </div>
            ) : superseded ? (
              <p className="text-body-md text-fg-secondary">A newer attempt exists. Review the latest attempt instead.</p>
            ) : (
              <div className="flex flex-col gap-4">
                <SectionHeader title="Grade" subtitle={`Score out of ${max}${content.passScore !== null ? ` · pass mark ${content.passScore}` : ''}`} />
                {!!content.criteria.length && (
                  <ul className="flex flex-col divide-y divide-[var(--color-border-default)] rounded-md border border-line text-body-md" aria-label="Grading criteria">
                    {content.criteria.map((c) => <li key={c.label} className="flex justify-between gap-3 px-3 py-1.5"><span>{c.label}</span><span className="tabular text-fg-secondary">{c.points}</span></li>)}
                  </ul>
                )}
                <div className="flex items-center gap-2">
                  <input type="number" min={0} max={max} inputMode="numeric" aria-label={`Score out of ${max}`} value={score} onChange={(e) => { setScore(e.target.value); setError(undefined); }}
                    className="h-10 w-24 rounded-md border border-line bg-canvas px-3 text-[15px] tabular shadow-sm outline-none focus:border-line-focus focus:shadow-focus" placeholder="0" />
                  <span className="text-body-md text-fg-secondary">/ {max}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[max, Math.round(max * 0.85), Math.round(max * 0.7), Math.round(max * 0.5)].map((v) => (
                    <button key={v} type="button" onClick={() => { setScore(String(v)); setError(undefined); }} className={cn('h-7 rounded-md border px-2.5 text-label-sm tabular transition', score === String(v) ? 'border-line-focus bg-brand-subtle text-fg-brand' : 'border-line hover:bg-surface')}>{v}</button>
                  ))}
                </div>
                <TextArea label="Feedback" placeholder="What worked, and what (if anything) needs to change…" value={feedback} onChange={(e) => { setFeedback(e.target.value); setError(undefined); }} />
                {error && <p className="rounded-md bg-tint-danger px-3 py-2 text-body-md text-fg-danger" role="alert">{error}</p>}
                <div className="flex flex-col gap-2">
                  <Button icon={Check} onClick={() => decide('approved')}>Approve</Button>
                  <Button variant="secondary" icon={RotateCcw} onClick={() => decide('revision')}>Request corrections</Button>
                </div>
                <p className="text-caption text-fg-tertiary">The student is notified immediately. Approving updates their course progress.</p>
              </div>
            )}
          </Card>
          <Card>
            <div className="flex items-center gap-3">
              <Avatar name={sub.studentName} size={36} accent="neutral" />
              <div className="min-w-0 flex-1"><p className="truncate text-label-lg">{sub.studentName}</p><p className="truncate text-caption text-fg-secondary">{student?.email}</p></div>
            </div>
            <div className="mt-4">
              <div className="flex justify-between text-caption text-fg-secondary"><span>{ref.course.title}</span><span className="tabular">{Math.round(progress.pct)}%</span></div>
              <ProgressBar className="mt-1.5" value={progress.pct} size="sm" label="Course progress" />
              <p className="mt-1.5 text-caption text-fg-secondary">{progress.approvedTasks}/{progress.totalTasks} tasks approved</p>
            </div>
            <Button className="mt-4" fullWidth size="small" variant="secondary" icon={MessageSquare} to={`/students/${sub.userId}`}>View student</Button>
          </Card>
        </aside>
      </div>
    </AdminPage>
  );
}
