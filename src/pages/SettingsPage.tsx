import { useState } from 'react';
import { AlertTriangle, Check, Mail, RotateCcw } from 'lucide-react';
import {
  Badge, Button, Card, Dialog, FormSection, NumberInput, SplitLayout, Stack,
  Switch, Tabs, TextInput, useToast,
} from '@/components/ui';
import { AdminPage, useAdmin } from '@/layouts/AdminShell';
import { EMAIL_TEMPLATES, renderEmailTemplate, type EmailTemplateId } from '@/lib/emailTemplates';
import type { Settings } from '@/store/AdminStore';
import { cn } from '@/lib/utils';

type SettingsTab = 'learning' | 'platform' | 'email' | 'maintenance';

const emailValid = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const TEMPLATE_LIST = Object.values(EMAIL_TEMPLATES);

export default function AdminSettings() {
  const A = useAdmin();
  const toast = useToast();
  const [tab, setTab] = useState<SettingsTab>('learning');
  const [d, setD] = useState<Settings>(A.state.settings);
  const [errors, setErrors] = useState<{ platformName?: string; supportEmail?: string; emailReplyTo?: string; deadlineDays?: string }>({});
  const [confirmReset, setConfirmReset] = useState(false);
  const [selectedTpl, setSelectedTpl] = useState<EmailTemplateId>('admin.otp');

  const saved = A.state.settings;
  const isDirty =
    d.progression !== saved.progression ||
    d.latePolicy !== saved.latePolicy ||
    d.deadlineDays !== saved.deadlineDays ||
    d.platformName !== saved.platformName ||
    d.supportEmail !== saved.supportEmail ||
    d.emailNotifications !== saved.emailNotifications ||
    d.emailSenderName !== saved.emailSenderName ||
    d.emailReplyTo !== saved.emailReplyTo ||
    d.requireAdminOtp !== saved.requireAdminOtp;

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => {
    setD((x) => ({ ...x, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const handleSave = () => {
    const nextErrs: typeof errors = {};
    if (!d.platformName.trim()) nextErrs.platformName = 'Enter a platform name.';
    if (!emailValid(d.supportEmail)) nextErrs.supportEmail = 'Enter a valid support email address.';
    if (!emailValid(d.emailReplyTo)) nextErrs.emailReplyTo = 'Enter a valid reply-to email address.';
    if (!(d.deadlineDays >= 1 && d.deadlineDays <= 60)) nextErrs.deadlineDays = 'Choose between 1 and 60 days.';
    setErrors(nextErrs);
    if (Object.keys(nextErrs).length) {
      if (nextErrs.emailReplyTo) setTab('email');
      else if (nextErrs.platformName || nextErrs.supportEmail) setTab('platform');
      else setTab('learning');
      return;
    }
    A.updateSettings({
      ...d,
      platformName: d.platformName.trim(),
      supportEmail: d.supportEmail.trim(),
      emailSenderName: d.emailSenderName.trim() || d.platformName.trim(),
      emailReplyTo: d.emailReplyTo.trim(),
    });
    toast('Settings saved');
  };

  const handleDiscard = () => {
    setD(saved);
    setErrors({});
    toast('Unsaved changes discarded', 'neutral');
  };

  const tplDef = EMAIL_TEMPLATES[selectedTpl];
  const renderedTpl = renderEmailTemplate(selectedTpl, {
    ...tplDef.sampleVars,
    academy: d.platformName || 'MERP Academy',
  });

  const Radio = <T extends string>({
    value,
    options,
    onChange,
    label,
  }: {
    value: T;
    options: { v: T; title: string; desc: string }[];
    onChange: (v: T) => void;
    label: string;
  }) => (
    <div className="flex flex-col gap-2" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={cn(
            'flex items-center gap-3 rounded-lg border px-4 py-3 text-left transition-all duration-150',
            value === o.v ? 'border-line-focus bg-brand-subtle shadow-sm' : 'border-line bg-canvas hover:border-line-strong hover:bg-surface',
          )}
        >
          <span className={cn('flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2', value === o.v ? 'border-[var(--color-text-brand)]' : 'border-line-strong')}>
            {value === o.v && <span className="h-2 w-2 rounded-full bg-fg-brand" />}
          </span>
          <span>
            <span className="block text-label-lg text-fg">{o.title}</span>
            <span className="block text-caption text-fg-secondary">{o.desc}</span>
          </span>
        </button>
      ))}
    </div>
  );

  return (
    <AdminPage
      title="Settings"
      heading={
        <span className="flex flex-wrap items-center gap-2.5">
          <span>Settings</span>
          {isDirty && <Badge tone="warning" dot>Unsaved changes</Badge>}
        </span>
      }
      description="Configure academy learning rules, branding, email templates, and workspace maintenance"
      actions={
        <>
          <Button variant="secondary" disabled={!isDirty} onClick={handleDiscard}>
            Discard
          </Button>
          <Button icon={Check} disabled={!isDirty} onClick={handleSave}>
            Save changes
          </Button>
        </>
      }
    >
      <Stack gap="lg">
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'learning', label: 'Learning rules' },
            { value: 'platform', label: 'Platform & security' },
            { value: 'email', label: 'Email templates', count: TEMPLATE_LIST.length },
            { value: 'maintenance', label: 'Data & maintenance' },
          ]}
        />

        {tab === 'learning' && (
          <Card className="animate-fade-up">
            <FormSection
              id="progression"
              title="Course progression"
              description="Controls how modules and activities unlock for enrolled learners."
            >
              <Radio
                label="Progression"
                value={d.progression}
                onChange={(v) => set('progression', v)}
                options={[
                  { v: 'sequential', title: 'Sequential unlocking', desc: 'The next activity unlocks only after the previous task is approved' },
                  { v: 'open', title: 'Open access', desc: 'Learners can access every module and activity immediately' },
                ]}
              />
            </FormSection>

            <FormSection
              id="deadlines"
              title="Deadlines & late submissions"
              description="Set automatic activity due dates and how overdue submissions are handled."
            >
              <NumberInput
                label="Days between activity deadlines"
                suffix="days"
                min={1}
                max={60}
                value={d.deadlineDays}
                onChange={(v) => set('deadlineDays', v)}
                error={errors.deadlineDays}
                helper="Each activity is due this many days after the previous one, starting from enrolment."
                wrapperClassName="max-w-[280px]"
              />
              <Radio
                label="Late submissions"
                value={d.latePolicy}
                onChange={(v) => set('latePolicy', v)}
                options={[
                  { v: 'allow', title: 'Allow and flag late', desc: 'Learners can submit after the due date; reviewers see a “Late” indicator' },
                  { v: 'block', title: 'Close after deadline', desc: 'Submissions lock automatically once the deadline passes' },
                ]}
              />
            </FormSection>
          </Card>
        )}

        {tab === 'platform' && (
          <Card className="animate-fade-up">
            <FormSection
              id="platform"
              title="Academy identity"
              description="Displayed across email notifications, certificates, and admin headers."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput label="Academy name" value={d.platformName} onChange={(e) => set('platformName', e.target.value)} error={errors.platformName} />
                <TextInput label="Support email" type="email" value={d.supportEmail} onChange={(e) => set('supportEmail', e.target.value)} error={errors.supportEmail} />
              </div>
            </FormSection>

            <FormSection
              id="security"
              title="Administrator sign-in"
              description="Control 2-step verification and notification delivery defaults."
            >
              <div className="flex items-center justify-between gap-4 rounded-lg border border-line bg-surface/50 px-4 py-3">
                <span>
                  <span className="block text-label-lg text-fg">Require 2-step OTP on admin login</span>
                  <span className="block text-caption text-fg-secondary">Sends a 6-digit verification code whenever an admin signs in</span>
                </span>
                <Switch label="Require 2-step OTP on admin login" checked={d.requireAdminOtp} onChange={(v) => set('requireAdminOtp', v)} />
              </div>
              <div className="flex items-center justify-between gap-4 rounded-lg border border-line bg-surface/50 px-4 py-3">
                <span>
                  <span className="block text-label-lg text-fg">Email notifications</span>
                  <span className="block text-caption text-fg-secondary">Send email copies in addition to in-app alerts</span>
                </span>
                <Switch label="Email notifications" checked={d.emailNotifications} onChange={(v) => set('emailNotifications', v)} />
              </div>
            </FormSection>
          </Card>
        )}

        {tab === 'email' && (
          <Stack gap="lg" className="animate-fade-up">
            <Card>
              <FormSection
                title="Sender configuration"
                description="Identity shown in the inbox when automated emails are delivered."
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextInput label="Sender display name" value={d.emailSenderName} onChange={(e) => set('emailSenderName', e.target.value)} placeholder="MERP Academy" />
                  <TextInput label="Reply-to address" type="email" value={d.emailReplyTo} onChange={(e) => set('emailReplyTo', e.target.value)} error={errors.emailReplyTo} placeholder="support@merp.academy" />
                </div>
              </FormSection>
            </Card>

            <SplitLayout ratio="sidebar-right">
              <Card padded={false} className="overflow-hidden">
                <div className="border-b border-line px-5 py-3.5">
                  <p className="text-title-md text-fg">Transactional templates</p>
                  <p className="text-caption text-fg-secondary">Select a template to inspect its live rendered preview</p>
                </div>
                <ul className="divide-y divide-line">
                  {TEMPLATE_LIST.map((t) => {
                    const active = t.id === selectedTpl;
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedTpl(t.id)}
                          className={cn(
                            'flex w-full items-start gap-3 px-5 py-3.5 text-left transition-colors',
                            active ? 'bg-brand-subtle' : 'hover:bg-surface-hover',
                          )}
                        >
                          <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', active ? 'bg-action-primary text-fg-onbrand' : 'bg-subtle text-fg-secondary')}>
                            <Mail size={15} aria-hidden />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-label-lg text-fg">{t.name}</span>
                              <Badge tone="neutral">{t.category}</Badge>
                            </div>
                            <p className="mt-0.5 text-caption text-fg-secondary">{t.description}</p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Card>

              <Card>
                <div className="border-b border-line pb-3">
                  <p className="text-caption font-medium uppercase tracking-wider text-fg-tertiary">Live preview</p>
                  <p className="mt-1 text-title-md text-fg">{renderedTpl.subject}</p>
                  <p className="mt-1 text-caption text-fg-secondary">
                    From: <span className="text-fg">{d.emailSenderName || 'MERP Academy'} &lt;noreply@merp.academy&gt;</span>
                  </p>
                  <p className="text-caption text-fg-secondary">
                    Reply-to: <span className="text-fg">{d.emailReplyTo || d.supportEmail}</span>
                  </p>
                </div>
                <div className="mt-4 whitespace-pre-line rounded-lg border border-line bg-surface p-4 text-body-md leading-relaxed text-fg">
                  {renderedTpl.body}
                </div>
              </Card>
            </SplitLayout>
          </Stack>
        )}

        {tab === 'maintenance' && (
          <Card className="animate-fade-up border-accent-red/30">
            <FormSection
              id="demo-data"
              title="Reset sample workspace"
              description="Restore all courses, learner records, submissions, and payments to their initial state."
            >
              <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-tint-danger text-fg-danger">
                    <AlertTriangle size={18} aria-hidden />
                  </span>
                  <div>
                    <p className="text-label-lg text-fg">Restore initial sample data</p>
                    <p className="mt-0.5 text-caption text-fg-secondary">
                      Any courses, reviews, or settings changes stored in this browser will be cleared, and you will be signed out.
                    </p>
                  </div>
                </div>
                <Button variant="danger" icon={RotateCcw} className="shrink-0" onClick={() => setConfirmReset(true)}>
                  Reset data
                </Button>
              </div>
            </FormSection>
          </Card>
        )}
      </Stack>

      <Dialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset sample data?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmReset(false)}>Cancel</Button>
            <Button
              variant="danger"
              icon={RotateCcw}
              onClick={() => {
                setConfirmReset(false);
                A.resetDemo();
                toast('Workspace data restored to defaults', 'neutral');
              }}
            >
              Confirm reset
            </Button>
          </>
        }
      >
        <p className="text-body-md text-fg-secondary">
          This will erase all local edits to courses, student statuses, reviews, and settings, then sign you out of the admin portal.
        </p>
      </Dialog>
    </AdminPage>
  );
}
