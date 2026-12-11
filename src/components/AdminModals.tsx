import { useState, type FormEvent } from 'react';
import {
  AlertCircle, ClipboardList, LogOut, MessageSquare, Send, ShieldCheck, Users,
} from 'lucide-react';
import {
  Avatar, Badge, Button, Dialog, Select, Stack, Switch, TextArea, TextInput, useToast,
} from '@/components/ui';
import type { User } from '@/store/AdminStore';

/* ------------------------------------------------------------------ */
/* High-End Sign-Out Confirmation Modal                                */
/* ------------------------------------------------------------------ */

export function SignOutModal({
  open,
  onClose,
  onConfirm,
  user,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  user: User | null | undefined;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Sign out"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Stay signed in
          </Button>
          <Button variant="danger" icon={LogOut} onClick={onConfirm}>
            Sign out
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-tint-danger text-fg-danger ring-4 ring-tint-danger/30">
          <LogOut size={22} aria-hidden />
        </span>
        <h3 className="mt-4 text-h3 text-fg">Ready to sign out?</h3>
        <p className="mt-1.5 text-body-md text-fg-secondary">
          You will be returned to the administrator sign-in screen. Any unsaved edits on open forms will be discarded.
        </p>

        {user && (
          <div className="mt-5 flex w-full items-center gap-3 rounded-xl border border-line bg-surface p-3.5 text-left">
            <Avatar name={user.name} size={40} accent="brand" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-label-lg text-fg">{user.name}</p>
                <Badge tone="brand">Admin</Badge>
              </div>
              <p className="truncate text-caption text-fg-secondary">{user.email}</p>
            </div>
            <ShieldCheck size={16} className="shrink-0 text-fg-success" aria-hidden />
          </div>
        )}
      </div>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Team Communication & Announcement Modal                             */
/* ------------------------------------------------------------------ */

export function CommunicationModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const [kind, setKind] = useState('Team handoff');
  const [audience, setAudience] = useState('All instructors & reviewers');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [err, setErr] = useState<string>();

  const reset = () => {
    setSubject('');
    setMessage('');
    setUrgent(false);
    setErr(undefined);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) {
      setErr('Enter a short subject line.');
      return;
    }
    if (!message.trim()) {
      setErr('Write a message before sending.');
      return;
    }
    toast(`${kind} sent to ${audience}`);
    reset();
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="Send communication"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" form="comm-modal-form" icon={Send}>
            Send message
          </Button>
        </>
      }
    >
      <form id="comm-modal-form" onSubmit={handleSubmit} noValidate>
        <Stack gap="md">
          <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-subtle text-fg-brand">
              <MessageSquare size={17} aria-hidden />
            </span>
            <p className="text-body-sm text-fg-secondary">
              Send an internal handoff note to your team or broadcast an update to instructors and learners.
            </p>
          </div>

          {err && (
            <p className="flex items-center gap-2 rounded-lg bg-tint-danger px-3.5 py-2.5 text-body-sm text-fg-danger" role="alert">
              <AlertCircle size={15} aria-hidden />
              {err}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Message type"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              options={[
                { value: 'Team handoff', label: 'Team handoff' },
                { value: 'Student announcement', label: 'Student announcement' },
                { value: 'Policy update', label: 'Policy update' },
                { value: 'Urgent escalation', label: 'Urgent escalation' },
              ]}
            />
            <Select
              label="Recipients"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              options={[
                { value: 'All instructors & reviewers', label: 'All instructors & reviewers' },
                { value: 'Operations & finance', label: 'Operations & finance' },
                { value: 'All active students', label: 'All active students' },
                { value: 'Program leads', label: 'Program leads' },
              ]}
            />
          </div>

          <TextInput
            label="Subject"
            value={subject}
            onChange={(e) => { setSubject(e.target.value); setErr(undefined); }}
            placeholder="e.g. Weekend assignment review coverage"
          />

          <TextArea
            label="Message"
            value={message}
            onChange={(e) => { setMessage(e.target.value); setErr(undefined); }}
            className="min-h-[110px]"
            placeholder="Write clear instructions or update details for the recipients..."
          />

          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface/60 px-3.5 py-2.5">
            <div>
              <p className="text-label-md text-fg">Mark as high priority</p>
              <p className="text-caption text-fg-secondary">Highlights this message at the top of recipient inboxes.</p>
            </div>
            <Switch label="High priority" checked={urgent} onChange={setUrgent} />
          </div>
        </Stack>
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Internal Process & Workflow Assignment Modal                        */
/* ------------------------------------------------------------------ */

export function InternalProcessModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const [workflow, setWorkflow] = useState('Assignment review handoff');
  const [owner, setOwner] = useState('Ifeoma Nwosu');
  const [due, setDue] = useState('Today');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState<string>();

  const reset = () => {
    setNotes('');
    setErr(undefined);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) {
      setErr('Add brief instructions for the assigned owner.');
      return;
    }
    toast(`${workflow} assigned to ${owner}`);
    reset();
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="Start internal workflow"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" form="process-modal-form" icon={ClipboardList}>
            Assign workflow
          </Button>
        </>
      }
    >
      <form id="process-modal-form" onSubmit={handleSubmit} noValidate>
        <Stack gap="md">
          <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-subtle text-fg-brand">
              <Users size={17} aria-hidden />
            </span>
            <p className="text-body-sm text-fg-secondary">
              Coordinate internal academy tasks such as review batches, payment checks, or course quality sign-offs.
            </p>
          </div>

          {err && (
            <p className="flex items-center gap-2 rounded-lg bg-tint-danger px-3.5 py-2.5 text-body-sm text-fg-danger" role="alert">
              <AlertCircle size={15} aria-hidden />
              {err}
            </p>
          )}

          <Select
            label="Internal process"
            value={workflow}
            onChange={(e) => setWorkflow(e.target.value)}
            options={[
              { value: 'Assignment review handoff', label: 'Assignment review handoff' },
              { value: 'Payment settlement check', label: 'Payment settlement check' },
              { value: 'Course quality sign-off', label: 'Course quality sign-off' },
              { value: 'Certificate batch approval', label: 'Certificate batch approval' },
            ]}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Assign to"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              options={[
                { value: 'Ifeoma Nwosu', label: 'Ifeoma Nwosu (Reviewer)' },
                { value: 'Tunde Adeyemi', label: 'Tunde Adeyemi (Operations)' },
                { value: 'Finance Desk', label: 'Finance Desk' },
                { value: 'Curriculum Team', label: 'Curriculum Team' },
              ]}
            />
            <Select
              label="Target timeline"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              options={[
                { value: 'Today', label: 'Today' },
                { value: 'Within 24 hours', label: 'Within 24 hours' },
                { value: 'This week', label: 'This week' },
              ]}
            />
          </div>

          <TextArea
            label="Instructions & context"
            value={notes}
            onChange={(e) => { setNotes(e.target.value); setErr(undefined); }}
            className="min-h-[110px]"
            placeholder="Describe what needs to be checked or completed..."
          />
        </Stack>
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Learner Follow-Up Modal (LMS <-> Admin Connector)                   */
/* ------------------------------------------------------------------ */

