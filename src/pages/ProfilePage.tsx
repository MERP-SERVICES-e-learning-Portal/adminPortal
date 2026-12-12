import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowRight, BadgeCheck, Bell, Building2, Calendar, Check, CheckCircle2,
  ChevronRight,
  Eye, EyeOff, Globe, KeyRound, Laptop, LogOut, Mail,
  Phone, ScrollText, ShieldAlert, ShieldCheck, SlidersHorizontal,
  User as UserIcon,
} from 'lucide-react';
import {
  Avatar, Badge, Button, Card, CopyButton, EmptyState, Stack, Switch,
  TextArea, TextInput, useToast,
} from '@/components/ui';
import { AdminPage, useAdmin, useSignOutPrompt } from '@/layouts/AdminShell';
import { describeAuditAction } from '@/lib/activity';
import { cn, formatDate, relativeDays } from '@/lib/utils';

type ProfileTab = 'overview' | 'identity' | 'security' | 'preferences' | 'activity';

const TABS: { id: ProfileTab; label: string; icon: typeof UserIcon }[] = [
  { id: 'overview', label: 'Overview', icon: SlidersHorizontal },
  { id: 'identity', label: 'Account & Profile', icon: UserIcon },
  { id: 'security', label: 'Security & Access', icon: ShieldCheck },
  { id: 'preferences', label: 'Notifications & Regional', icon: Bell },
  { id: 'activity', label: 'Sessions & Audit', icon: Activity },
];

function PasswordInput({
  label,
  value,
  onChange,
  autoComplete,
  placeholder = '••••••••',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <TextInput
      label={label}
      type={show ? 'text' : 'password'}
      leadingIcon={KeyRound}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      autoComplete={autoComplete}
      placeholder={placeholder}
      trailing={
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide password' : 'Show password'}
          className="flex text-icon-secondary transition hover:text-fg"
        >
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      }
    />
  );
}

function detectDevice() {
  if (typeof navigator === 'undefined') return 'Desktop Browser';
  const ua = navigator.userAgent;
  const os = /Mac/i.test(ua) ? 'macOS' : /Windows/i.test(ua) ? 'Windows' : /Linux/i.test(ua) ? 'Linux' : 'Device';
  const browser = /Edg/i.test(ua) ? 'Microsoft Edge' : /Chrome/i.test(ua) ? 'Google Chrome' : /Safari/i.test(ua) ? 'Safari' : /Firefox/i.test(ua) ? 'Firefox' : 'Web Browser';
  return `${browser} on ${os}`;
}

