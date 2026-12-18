import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { Badge, Button, Stack, TextInput, useToast } from '@/components/ui';
import AuthShell from '@/layouts/AuthShell';
import { ApiError } from '@/lib/http';
import { getRolePolicy, isPortalRole, listPermissions } from '@/lib/rbac';
import { isValidEmail, sanitizeEmail, sanitizeText } from '@/lib/security';
import { cn } from '@/lib/utils';
import { useAuth } from '@/store/AuthContext';

type SignupRole = 'INSTRUCTOR' | 'ORG_ADMIN';

const ROLE_CARDS: Array<{
  role: SignupRole;
  title: string;
  tagline: string;
  icon: typeof BookOpen;
  highlights: string[];
}> = [
  {
    role: 'INSTRUCTOR',
    title: 'Instructor Studio',
    tagline: 'Author courses, upload learning videos, and grade learner assessments.',
    icon: BookOpen,
    highlights: [
      'Course & video/module authoring',
      'AI-assisted assessment & rubric grading',
      'Learner engagement & nudge campaigns',
    ],
  },
  {
    role: 'ORG_ADMIN',
    title: 'Organization Admin',
    tagline: 'Run your organization account, KYC verifications, and commerce.',
    icon: Building2,
    highlights: [
      'KYC identity inspection & learner management',
      'Revenue, orders & coupon management',
      'Certificates, courses & automation workflows',
    ],
  },
];

function passwordStrength(pw: string): { score: number; label: string; tone: string } {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score, label: 'Weak', tone: 'bg-danger' };
  if (score === 2) return { score, label: 'Fair', tone: 'bg-warning' };
  if (score === 3) return { score, label: 'Good', tone: 'bg-brand' };
  return { score, label: 'Strong', tone: 'bg-success' };
}