const FOLLOWUP_TEMPLATES = [
  {
    id: 'checkin',
    label: 'Check-in on progress',
    subject: 'Quick check-in on your course progress',
    body: 'Hi there — we noticed you paused on your current module. Need any help or feedback to ship your next task?',
  },
  {
    id: 'live',
    label: 'Live session reminder',
    subject: 'Join this week’s live walkthrough',
    body: 'Reminder: we are walking through practical tasks live this week. Bring your questions and work-in-progress.',
  },
  {
    id: 'feedback',
    label: 'Revision & next step',
    subject: 'Your reviewer feedback is ready',
    body: 'Your latest submission has reviewer notes ready in the LMS. Address the checklist items and resubmit anytime.',
  },
];

export function FollowUpModal({
  open,
  onClose,
  courseTitle,
  recipientLabel,
  onSend,
}: {
  open: boolean;
  onClose: () => void;
  courseTitle: string;
  recipientLabel: string;
  onSend: (payload: { subject: string; message: string; channel: 'email_and_lms' | 'lms_only' }) => void;
}) {
  const [subject, setSubject] = useState(FOLLOWUP_TEMPLATES[0].subject);
  const [message, setMessage] = useState(FOLLOWUP_TEMPLATES[0].body);
  const [channel, setChannel] = useState<'email_and_lms' | 'lms_only'>('email_and_lms');
  const [err, setErr] = useState<string>();

  const applyTemplate = (t: (typeof FOLLOWUP_TEMPLATES)[number]) => {
    setSubject(t.subject);
    setMessage(t.body);
    setErr(undefined);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      setErr('Enter both a subject and a follow-up message.');
      return;
    }
    onSend({ subject: subject.trim(), message: message.trim(), channel });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Follow up · ${recipientLabel}`}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="followup-modal-form" icon={Send}>
            Send follow-up
          </Button>
        </>
      }
    >
      <form id="followup-modal-form" onSubmit={handleSubmit} noValidate>
        <Stack gap="md">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-caption text-fg-secondary">
            <span>Course: <strong className="text-fg">{courseTitle}</strong></span>
            <Badge tone="brand">LMS Sync Ready</Badge>
          </div>

          <div>
            <p className="mb-1.5 text-label-md text-fg">Quick templates</p>
            <div className="flex flex-wrap gap-1.5">
              {FOLLOWUP_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => applyTemplate(t)}
                  className="rounded-lg border border-line bg-surface px-2.5 py-1 text-caption font-medium text-fg-secondary transition hover:border-line-focus/50 hover:text-fg"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {err && (
            <p className="flex items-center gap-2 rounded-lg bg-tint-danger px-3.5 py-2.5 text-body-sm text-fg-danger" role="alert">
              <AlertCircle size={15} aria-hidden />
              {err}
            </p>
          )}

          <Select
            label="Delivery channel"
            value={channel}
            onChange={(e) => setChannel(e.target.value as 'email_and_lms' | 'lms_only')}
            options={[
              { value: 'email_and_lms', label: 'LMS In-App + Email notification' },
              { value: 'lms_only', label: 'LMS In-App notification only' },
            ]}
          />

          <TextInput
            label="Subject"
            value={subject}
            onChange={(e) => { setSubject(e.target.value); setErr(undefined); }}
          />

          <TextArea
            label="Message"
            value={message}
            onChange={(e) => { setMessage(e.target.value); setErr(undefined); }}
            className="min-h-[100px]"
          />
        </Stack>
      </form>
    </Dialog>
  );
}
