import { useState } from 'react';
import { CalendarPlus, Check, ExternalLink, Link2, Pencil, PlayCircle, Plus, Trash2, UploadCloud, Video, XCircle } from 'lucide-react';
import { Badge, Button, Card, Checkbox, Dialog, EmptyState, FilterToolbar, Menu, NumberInput, SegmentedControl, Select, TextArea, TextInput, useToast } from '@/components/ui';
import { AdminPage, useAdmin } from '@/layouts/AdminShell';
import { flatActivities } from '@/data/content';
import { getCourseById } from '@/data/courses';
import type { LiveClass } from '@/store/AdminStore';
import { cn, DAY_MS, formatDateTime, uid } from '@/lib/utils';

const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

function LiveClassDialog({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: LiveClass }) {
  const A = useAdmin();
  const toast = useToast();
  const courses = A.state.courses.filter((c) => c.status !== 'archived');
  const blank: LiveClass = {
    id: uid('lc'),
    courseId: courses[0]?.id || '',
    title: '',
    description: '',
    startsAt: (() => {
      const d = new Date(Date.now() + 2 * DAY_MS);
      d.setHours(16, 0, 0, 0);
      return d.toISOString();
    })(),
    mins: 60,
    link: '',
    host: '',
    status: 'scheduled',
  };
  const [f, setF] = useState<LiveClass>(initial || blank);
  const [notify, setNotify] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const course = getCourseById(f.courseId);
  const acts = course ? flatActivities(course).filter((r) => r.activity.kind !== 'lesson') : [];
  const set = <K extends keyof LiveClass>(k: K, v: LiveClass[K]) => setF((x) => ({ ...x, [k]: v }));

  const save = () => {
    const e: Record<string, string> = {};
    if (!f.title.trim()) e.title = 'Add a title.';
    if (!/^https:\/\/(meet\.google\.com|([a-z0-9-]+\.)?zoom\.us)\//i.test(f.link.trim())) {
      e.link = 'Use a Google Meet or Zoom link (https://…).';
    }
    if (+new Date(f.startsAt) < Date.now() && !initial) e.startsAt = 'Pick a time in the future.';
    if (!(f.mins >= 15)) e.mins = 'At least 15 minutes.';
    setErrors(e);
    if (Object.keys(e).length) return;
    A.saveLiveClass({ ...f, host: f.host || course?.instructor || 'MERP Academy' }, notify);
    toast(initial ? 'Live class updated' : `Scheduled${notify ? ' — enrolled students notified' : ''}`);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? 'Edit live class' : 'Schedule live class'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button icon={CalendarPlus} onClick={save}>{initial ? 'Save changes' : 'Schedule'}</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Course"
          value={f.courseId}
          onChange={(e) => setF((x) => ({ ...x, courseId: e.target.value, activityId: undefined }))}
          options={courses.map((c) => ({ value: c.id, label: c.title }))}
        />
        <Select
          label="Related task"
          value={f.activityId || ''}
          onChange={(e) => set('activityId', e.target.value || undefined)}
          options={[{ value: '', label: 'None' }, ...acts.map((r) => ({ value: r.activity.id, label: `${r.label} ${r.activity.title}` }))]}
        />
        <TextInput wrapperClassName="sm:col-span-2" label="Title" value={f.title} onChange={(e) => set('title', e.target.value)} error={errors.title} placeholder="e.g. Wireframing workshop" />
        <TextArea label="Description" optional value={f.description} onChange={(e) => set('description', e.target.value)} className="min-h-[80px]" />
        <div className="flex flex-col gap-4">
          <TextInput label="Date & time" type="datetime-local" value={toLocalInput(f.startsAt)} onChange={(e) => e.target.value && set('startsAt', new Date(e.target.value).toISOString())} error={errors.startsAt} />
          <NumberInput label="Duration" suffix="mins" min={15} step={15} value={f.mins} onChange={(v) => set('mins', v)} error={errors.mins} />
        </div>
        <TextInput label="Meeting link" value={f.link} onChange={(e) => set('link', e.target.value)} error={errors.link} placeholder="https://meet.google.com/…" />
        <TextInput label="Host" optional value={f.host} onChange={(e) => set('host', e.target.value)} placeholder={course?.instructor} />
        <div className="sm:col-span-2">
          <Checkbox
            checked={notify}
            onChange={setNotify}
            label="Notify enrolled students"
            description={`${A.state.enrolments.filter((x) => x.courseId === f.courseId).length} students · in-app and email`}
          />
        </div>
      </div>
    </Dialog>
  );
}

