import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Building2, Check, Eye, EyeOff, KeyRound, Lock, Mail, MailCheck, Phone, RotateCcw, Shield, ShieldAlert, ShieldCheck, User as UserIcon } from 'lucide-react';
import { Button, OTPInput, Select, Stack, TextInput, useToast } from '@/components/ui';
import AuthShell from '@/layouts/AuthShell';
import { useStore, type AdminLevel } from '@/store/AdminStore';
import { cn } from '@/lib/utils';

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

function PasswordField({
  label = 'Password',
  value,
  onChange,
  error,
  autoComplete = 'current-password',
  helper,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  autoComplete?: string;
  helper?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <TextInput
      label={label}
      type={show ? 'text' : 'password'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={error}
      helper={helper}
      leadingIcon={Lock}
      autoComplete={autoComplete}
      placeholder="••••••••"
      trailing={
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide password' : 'Show password'}
          className="flex text-icon-secondary transition hover:text-fg"
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      }
    />
  );
}

function Stepper({ step, labels }: { step: 1 | 2; labels: [string, string] }) {
  return (
    <div className="mb-5 flex items-center gap-2 text-caption" aria-label={`Step ${step} of 2`}>
      <div className="flex flex-1 items-center gap-2">
        <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold', step >= 1 ? 'bg-action-primary text-fg-onbrand' : 'bg-subtle text-fg-secondary')}>
          {step > 1 ? <Check size={12} strokeWidth={3} aria-hidden /> : '1'}
        </span>
        <span className={cn('truncate font-medium', step === 1 ? 'text-fg' : 'text-fg-secondary')}>{labels[0]}</span>
      </div>
      <span className={cn('h-px flex-1 transition-colors', step === 2 ? 'bg-action-primary' : 'bg-line')} aria-hidden />
      <div className="flex flex-1 items-center justify-end gap-2">
        <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold', step === 2 ? 'bg-action-primary text-fg-onbrand' : 'bg-subtle text-fg-secondary')}>
          2
        </span>
        <span className={cn('truncate font-medium', step === 2 ? 'text-fg' : 'text-fg-tertiary')}>{labels[1]}</span>
      </div>
    </div>
  );
}

const RULES = [
  { label: 'At least 8 characters', test: (pw: string) => pw.length >= 8 },
  { label: 'Upper & lowercase letters', test: (pw: string) => /[A-Z]/.test(pw) && /[a-z]/.test(pw) },
  { label: 'At least one number', test: (pw: string) => /\d/.test(pw) },
  { label: 'One special character', test: (pw: string) => /[^A-Za-z0-9]/.test(pw) },
];

function PasswordRequirements({ pw }: { pw: string }) {
  const passed = RULES.filter((r) => r.test(pw)).length;
  const label = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'][passed];
  return (
    <div className="mt-2.5 rounded-lg border border-line bg-surface/70 p-3" aria-live="polite">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex flex-1 gap-1">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-colors duration-200',
                i < passed ? (passed >= 3 ? 'bg-accent-green' : 'bg-accent-yellow') : 'bg-subtle',
              )}
            />
          ))}
        </div>
        <span className="text-caption font-medium text-fg-secondary">{pw ? label : 'Strength'}</span>
      </div>
      <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {RULES.map((r) => {
          const ok = r.test(pw);
          return (
            <li key={r.label} className={cn('flex items-center gap-1.5 text-caption transition-colors', ok ? 'text-fg-success' : 'text-fg-tertiary')}>
              <span className={cn('flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border', ok ? 'border-accent-green bg-tint-success' : 'border-line-strong')}>
                {ok && <Check size={9} strokeWidth={3} aria-hidden />}
              </span>
              <span>{r.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function Login() {
  const { state, login, verifyAdminOtp, resendAdminOtp, cancelOtp, user } = useStore();
  const [params] = useSearchParams();
  const next = params.get('next');
  const navigate = useNavigate();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);

  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string>();
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  if (user?.role === 'admin') return <Navigate to={next || '/'} replace />;

  const isOtpStep = !!state.pendingOtpEmail;

  const submitCredentials = (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!emailOk(email)) errs.email = 'Enter a valid email address.';
    if (!password) errs.password = 'Enter your password.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    setTimeout(() => {
      const r = login(email, password);
      setLoading(false);
      if (!r.ok) {
        setErrors({ form: r.error });
        return;
      }
      if (r.requiresOtp) {
        setOtp('');
        setOtpError(undefined);
        setCooldown(30);
        toast('Verification code sent to your email', 'neutral');
        return;
      }
      if (r.data) {
        toast(`Welcome back, ${r.data.name.split(' ')[0]}`);
        navigate(next || '/', { replace: true });
      }
    }, 250);
  };

  const submitOtp = (codeToCheck = otp) => {
    if (codeToCheck.trim().length !== 6) {
      setOtpError('Enter the 6-digit verification code.');
      return;
    }
    const r = verifyAdminOtp(codeToCheck);
    if (!r.ok) {
      setOtpError(r.error);
      return;
    }
    toast(`Welcome back, ${r.data!.name.split(' ')[0]}`);
    navigate(next || '/', { replace: true });
  };

  const fillCredentials = (tier: AdminLevel) => {
    if (tier === 'super_admin') {
      setEmail('superadmin@merp.academy');
      setPassword('super1234');
    } else {
      setEmail('admin@merp.academy');
      setPassword('admin1234');
    }
    setErrors({});
  };

  return (
    <AuthShell
      badgeLabel={isOtpStep ? '2-step verification' : 'Authorized team access'}
      badgeIcon={ShieldCheck}
      title={isOtpStep ? 'Enter verification code' : 'Welcome back'}
      subtitle={
        isOtpStep ? (
          <>We sent a 6-digit security code to <span className="font-medium text-fg">{state.pendingOtpEmail}</span>.</>
        ) : (
          'Sign in to manage courses, students, and academy operations.'
        )
      }
      footer={
        isOtpStep ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-caption">
            <button
              type="button"
              onClick={() => { cancelOtp(); setOtp(''); setOtpError(undefined); }}
              className="inline-flex items-center gap-1.5 font-medium text-fg-link hover:underline"
            >
              <ArrowLeft size={13} aria-hidden /> Use another account
            </button>
            <button
              type="button"
              onClick={() => { setOtp('123456'); setOtpError(undefined); }}
              className="font-medium text-fg-secondary hover:text-fg"
            >
              Test code: 123456
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-caption">
            <span className="text-fg-secondary">
              Need access?{' '}
              <Link to="/signup" className="font-medium text-fg-link hover:underline">
                Create admin account
              </Link>
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-fg-tertiary">Quick fill:</span>
              <button
                type="button"
                onClick={() => fillCredentials('admin')}
                className="rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-fg-secondary transition hover:border-line-focus/40 hover:text-fg"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => fillCredentials('super_admin')}
                className="rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-fg-brand transition hover:border-line-focus/40"
              >
                Super Admin
              </button>
            </div>
          </div>
        )
      }
    >
      <Stepper step={isOtpStep ? 2 : 1} labels={['Credentials', 'Verification code']} />

      {isOtpStep ? (
        <form
          onSubmit={(e) => { e.preventDefault(); submitOtp(); }}
          noValidate
          className="animate-fade-up"
        >
          <Stack gap="md">
            <div>
              <OTPInput
                value={otp}
                error={!!otpError}
                onChange={(v) => {
                  setOtp(v);
                  setOtpError(undefined);
                  if (v.length === 6) submitOtp(v);
                }}
              />
              {otpError && (
                <p className="mt-2 text-caption text-fg-danger" role="alert">
                  {otpError}
                </p>
              )}
            </div>

            <Button type="submit" size="large" fullWidth>
              Verify & sign in
            </Button>

            <div className="flex items-center justify-between gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="small"
                icon={RotateCcw}
                disabled={cooldown > 0}
                onClick={() => {
                  resendAdminOtp();
                  setCooldown(30);
                  toast('New verification code sent', 'neutral');
                }}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              </Button>
              <span className="text-caption text-fg-tertiary">Expires in 10 min</span>
            </div>
          </Stack>
        </form>
      ) : (
        <form onSubmit={submitCredentials} noValidate>
          <Stack gap="md">
            {errors.form && (
              <p className="rounded-md bg-tint-danger px-3.5 py-2.5 text-body-md text-fg-danger animate-fade-up" role="alert">
                {errors.form}
              </p>
            )}
            <TextInput
              label="Work email"
              type="email"
              autoComplete="email"
              leadingIcon={Mail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              placeholder="admin@merp.academy"
            />
            <div>
              <PasswordField value={password} onChange={setPassword} error={errors.password} />
              <div className="mt-2 text-right">
                <Link to="/forgot-password" className="text-label-md text-fg-link transition hover:underline">
                  Forgot password?
                </Link>
              </div>
            </div>
            <Button type="submit" size="large" fullWidth loading={loading}>
              Continue
            </Button>
          </Stack>
        </form>
      )}
    </AuthShell>
  );
}