export function RegisterWizard() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [role, setRole] = useState<SignupRole>('INSTRUCTOR');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState<{
    fullName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
    form?: string;
  }>({});
  const [loading, setLoading] = useState(false);

  if (user && isPortalRole(user.role)) return <Navigate to="/" replace />;

  const policy = getRolePolicy(role);
  const strength = passwordStrength(password);
  const rolePermissions = listPermissions(role);

  const validateStep2 = (): boolean => {
    const errs: typeof errors = {};
    if (sanitizeText(fullName, 120).length < 2) errs.fullName = 'Enter your full name (at least 2 characters).';
    if (!isValidEmail(sanitizeEmail(email))) errs.email = 'Enter a valid work email address.';
    if (password.length < 8) errs.password = 'Use at least 8 characters.';
    if (confirmPassword !== password) errs.confirmPassword = 'Passwords do not match.';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateStep2()) {
      setStep(2);
      return;
    }
    setLoading(true);
    setErrors({});
    try {
      await register({
        fullName: sanitizeText(fullName, 120),
        email: sanitizeEmail(email),
        password,
        role,
      });
      toast('Account created and queued for Super Admin approval');
      navigate('/', { replace: true });
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : 'Registration failed.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      badgeLabel={`Step ${step} of 3 · ${policy.label} Onboarding`}
      badgeIcon={UserPlus}
      title={
        step === 1
          ? 'Choose your workspace role'
          : step === 2
            ? 'Create your identity'
            : 'Review & request access'
      }
      subtitle={
        step === 1
          ? 'Each role unlocks a tailored workspace. All portal accounts are vetted by a Super Admin.'
          : step === 2
            ? 'Use your work email and a strong password to secure your portal account.'
            : 'Confirm your details before submitting your account to the Super Admin vetting queue.'
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-caption">
          <span className="text-fg-secondary">Already have an account?</span>
          <Link to="/login" className="font-medium text-fg-link hover:underline">
            Sign in
          </Link>
        </div>
      }
    >
      {/* Progress Indicator */}
      <div className="mb-5 grid grid-cols-3 gap-2" aria-label="Onboarding steps">
        {[
          { num: 1, label: 'Role' },
          { num: 2, label: 'Credentials' },
          { num: 3, label: 'Review' },
        ].map((item) => (
          <div key={item.num} className="space-y-1">
            <div
              className={cn(
                'h-1.5 rounded-full transition-colors',
                step >= item.num ? 'bg-brand' : 'bg-surface-hover',
              )}
            />
            <p
              className={cn(
                'text-[11px] font-medium',
                step === item.num ? 'text-fg' : 'text-fg-tertiary',
              )}
            >
              {item.num}. {item.label}
            </p>
          </div>
        ))}
      </div>

      {step === 1 && (
        <Stack gap="md">
          <div className="space-y-3" role="radiogroup" aria-label="Portal role">
            {ROLE_CARDS.map((card) => {
              const Icon = card.icon;
              const selected = role === card.role;
              return (
                <button
                  key={card.role}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setRole(card.role)}
                  className={cn(
                    'w-full rounded-xl border p-4 text-left transition',
                    selected
                      ? 'border-[var(--color-border-focus)] bg-brand-subtle/40 ring-1 ring-[var(--color-border-focus)]'
                      : 'border-line bg-canvas hover:bg-surface',
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                          selected ? 'bg-brand text-white' : 'bg-surface text-fg-brand',
                        )}
                      >
                        <Icon size={18} />
                      </span>
                      <div>
                        <p className="text-label-lg text-fg">{card.title}</p>
                        <p className="mt-0.5 text-caption text-fg-secondary">{card.tagline}</p>
                      </div>
                    </div>
                    {selected && <CheckCircle2 size={18} className="shrink-0 text-fg-brand" />}
                  </div>
                  <ul className="mt-3 space-y-1 border-t border-line/60 pt-2.5 text-caption text-fg-secondary">
                    {card.highlights.map((item) => (
                      <li key={item} className="flex items-center gap-1.5">
                        <span className="h-1 w-1 rounded-full bg-brand" aria-hidden />
                        {item}
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>
          <Button size="large" fullWidth icon={ArrowRight} onClick={() => setStep(2)}>
            Continue as {policy.label}
          </Button>
        </Stack>
      )}

      {step === 2 && (
        <Stack gap="md">
          <TextInput
            label="Full name"
            type="text"
            leadingIcon={User}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            error={errors.fullName}
            placeholder="Ada Lovelace"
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
            <TextInput
              label="Password"
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              leadingIcon={Lock}
              autoComplete="new-password"
              placeholder="••••••••"
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="flex text-icon-secondary transition hover:text-fg"
                >
                  {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              }
            />
            {password.length > 0 && (
              <div className="mt-2 space-y-1">
                <div className="grid grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((idx) => (
                    <span
                      key={idx}
                      className={cn(
                        'h-1 rounded-full transition-colors',
                        strength.score >= idx ? strength.tone : 'bg-surface-hover',
                      )}
                    />
                  ))}
                </div>
                <p className="text-[11px] text-fg-tertiary">
                  Password strength: <span className="font-medium text-fg-secondary">{strength.label}</span>
                </p>
              </div>
            )}
          </div>
          <TextInput
            label="Confirm password"
            type={showPw ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={errors.confirmPassword}
            leadingIcon={Lock}
            autoComplete="new-password"
            placeholder="••••••••"
          />
          <div className="flex gap-2 pt-1">
            <Button type="button" variant="secondary" icon={ArrowLeft} onClick={() => setStep(1)}>
              Back
            </Button>
            <Button
              type="button"
              fullWidth
              icon={ArrowRight}
              onClick={() => {
                if (validateStep2()) setStep(3);
              }}
            >
              Review account
            </Button>
          </div>
        </Stack>
      )}

      {step === 3 && (
        <form onSubmit={(e) => void handleSubmit(e)} noValidate>
          <Stack gap="md">
            {errors.form && (
              <p className="rounded-md bg-tint-danger px-3.5 py-2.5 text-body-md text-fg-danger animate-fade-up" role="alert">
                {errors.form}
              </p>
            )}

            <div className="space-y-3 rounded-xl border border-line bg-surface p-4 text-body-sm">
              <div className="flex items-center justify-between">
                <span className="text-fg-secondary">Workspace Role</span>
                <Badge tone={policy.badgeTone}>{policy.label}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-fg-secondary">Full Name</span>
                <span className="font-medium text-fg">{fullName.trim()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-fg-secondary">Work Email</span>
                <span className="font-medium text-fg">{email.trim()}</span>
              </div>
              <div className="border-t border-line pt-2.5">
                <p className="mb-1.5 text-caption font-medium text-fg-secondary">
                  Capabilities unlocked after approval ({rolePermissions.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {rolePermissions.map((perm) => (
                    <Badge key={perm} tone="neutral" className="font-mono text-[11px]">
                      {perm}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-line bg-brand-subtle/30 p-3.5 text-caption text-fg-secondary">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-fg-brand" />
              <span>
                Your account will be created immediately and placed in the Super Admin vetting queue for Four-Eyes verification.
              </span>
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="secondary" icon={ArrowLeft} onClick={() => setStep(2)}>
                Back
              </Button>
              <Button type="submit" fullWidth loading={loading}>
                Create {policy.label} Account
              </Button>
            </div>
          </Stack>
        </form>
      )}
    </AuthShell>
  );
}