export default function AdminLiveClasses() {
  const A = useAdmin();
  const toast = useToast();
  const [tab, setTab] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming');
  const [editing, setEditing] = useState<LiveClass | 'new' | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const end = (l: LiveClass) => +new Date(l.startsAt) + l.mins * 60000;
  const list = A.state.liveClasses
    .filter((l) => (tab === 'cancelled' ? l.status === 'cancelled' : l.status === 'scheduled' && (tab === 'upcoming' ? end(l) > Date.now() : end(l) <= Date.now())))
    .sort((a, b) => (tab === 'past' ? -1 : 1) * (+new Date(a.startsAt) - +new Date(b.startsAt)));
  const count = (t: typeof tab) =>
    A.state.liveClasses.filter((l) => (t === 'cancelled' ? l.status === 'cancelled' : l.status === 'scheduled' && (t === 'upcoming' ? end(l) > Date.now() : end(l) <= Date.now()))).length;
  const toCancel = A.state.liveClasses.find((l) => l.id === cancelId);
  const [recFor, setRecFor] = useState<LiveClass | null>(null);
  const [recUrl, setRecUrl] = useState('');
  const [recErr, setRecErr] = useState<string>();

  const openRec = (l: LiveClass) => {
    setRecFor(l);
    setRecUrl(l.recordingUrl || '');
    setRecErr(undefined);
  };
  const saveRec = () => {
    if (!recFor) return;
    try {
      const u = new URL(recUrl.trim());
      if (u.protocol !== 'https:') throw new Error();
    } catch {
      setRecErr('Enter a full https:// link to the recording.');
      return;
    }
    A.setLiveRecording(recFor.id, recUrl);
    toast(recFor.recordingUrl ? 'Recording link updated' : 'Recording added — enrolled students notified', 'neutral');
    setRecFor(null);
  };

  return (
    <AdminPage
      title="Live Classes"
      heading="Live classes"
      description="Schedule sessions on Zoom or Google Meet and notify enrolled students"
      actions={<Button icon={Plus} onClick={() => setEditing('new')}>Schedule class</Button>}
    >
      <Card padded={false} className="overflow-hidden">
        <FilterToolbar
          left={
            <SegmentedControl
              ariaLabel="Filter live classes"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'upcoming', label: 'Upcoming', count: count('upcoming') },
                { value: 'past', label: 'Past', count: count('past') },
                { value: 'cancelled', label: 'Cancelled', count: count('cancelled') },
              ]}
            />
          }
        />
        {list.length ? (
          <ul className="border-t border-line">
            {list.map((l) => {
              const d = new Date(l.startsAt);
              const students = A.state.enrolments.filter((e) => e.courseId === l.courseId).length;
              return (
                <li key={l.id} className="flex flex-col gap-3 border-b border-line px-4 py-3 last:border-0 hover:bg-surface-hover sm:flex-row sm:items-center md:px-5">
                  <div className="flex w-12 shrink-0 flex-col items-center rounded-md border border-line bg-canvas py-1.5">
                    <span className="text-[11px] uppercase text-fg-secondary">{d.toLocaleDateString('en-GB', { month: 'short' })}</span>
                    <span className="text-label-lg tabular">{d.getDate()}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={cn('truncate text-label-lg', l.status === 'cancelled' && 'line-through text-fg-secondary')}>{l.title}</p>
                    <p className="truncate text-caption text-fg-secondary">
                      {getCourseById(l.courseId)?.title} · {d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · {l.mins} min · {l.host} · {students} students
                    </p>
                  </div>
                  <a href={l.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 truncate text-label-md text-fg-link sm:max-w-[200px]">
                    <Video size={14} />{l.link.replace(/^https:\/\//, '')}
                  </a>
                  {l.status === 'scheduled' && tab === 'upcoming' && (
                    <Menu
                      items={[
                        { label: 'Edit', icon: Pencil, onSelect: () => setEditing(l) },
                        { label: 'Open link', icon: ExternalLink, onSelect: () => window.open(l.link, '_blank', 'noopener') },
                        { label: 'Cancel class', icon: XCircle, danger: true, onSelect: () => setCancelId(l.id) },
                      ]}
                    />
                  )}
                  {tab === 'past' &&
                    (l.recordingUrl ? (
                      <span className="flex items-center gap-2">
                        <Badge tone="success" icon={PlayCircle}>Recording available</Badge>
                        <Button size="small" variant="ghost" icon={Pencil} onClick={() => openRec(l)} aria-label={`Change recording for ${l.title}`}>Change</Button>
                      </span>
                    ) : (
                      <Button size="small" variant="secondary" icon={UploadCloud} onClick={() => openRec(l)} aria-label={`Add recording for ${l.title}`}>Add recording</Button>
                    ))}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="border-t border-line p-5">
            <EmptyState
              icon={Video}
              title={`No ${tab} classes`}
              action={tab === 'upcoming' ? <Button size="small" icon={Plus} onClick={() => setEditing('new')}>Schedule class</Button> : undefined}
            />
          </div>
        )}
      </Card>

      {editing && <LiveClassDialog open onClose={() => setEditing(null)} initial={editing === 'new' ? undefined : editing} />}
      <Dialog
        open={!!toCancel}
        onClose={() => setCancelId(null)}
        title="Cancel live class?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelId(null)}>Keep it</Button>
            <Button variant="danger" icon={XCircle} onClick={() => { if (cancelId) A.cancelLiveClass(cancelId); setCancelId(null); toast('Class cancelled — students notified', 'neutral'); }}>
              Cancel class
            </Button>
          </>
        }
      >
        <p className="text-body-lg text-fg-secondary">“{toCancel?.title}” will be marked as cancelled and every enrolled student will be notified.</p>
      </Dialog>
      <Dialog
        open={!!recFor}
        onClose={() => setRecFor(null)}
        title="Live class recording"
        size="md"
        footer={
          <>
            {recFor?.recordingUrl && (
              <Button variant="danger" className="sm:mr-auto" icon={Trash2} onClick={() => { if (recFor) A.setLiveRecording(recFor.id, ''); setRecFor(null); toast('Recording removed', 'neutral'); }}>
                Remove
              </Button>
            )}
            <Button variant="secondary" onClick={() => setRecFor(null)}>Cancel</Button>
            <Button icon={Check} onClick={saveRec}>{recFor?.recordingUrl ? 'Save link' : 'Add & notify students'}</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="rounded-md bg-surface px-3 py-2.5">
            <p className="text-label-lg">{recFor?.title}</p>
            <p className="text-caption text-fg-secondary">{recFor && getCourseById(recFor.courseId)?.title} · {recFor && formatDateTime(recFor.startsAt)}</p>
          </div>
          <TextInput
            label="Recording link"
            leadingIcon={Link2}
            placeholder="https://vimeo.com/… or Zoom cloud recording link"
            value={recUrl}
            onChange={(e) => { setRecUrl(e.target.value); setRecErr(undefined); }}
            error={recErr}
            helper="Use a private or unlisted link. Enrolled students see “Watch recording” under Past classes."
          />
        </div>
      </Dialog>
    </AdminPage>
  );
}