/* ------------------------------------------------------------------ */
export function SignUp() {
  const { registerAdmin, user } = useStore();
  const navigate = useNavigate();
  const toast = useToast();

  const [adminLevel, setAdminLevel] = useState<AdminLevel>('admin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('Academy Operations');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authCode, setAuthCode] = useState('');
  const [err, setErr] = useState<string>();
  const [loading, setLoading] = useState(false);

  if (user?.role === 'admin') return <Navigate to="/" replace />;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setErr('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErr('Passwords do not match.');
      return;
    }
    setLoading(true);
    window.setTimeout(() => {
      const r = registerAdmin({
        name,
        email,
        phone,
        department,
        password,
        adminLevel,
        authCode,
      });
      setLoading(false);
      if (!r.ok) {
        setErr(r.error);
        return;
      }
      if (r.requiresOtp) {
        toast('Account created — enter the 6-digit verification code', 'neutral');
        navigate('/login', { replace: true });
        return;
      }
      toast(`Welcome to MERP Academy, ${name.split(' ')[0]}`);
      navigate('/', { replace: true });
    }, 250);
  };

  return (
    <AuthShell
      size="lg"
      badgeLabel="Administrator onboarding"
      badgeIcon={ShieldCheck}
      title="Create admin account"
      subtitle="Register as an Academy Administrator or Super Administrator with full governance oversight."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-caption">
          <span className="text-fg-secondary">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-fg-link hover:underline">
              Sign in
            </Link>
          </span>
          <span className="text-fg-tertiary">Protected by 2-step OTP</span>
        </div>
      }
    >
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="md">
          {err && (
            <p className="rounded-md bg-tint-danger px-3.5 py-2.5 text-body-md text-fg-danger animate-fade-up" role="alert">
              {err}
            </p>
          )}

          {/* Role Tier Selector */}
          <div>
            <p className="mb-2 text-label-md text-fg">Access tier</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {[
                { id: 'admin' as const, title: 'Administrator', desc: 'Courses, learners & reviews', icon: UserIcon },
                { id: 'super_admin' as const, title: 'Super Admin', desc: 'Full governance & oversight', icon: Shield },
              ].map(({ id, title, desc, icon: Icon }) => {
                const active = adminLevel === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => { setAdminLevel(id); setErr(undefined); }}
                    className={cn(
                      'flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all',
                      active ? 'border-line-focus bg-brand-subtle shadow-xs' : 'border-line bg-surface/50 hover:border-line-strong',
                    )}
                  >
                    <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', active ? 'bg-action-primary text-fg-onbrand' : 'bg-subtle text-icon-secondary')}>
                      <Icon size={15} aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="text-label-md text-fg">{title}</p>
                      <p className="text-[11px] leading-tight text-fg-secondary">{desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <TextInput
              label="Full name"
              leadingIcon={UserIcon}
              value={name}
              onChange={(e) => { setName(e.target.value); setErr(undefined); }}
              placeholder="e.g. Chidi Nwankwo"
            />
            <TextInput
              label="Work email"
              type="email"
              leadingIcon={Mail}
              value={email}
              onChange={(e) => { setEmail(e.target.value); setErr(undefined); }}
              placeholder="name@merp.academy"
            />
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <TextInput
              label="Phone number"
              optional
              leadingIcon={Phone}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+234 800 000 0000"
            />
            <Select
              label="Department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              options={[
                { value: 'Academy Operations', label: 'Academy Operations' },
                { value: 'Executive Governance', label: 'Executive Governance' },
                { value: 'Curriculum & Mentorship', label: 'Curriculum & Mentorship' },
                { value: 'Corporate Partnerships', label: 'Corporate Partnerships' },
              ]}
            />
          </div>

          {adminLevel === 'super_admin' && (
            <TextInput
              label="Super Admin authorization code"
              leadingIcon={Building2}
              value={authCode}
              onChange={(e) => { setAuthCode(e.target.value); setErr(undefined); }}
              placeholder="MERP-SUPER-2026"
              helper="Issued by the organization owner (prefix MERP-)."
            />
          )}

          <div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <PasswordField
                label="Password"
                value={password}
                onChange={(v) => { setPassword(v); setErr(undefined); }}
                autoComplete="new-password"
              />
              <PasswordField
                label="Confirm password"
                value={confirmPassword}
                onChange={(v) => { setConfirmPassword(v); setErr(undefined); }}
                autoComplete="new-password"
                error={confirmPassword && password !== confirmPassword ? 'Passwords do not match' : undefined}
              />
            </div>
            <PasswordRequirements pw={password} />
          </div>

          <Button type="submit" size="large" fullWidth loading={loading}>
            {adminLevel === 'super_admin' ? 'Create Super Admin account' : 'Create Administrator account'}
          </Button>
        </Stack>
      </form>
    </AuthShell>
  );
}

