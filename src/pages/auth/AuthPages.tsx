import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, Eye, EyeOff, KeyRound, Lock, Mail, MailCheck, RotateCcw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Button, OTPInput, Stack, TextInput, useToast } from '@/components/ui';
import AuthShell from '@/layouts/AuthShell';
import { useStore } from '@/store/AdminStore';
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

  const fillAdmin = () => {
    setEmail('admin@merp.academy');
    setPassword('admin1234');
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
              Sample code: 123456
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-caption">
            <span className="text-fg-tertiary">Previewing with sample data</span>
            <button type="button" onClick={fillAdmin} className="font-medium text-fg-link transition hover:underline">
              Use sample admin login
            </button>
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
