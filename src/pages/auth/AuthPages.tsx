import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Building2, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { Button, Stack, TextInput, useToast } from '@/components/ui';
import AuthShell from '@/layouts/AuthShell';
import { useAuth } from '@/store/AuthContext';
import { ApiError } from '@/lib/http';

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

/* ------------------------------------------------------------------ */
export function Login() {
  const { user, login } = useAuth();
  const [params] = useSearchParams();
  const next = params.get('next');
  const navigate = useNavigate();
  const toast = useToast();

  const [organizationSlug, setOrganizationSlug] = useState('merp-services');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{
    organizationSlug?: string;
    email?: string;
    password?: string;
    form?: string;
  }>({});
  const [loading, setLoading] = useState(false);

  if (user && user.role !== 'STUDENT') return <Navigate to={next || '/'} replace />;

  const submitCredentials = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!organizationSlug.trim()) errs.organizationSlug = 'Enter your organization slug.';
    if (!emailOk(email)) errs.email = 'Enter a valid email address.';
    if (!password) errs.password = 'Enter your password.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setLoading(true);
    try {
      const profile = await login(organizationSlug.trim(), email.trim(), password);
      toast(`Welcome back, ${profile.fullName.split(' ')[0]}`);
      navigate(next || '/', { replace: true });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to sign in. Check your credentials.';
      setErrors({ form: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      badgeLabel="Authorized portal access"
      badgeIcon={ShieldCheck}
      title="Sign in to MERP Portal"
      subtitle="Authenticate with your organization workspace credentials."
    >
      <form onSubmit={(e) => void submitCredentials(e)} noValidate>
        <Stack gap="md">
          {errors.form && (
            <p className="rounded-md bg-tint-danger px-3.5 py-2.5 text-body-md text-fg-danger animate-fade-up" role="alert">
              {errors.form}
            </p>
          )}
          <TextInput
            label="Organization workspace"
            type="text"
            leadingIcon={Building2}
            value={organizationSlug}
            onChange={(e) => setOrganizationSlug(e.target.value)}
            error={errors.organizationSlug}
            placeholder="merp-services"
          />
          <TextInput
            label="Work email"
            type="email"
            autoComplete="email"
            leadingIcon={Mail}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
            placeholder="you@organization.com"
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
            Sign in
          </Button>
        </Stack>
      </form>
    </AuthShell>
  );
}

/* ------------------------------------------------------------------ */
export function ForgotPassword() {
  return (
    <AuthShell
      badgeLabel="Account recovery"
      badgeIcon={KeyRound}
      title="Password recovery"
      subtitle="For security, administrator password resets require Super Admin or organization owner verification."
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 text-caption font-medium text-fg-link hover:underline">
          <ArrowLeft size={13} aria-hidden /> Back to sign in
        </Link>
      }
    >
      <p className="text-body-sm text-fg-secondary">
        Contact your organization Super Admin to reset your credentials or rotate your account password from Profile &amp; Security once signed in.
      </p>
    </AuthShell>
  );
}