/* ------------------------------------------------------------------ */
export function ForgotPassword() {
  const { requestReset } = useStore();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!emailOk(email)) {
      setError('Enter a valid work email address.');
      return;
    }
    requestReset(email);
    setSent(true);
    setCooldown(30);
  };

  const resend = () => {
    requestReset(email);
    setCooldown(30);
    toast('Reset link sent again', 'neutral');
  };

  return (
    <AuthShell
      badgeLabel={sent ? 'Recovery link sent' : 'Account recovery'}
      badgeIcon={sent ? MailCheck : KeyRound}
      title={sent ? 'Check your inbox' : 'Reset your password'}
      subtitle={
        sent ? (
          <>We sent a secure password reset link to <span className="font-medium text-fg">{email}</span>. Links expire in 15 minutes.</>
        ) : (
          'Enter the work email associated with your administrator account and we’ll send a recovery link.'
        )
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-caption">
          <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-fg-link transition hover:underline">
            <ArrowLeft size={13} aria-hidden /> Back to sign in
          </Link>
          <span className="text-fg-tertiary">Need help? Contact your academy owner</span>
        </div>
      }
    >
      <Stepper step={1} labels={['Verify email', 'New password']} />

      {sent ? (
        <Stack gap="md" className="animate-fade-up">
          <div className="flex items-start gap-3 rounded-lg border border-line bg-surface p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tint-success text-fg-success">
              <MailCheck size={20} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-label-lg text-fg">Email dispatched</p>
              <p className="mt-0.5 text-caption text-fg-secondary">
                Check your spam or junk folder if you don’t see it within a couple of minutes.
              </p>
            </div>
          </div>

          <Button to="/reset-password" size="large" fullWidth>
            Continue to password reset
          </Button>

          <div className="flex items-center justify-between gap-2 pt-1">
            <Button type="button" variant="ghost" size="small" icon={RotateCcw} disabled={cooldown > 0} onClick={resend}>
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend email'}
            </Button>
            <button type="button" onClick={() => setSent(false)} className="text-caption font-medium text-fg-secondary transition hover:text-fg">
              Use another email
            </button>
          </div>
        </Stack>
      ) : (
        <form onSubmit={submit} noValidate>
          <Stack gap="md">
            <TextInput
              label="Work email"
              type="email"
              autoComplete="email"
              leadingIcon={Mail}
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(undefined); }}
              error={error}
              placeholder="admin@merp.academy"
              helper="Only active administrator accounts can reset passwords here."
            />
            <Button type="submit" size="large" fullWidth>
              Send recovery link
            </Button>
          </Stack>
        </form>
      )}
    </AuthShell>
  );
}