export default function ProfilePage() {
  const A = useAdmin();
  const openSignOut = useSignOutPrompt();
  const toast = useToast();
  const me = A.user;

  const [tab, setTab] = useState<ProfileTab>('overview');
  const [name, setName] = useState(me?.name || '');
  const [phone, setPhone] = useState(me?.phone || '');
  const [bio, setBio] = useState(me?.bio || '');
  const [nameErr, setNameErr] = useState<string>();

  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwErr, setPwErr] = useState<string>();

  const isDirty =
    name.trim() !== (me?.name || '') ||
    phone.trim() !== (me?.phone || '') ||
    bio.trim() !== (me?.bio || '');

  const myActivity = useMemo(
    () =>
      (A.state.audit || [])
        .filter((e) => !me?.name || e.actor.toLowerCase() === me.name.toLowerCase())
        .sort((a, b) => +new Date(b.at) - +new Date(a.at))
        .slice(0, 12),
    [A.state.audit, me?.name],
  );

  const otpEnabled = A.state.settings.requireAdminOtp;
  const emailAlerts = A.state.settings.emailNotifications;
  const securityChecks = [
    { label: 'Verified organization email', ok: Boolean(me?.email) },
    { label: '2-step email OTP sign-in', ok: otpEnabled },
    { label: 'Recovery phone number on file', ok: Boolean(phone.trim()) },
  ];
  const passedChecks = securityChecks.filter((c) => c.ok).length;
  const securityScore = Math.round((passedChecks / securityChecks.length) * 100);

  const pwRules = [
    { label: 'At least 8 characters', ok: newPw.length >= 8 },
    { label: 'Uppercase & lowercase letters', ok: /[A-Z]/.test(newPw) && /[a-z]/.test(newPw) },
    { label: 'At least one number', ok: /\d/.test(newPw) },
    { label: 'Special character (!@#$)', ok: /[^A-Za-z0-9]/.test(newPw) },
  ];
  const strength = pwRules.filter((r) => r.ok).length;
  const strengthLabel = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][strength];

  const saveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameErr('Enter your full name.');
      return;
    }
    setNameErr(undefined);
    A.updateProfile({ name: name.trim(), phone: phone.trim(), bio: bio.trim() });
    toast('Profile updated');
  };

  const handlePassword = (e: FormEvent) => {
    e.preventDefault();
    if (!curPw) { setPwErr('Enter your current password.'); return; }
    if (newPw.length < 8) { setPwErr('New password must be at least 8 characters.'); return; }
    if (newPw !== confirmPw) { setPwErr('New passwords do not match.'); return; }
    const r = A.changePassword(curPw, newPw);
    if (!r.ok) { setPwErr(r.error); return; }
    setCurPw('');
    setNewPw('');
    setConfirmPw('');
    setPwErr(undefined);
    toast('Password updated successfully');
  };

  const deviceLabel = useMemo(() => detectDevice(), []);

  return (
    <AdminPage
      title="Account & Profile"
      crumbs={[{ label: 'Account', to: '/profile' }]}
    >
      <Stack gap="lg">
        {/* Executive Identity Header */}
        <Card padded={false} className="overflow-hidden animate-fade-up">
          <div className="relative z-0 h-24 overflow-hidden bg-gradient-to-r from-[#3A1832] via-[#551045] to-[#24101F] sm:h-28">
            <div className="bg-grid-pattern pointer-events-none absolute inset-0 opacity-50" aria-hidden />
            <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#FFCCF4]/20 blur-2xl" aria-hidden />
            <div className="pointer-events-none absolute bottom-0 left-1/3 h-32 w-32 rounded-full bg-[#DCC921]/15 blur-2xl" aria-hidden />
          </div>

          <div className="relative z-10 px-5 pb-5 sm:px-6 sm:pb-6">
            <div className="flex flex-col gap-4 pt-3 lg:flex-row lg:items-end lg:justify-between lg:pt-3.5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-4">
                <div className="-mt-12 inline-flex w-fit shrink-0 rounded-full bg-canvas p-1.5 shadow-md ring-1 ring-[var(--color-border-default)] sm:-mt-14">
                  <Avatar name={name || 'Admin'} size={76} accent="brand" />
                </div>
                <div className="min-w-0 pb-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="truncate text-h2 text-fg">{me?.name || 'Administrator'}</h1>
                    <Badge tone="brand" icon={BadgeCheck}>
                      {me?.adminLevel === 'super_admin' ? 'Super Administrator' : 'Administrator'}
                    </Badge>
                    {otpEnabled ? (
                      <Badge tone="success" icon={ShieldCheck}>2-Step Protected</Badge>
                    ) : (
                      <Badge tone="warning" icon={ShieldAlert}>OTP Recommended</Badge>
                    )}
                    {isDirty && <Badge tone="warning" dot>Unsaved changes</Badge>}
                  </div>
                  <p className="mt-1 truncate text-body-md text-fg-secondary">
                    {me?.bio || 'MERP Academy Administrator'}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-fg-tertiary">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 size={13} aria-hidden /> MERP Academy Workspace
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar size={13} aria-hidden /> Member since {me?.createdAt ? formatDate(me.createdAt) : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {me?.email && (
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-caption text-fg-secondary">
                    <Mail size={13} aria-hidden />
                    <span>{me.email}</span>
                    <CopyButton value={me.email} label="Copy email" />
                  </span>
                )}
                <Button
                  variant="secondary"
                  size="small"
                  icon={LogOut}
                  onClick={openSignOut}
                >
                  Sign out
                </Button>
              </div>
            </div>

            {/* Microsoft / Stripe-style Underline Navigation Tabs */}
            <nav
              aria-label="Account sections"
              className="-mx-5 mt-5 flex gap-1 overflow-x-auto border-t border-line px-5 pt-2 sm:-mx-6 sm:px-6"
            >
              {TABS.map(({ id, label, icon: Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={cn(
                      'relative inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-label-md transition-colors duration-150',
                      active
                        ? 'bg-brand-subtle text-fg-brand'
                        : 'text-fg-secondary hover:bg-subtle hover:text-fg',
                    )}
                  >
                    <Icon size={15} aria-hidden />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </Card>

        {/* Tab Body */}
        <div key={tab} className="animate-fade-up">
          {/* 1. OVERVIEW BENTO */}
          {tab === 'overview' && (
            <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
              {/* Left 2 Columns */}
              <div className="space-y-6 lg:col-span-2">
                {/* Identity Summary */}
                <Card>
                  <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
                    <div>
                      <h2 className="text-h3 text-fg">Identity & contact</h2>
                      <p className="mt-0.5 text-body-md text-fg-secondary">
                        Your administrator profile details across MERP Academy.
                      </p>
                    </div>
                    <Button variant="secondary" size="small" onClick={() => setTab('identity')}>
                      Edit profile
                    </Button>
                  </div>
                  <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-line bg-surface/60 px-3.5 py-2.5">
                      <dt className="text-caption text-fg-tertiary">Full name</dt>
                      <dd className="mt-0.5 text-label-lg text-fg">{me?.name || '—'}</dd>
                    </div>
                    <div className="rounded-lg border border-line bg-surface/60 px-3.5 py-2.5">
                      <dt className="text-caption text-fg-tertiary">Work email</dt>
                      <dd className="mt-0.5 truncate text-label-lg text-fg">{me?.email || '—'}</dd>
                    </div>
                    <div className="rounded-lg border border-line bg-surface/60 px-3.5 py-2.5">
                      <dt className="text-caption text-fg-tertiary">Phone number</dt>
                      <dd className="mt-0.5 text-label-lg text-fg">{me?.phone || 'Not provided'}</dd>
                    </div>
                    <div className="rounded-lg border border-line bg-surface/60 px-3.5 py-2.5">
                      <dt className="text-caption text-fg-tertiary">Role & access</dt>
                      <dd className="mt-0.5 text-label-lg text-fg">Academy Administrator</dd>
                    </div>
                  </dl>
                </Card>

                {/* Recent Admin Activity */}
                <Card>
                  <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
                    <div>
                      <h2 className="text-h3 text-fg">Recent account activity</h2>
                      <p className="mt-0.5 text-body-md text-fg-secondary">
                        Latest actions recorded under your administrator account.
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="small"
                      onClick={() => setTab('activity')}
                    >
                      All activity <ArrowRight size={14} aria-hidden />
                    </Button>
                  </div>

                  {myActivity.length === 0 ? (
                    <div className="py-6">
                      <EmptyState
                        icon={ScrollText}
                        title="No recorded actions yet"
                        description="Course updates, assignment reviews, and account changes will appear here."
                      />
                    </div>
                  ) : (
                    <ul className="mt-3 divide-y divide-line">
                      {myActivity.slice(0, 4).map((e) => {
                        const meta = describeAuditAction(e.action);
                        return (
                          <li key={e.id} className="flex items-center justify-between gap-4 py-2.5">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="truncate text-label-md text-fg">{meta.label}</p>
                                <Badge tone={meta.tone}>{e.detail || meta.group}</Badge>
                              </div>
                              <p className="truncate text-caption text-fg-secondary">{e.target}</p>
                            </div>
                            <span className="shrink-0 text-caption tabular-nums text-fg-tertiary">
                              {relativeDays(e.at)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Card>
              </div>

              {/* Right Column */}
              <div className="space-y-6">
                {/* Security Health Posture */}
                <Card>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-h3 text-fg">Security posture</h2>
                    <Badge tone={securityScore === 100 ? 'success' : 'warning'}>
                      {securityScore}%
                    </Badge>
                  </div>
                  <p className="mt-1 text-body-sm text-fg-secondary">
                    {passedChecks} of {securityChecks.length} recommended protections active.
                  </p>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        securityScore === 100 ? 'bg-accent-green' : 'bg-accent-yellow',
                      )}
                      style={{ width: `${securityScore}%` }}
                    />
                  </div>
                  <ul className="mt-4 space-y-2.5">
                    {securityChecks.map((c) => (
                      <li key={c.label} className="flex items-center justify-between gap-2 text-body-sm">
                        <span className="flex items-center gap-2 text-fg-secondary">
                          <CheckCircle2
                            size={15}
                            className={c.ok ? 'text-fg-success' : 'text-fg-tertiary'}
                            aria-hidden
                          />
                          {c.label}
                        </span>
                        <span className={cn('text-caption font-medium', c.ok ? 'text-fg-success' : 'text-fg-warning')}>
                          {c.ok ? 'Active' : 'Missing'}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 border-t border-line pt-3">
                    <Button
                      variant="secondary"
                      size="small"
                      className="w-full"
                      onClick={() => setTab('security')}
                    >
                      Manage sign-in & security <ChevronRight size={14} aria-hidden />
                    </Button>
                  </div>
                </Card>

                {/* Notifications & Regional Summary */}
                <Card>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-h3 text-fg">Notifications & regional</h2>
                    <Badge tone={emailAlerts ? 'success' : 'neutral'}>
                      {emailAlerts ? 'Alerts on' : 'Paused'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-body-sm text-fg-secondary">
                    Operational email alerts and organization defaults.
                  </p>
                  <div className="mt-4 space-y-2.5 border-t border-line pt-3.5 text-body-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-fg-secondary">
                        <Bell size={15} aria-hidden /> Email notifications
                      </span>
                      <span className="font-medium text-fg">{emailAlerts ? 'Enabled' : 'Paused'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-fg-secondary">
                        <Globe size={15} aria-hidden /> Currency & locale
                      </span>
                      <span className="font-medium text-fg">NGN (₦) · WAT</span>
                    </div>
                  </div>
                  <div className="mt-4 border-t border-line pt-3">
                    <Button
                      variant="secondary"
                      size="small"
                      className="w-full"
                      onClick={() => setTab('preferences')}
                    >
                      Manage alerts & regional <ChevronRight size={14} aria-hidden />
                    </Button>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* 2. ACCOUNT & PROFILE */}
          {tab === 'identity' && (
            <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
              <Card className="lg:col-span-2">
                <div className="border-b border-line pb-4">
                  <h2 className="text-h3 text-fg">Personal information</h2>
                  <p className="mt-0.5 text-body-md text-fg-secondary">
                    Update how your name and role appear across the admin workspace and activity logs.
                  </p>
                </div>

                <form onSubmit={saveProfile} noValidate className="mt-5">
                  <Stack gap="md">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <TextInput
                        label="Full name"
                        leadingIcon={UserIcon}
                        value={name}
                        onChange={(e) => { setName(e.target.value); setNameErr(undefined); }}
                        error={nameErr}
                      />
                      <TextInput
                        label="Work email"
                        leadingIcon={Mail}
                        value={me?.email || ''}
                        disabled
                        helper="Managed by your organization administrator."
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <TextInput
                        label="Phone number"
                        optional
                        leadingIcon={Phone}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+234 800 000 0000"
                      />
                      <TextInput
                        label="Member since"
                        leadingIcon={CheckCircle2}
                        value={me?.createdAt ? formatDate(me.createdAt) : '—'}
                        disabled
                      />
                    </div>

                    <TextArea
                      label="Role & bio"
                      optional
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className="min-h-[96px]"
                      placeholder="Describe your responsibilities in the academy"
                    />

                    <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={!isDirty}
                        onClick={() => {
                          setName(me?.name || '');
                          setPhone(me?.phone || '');
                          setBio(me?.bio || '');
                          setNameErr(undefined);
                        }}
                      >
                        Discard
                      </Button>
                      <Button type="submit" icon={Check} disabled={!isDirty}>
                        Save changes
                      </Button>
                    </div>
                  </Stack>
                </form>
              </Card>

              <div className="space-y-6">
                <Card>
                  <h2 className="text-h3 text-fg">Workspace signature</h2>
                  <p className="mt-0.5 text-body-sm text-fg-secondary">
                    How learners and teammates see you in reviews and audit entries.
                  </p>
                  <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-surface p-3.5">
                    <Avatar name={name || 'Admin'} size={44} accent="brand" />
                    <div className="min-w-0">
                      <p className="truncate text-label-lg text-fg">{name.trim() || 'Administrator'}</p>
                      <p className="truncate text-caption text-fg-secondary">{bio.trim() || 'MERP Academy Administrator'}</p>
                    </div>
                  </div>
                </Card>

                <Card>
                  <h2 className="text-h3 text-fg">Granted permissions</h2>
                  <p className="mt-0.5 text-body-sm text-fg-secondary">
                    Capabilities included with your Administrator role.
                  </p>
                  <ul className="mt-4 space-y-2.5 text-body-sm text-fg-secondary">
                    {[
                      'Course catalog & curriculum publishing',
                      'Learner enrollments & assignment grading',
                      'Payments, settlements & refund oversight',
                      'Organization settings & audit governance',
                    ].map((perm) => (
                      <li key={perm} className="flex items-center gap-2">
                        <CheckCircle2 size={15} className="shrink-0 text-fg-success" aria-hidden />
                        <span>{perm}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            </div>
          )}

          {/* 3. SECURITY & ACCESS */}
          {tab === 'security' && (
            <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
              <div className="space-y-6 lg:col-span-2">
                <Card>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-subtle text-fg-brand">
                        <ShieldCheck size={20} aria-hidden />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-h3 text-fg">2-step verification (Email OTP)</h2>
                          <Badge tone={otpEnabled ? 'success' : 'warning'}>
                            {otpEnabled ? 'Enabled' : 'Disabled'}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-body-md text-fg-secondary">
                          Requires a 6-digit verification code sent to {me?.email || 'your work email'} whenever an administrator signs in.
                        </p>
                      </div>
                    </div>
                    <Switch
                      label="Require 2-step OTP on sign-in"
                      checked={otpEnabled}
                      onChange={(v) => {
                        A.updateSettings({ requireAdminOtp: v });
                        toast(v ? '2-step verification enabled' : '2-step verification disabled', 'neutral');
                      }}
                    />
                  </div>
                </Card>

                <Card>
                  <div className="border-b border-line pb-4">
                    <h2 className="text-h3 text-fg">Update password</h2>
                    <p className="mt-0.5 text-body-md text-fg-secondary">
                      Use a strong, unique password to protect administrative access.
                    </p>
                  </div>

                  <form onSubmit={handlePassword} noValidate className="mt-5">
                    <Stack gap="md">
                      {pwErr && (
                        <p className="rounded-md bg-tint-danger px-3.5 py-2.5 text-body-md text-fg-danger animate-fade-up" role="alert">
                          {pwErr}
                        </p>
                      )}
                      <PasswordInput
                        label="Current password"
                        value={curPw}
                        onChange={(v) => { setCurPw(v); setPwErr(undefined); }}
                        autoComplete="current-password"
                      />
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <PasswordInput
                            label="New password"
                            value={newPw}
                            onChange={(v) => { setNewPw(v); setPwErr(undefined); }}
                            autoComplete="new-password"
                          />
                          {newPw && (
                            <div className="mt-2 flex items-center gap-2">
                              <div className="flex flex-1 gap-1">
                                {[0, 1, 2, 3].map((i) => (
                                  <span
                                    key={i}
                                    className={cn(
                                      'h-1.5 flex-1 rounded-full transition-colors duration-200',
                                      i < strength ? (strength >= 3 ? 'bg-accent-green' : 'bg-accent-yellow') : 'bg-subtle',
                                    )}
                                  />
                                ))}
                              </div>
                              <span className="text-caption font-medium text-fg-secondary">{strengthLabel}</span>
                            </div>
                          )}
                        </div>
                        <PasswordInput
                          label="Confirm new password"
                          value={confirmPw}
                          onChange={(v) => { setConfirmPw(v); setPwErr(undefined); }}
                          autoComplete="new-password"
                        />
                      </div>
                      <div className="flex justify-end border-t border-line pt-4">
                        <Button type="submit">Update password</Button>
                      </div>
                    </Stack>
                  </form>
                </Card>
              </div>

              <Card className="h-fit">
                <h2 className="text-h3 text-fg">Password requirements</h2>
                <p className="mt-0.5 text-body-sm text-fg-secondary">
                  Meet all four guidelines for maximum account protection.
                </p>
                <ul className="mt-4 space-y-2.5 text-body-sm">
                  {pwRules.map((rule) => (
                    <li
                      key={rule.label}
                      className={cn(
                        'flex items-center gap-2 transition-colors',
                        rule.ok ? 'text-fg-success' : 'text-fg-secondary',
                      )}
                    >
                      <CheckCircle2
                        size={15}
                        className={rule.ok ? 'text-fg-success' : 'text-fg-tertiary'}
                        aria-hidden
                      />
                      <span>{rule.label}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          )}

          {/* 4. NOTIFICATIONS & REGIONAL */}
          {tab === 'preferences' && (
            <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
              <Card>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-h3 text-fg">Email alerts</h2>
                      <p className="mt-0.5 text-body-md text-fg-secondary">
                        Receive email notifications for pending assignment reviews, payment failures, and sign-in events.
                      </p>
                    </div>
                    <Switch
                      label="Email alerts"
                      checked={emailAlerts}
                      onChange={(v) => {
                        A.updateSettings({ emailNotifications: v });
                        toast(v ? 'Email alerts enabled' : 'Email alerts paused', 'neutral');
                      }}
                    />
                  </div>
                </Card>

                <Card>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-h3 text-fg">Regional formatting</h2>
                      <p className="mt-0.5 text-body-md text-fg-secondary">
                        Currency (NGN ₦), date format, and timezone are configured at the organization level.
                      </p>
                    </div>
                    <Link
                      to="/settings"
                      className="inline-flex shrink-0 items-center gap-1 text-label-md text-fg-brand hover:underline"
                    >
                      <Globe size={14} aria-hidden /> Settings
                    </Link>
                  </div>
                </Card>
            </div>
          )}

          {/* 5. SESSIONS & AUDIT */}
          {tab === 'activity' && (
            <Stack gap="lg">
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <h2 className="text-h3 text-fg">Active sessions & devices</h2>
                    <p className="mt-0.5 text-body-md text-fg-secondary">
                      Manage browsers and devices currently signed in to your administrator account.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => toast('All other sessions signed out', 'neutral')}
                  >
                    Sign out other sessions
                  </Button>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-subtle text-fg-brand">
                      <Laptop size={18} aria-hidden />
                    </span>
                    <div>
                      <p className="text-label-lg text-fg">{deviceLabel}</p>
                      <p className="text-caption text-fg-secondary">
                        {me?.email} · {otpEnabled ? 'Verified via Email OTP' : 'Password session'}
                      </p>
                    </div>
                  </div>
                  <Badge tone="success" dot>Current session</Badge>
                </div>
              </Card>

              <Card>
                <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <h2 className="text-h3 text-fg">Personal activity log</h2>
                    <p className="mt-0.5 text-body-md text-fg-secondary">
                      Recent administrative actions performed by {me?.name || 'you'}.
                    </p>
                  </div>
                  <Link
                    to="/audit"
                    className="text-label-md text-fg-brand hover:underline"
                  >
                    Full audit log
                  </Link>
                </div>

                {myActivity.length === 0 ? (
                  <div className="py-6">
                    <EmptyState
                      icon={ScrollText}
                      title="No recent activity"
                      description="Actions you perform across courses, students, and settings will appear here."
                    />
                  </div>
                ) : (
                  <ul className="mt-3 divide-y divide-line">
                    {myActivity.map((e) => {
                      const meta = describeAuditAction(e.action);
                      return (
                        <li key={e.id} className="flex items-center justify-between gap-4 py-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-label-lg text-fg">{meta.label}</p>
                              <Badge tone={meta.tone}>{e.detail || meta.group}</Badge>
                            </div>
                            <p className="truncate text-body-sm text-fg-secondary">{e.target}</p>
                          </div>
                          <span className="shrink-0 text-caption tabular-nums text-fg-tertiary">
                            {relativeDays(e.at)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            </Stack>
          )}
        </div>
      </Stack>
    </AdminPage>
  );
}