/* ------------------------------------------------------------------ */
export function ResetPassword() {
  const { resetPassword, state } = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ pw?: string; confirm?: string; form?: string }>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (pw.length < 8) errs.pw = 'Use at least 8 characters.';
    if (confirm !== pw) errs.confirm = 'Passwords don’t match.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const r = resetPassword(pw);
    if (!r.ok) {
      setErrors({ form: r.error });
      return;
    }
    toast('Password updated — sign in with your new password');
    navigate('/login', { replace: true });
  };

  return (
    <AuthShell
      badgeLabel="Account recovery"
      badgeIcon={KeyRound}
      title="Create a new password"
      subtitle={
        state.resetEmail ? (
          <>Choose a strong password for <span className="font-medium text-fg">{state.resetEmail}</span>.</>
        ) : (
          'Choose a strong, unique password for your administrator account.'
        )
      }
      footer={
        <div className="flex items-center justify-between gap-2 text-caption">
          <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-fg-link transition hover:underline">
            <ArrowLeft size={13} aria-hidden /> Back to sign in
          </Link>
          <Link to="/forgot-password" className="text-fg-secondary transition hover:text-fg">
            Request new link
          </Link>
        </div>
      }
    >
      <Stepper step={2} labels={['Verify email', 'New password']} />

      {!state.resetEmail ? (
        <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 animate-fade-up">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tint-danger text-fg-danger">
              <ShieldAlert size={18} aria-hidden />
            </span>
            <div>
              <p className="text-label-lg text-fg">Recovery link expired</p>
              <p className="mt-0.5 text-caption text-fg-secondary">
                For your security, password reset links are single-use and expire quickly. Request a fresh link to continue.
              </p>
            </div>
          </div>
          <Button to="/forgot-password" fullWidth>Request a new recovery link</Button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <Stack gap="md">
            {errors.form && (
              <p className="rounded-md bg-tint-danger px-3.5 py-2.5 text-body-md text-fg-danger animate-fade-up" role="alert">
                {errors.form}
              </p>
            )}
            <div>
              <PasswordField label="New password" value={pw} onChange={setPw} error={errors.pw} autoComplete="new-password" />
              <PasswordRequirements pw={pw} />
            </div>
            <PasswordField label="Confirm new password" value={confirm} onChange={setConfirm} error={errors.confirm} autoComplete="new-password" />
            <Button type="submit" size="large" fullWidth>
              Update password
            </Button>
          </Stack>
        </form>
      )}
    </AuthShell>
  );
}
