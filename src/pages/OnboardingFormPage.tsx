import { useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle, Building2, CheckCircle2, Lock, Mail, Phone, ShieldCheck, User as UserIcon,
} from 'lucide-react';
import {
  Badge, Button, Card, Checkbox, Logo, Select, Stack, TextArea, TextInput, ThemeToggle,
} from '@/components/ui';
import { useStore } from '@/store/AdminStore';
import { verifyOnboardingToken } from '@/lib/security';
import { cn } from '@/lib/utils';
import type { OnboardingKind } from '@/store/types';

export default function OnboardingFormPage() {
  const { token } = useParams();
  const store = useStore();

  const tokenCheck = useMemo(() => {
    if (!token) return { valid: true, expired: false as const, kind: undefined };
    const res = verifyOnboardingToken(token);
    return { valid: res.valid, expired: res.expired, kind: res.payload?.kind };
  }, [token]);

  const [kind, setKind] = useState<OnboardingKind>(tokenCheck.kind || 'corporate');
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('Technology & Software');
  const [registrationId, setRegistrationId] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactRole, setContactRole] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [seats, setSeats] = useState(10);
  const [cohort, setCohort] = useState('January 2027 Cohort');
  const [courseIds, setCourseIds] = useState<string[]>(() =>
    store.state.courses.filter((c) => c.status === 'published').slice(0, 1).map((c) => c.id),
  );
  const [notes, setNotes] = useState('');
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState<string>();
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const publishedCourses = store.state.courses.filter((c) => c.status === 'published');

  const toggleCourse = (id: string) => {
    setCourseIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = store.submitCompanyOnboarding({
      kind,
      name: kind === 'corporate' ? name : contactName,
      industry,
      registrationId: kind === 'corporate' ? registrationId : undefined,
      contactName,
      contactRole: kind === 'corporate' ? contactRole : 'Individual Applicant',
      email,
      phone,
      seatsRequested: kind === 'corporate' ? seats : 1,
      courseIds,
      preferredCohort: cohort,
      notes,
      inviteToken: token,
      consentAccepted: consent,
    });
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    setErr(undefined);
    setSubmittedRef(res.data?.referenceCode || 'MERP-ONB');
  };

  return (
    <div className="min-h-screen bg-canvas text-fg">
      {/* Clean Branded Header */}
      <header className="border-b border-line bg-surface/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo to="/onboard" />
            <Badge tone="brand" icon={ShieldCheck}>Protected Intake</Badge>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle variant="icon" />
            <Link to="/login" className="text-caption font-medium text-fg-secondary hover:text-fg">
              Admin sign in
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        {token && !tokenCheck.valid ? (
          <Card className="mx-auto max-w-lg text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-tint-danger text-fg-danger">
              <Lock size={22} aria-hidden />
            </div>
            <h1 className="mt-4 text-h2 text-fg">
              {tokenCheck.expired ? 'Onboarding link expired' : 'Invalid onboarding link'}
            </h1>
            <p className="mt-2 text-body-md text-fg-secondary">
              For data security, onboarding links are signed and time-limited. Request a fresh link from your MERP Academy administrator or use the standard intake form.
            </p>
            <div className="mt-5 flex justify-center">
              <Button to="/onboard">Open standard onboarding form</Button>
            </div>
          </Card>
        ) : submittedRef ? (
          <Card className="mx-auto max-w-xl animate-fade-up text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-tint-success text-fg-success">
              <CheckCircle2 size={28} aria-hidden />
            </div>
            <h1 className="mt-4 text-h2 text-fg">Onboarding request received</h1>
            <p className="mt-2 text-body-md text-fg-secondary">
              Thank you, <strong className="text-fg">{contactName}</strong>. Your protected submission has been transmitted to our administration team for review.
            </p>
            <div className="mt-5 rounded-xl border border-line bg-surface px-4 py-3">
              <p className="text-caption text-fg-tertiary">Reference Code</p>
              <p className="mt-0.5 text-h3 tabular text-fg-brand">{submittedRef}</p>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button variant="secondary" onClick={() => setSubmittedRef(null)}>
                Submit another request
              </Button>
              <Button to="/login">Go to Admin Portal</Button>
            </div>
          </Card>
        ) : (
          <Stack gap="lg" className="animate-fade-up">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="success" icon={Lock}>TLS & Input Sanitized</Badge>
                <Badge tone="neutral">NDPR Compliant</Badge>
              </div>
              <h1 className="mt-3 text-h1 text-fg">MERP Academy Onboarding</h1>
              <p className="mt-1 text-body-md text-fg-secondary">
                Register your organization or apply individually for hands-on, mentor-reviewed programs.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <Stack gap="lg">
                {/* Applicant Type */}
                <Card>
                  <h2 className="text-h3 text-fg">1. Registration type</h2>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {[
                      { id: 'corporate' as const, title: 'Corporate / Organization', desc: 'Register a company team or partner cohort', icon: Building2 },
                      { id: 'individual' as const, title: 'Individual / Executive', desc: 'Apply directly for personal upskilling', icon: UserIcon },
                    ].map(({ id, title, desc, icon: Icon }) => {
                      const active = kind === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setKind(id)}
                          className={cn(
                            'flex items-start gap-3 rounded-xl border p-4 text-left transition-all',
                            active ? 'border-line-focus bg-brand-subtle shadow-xs' : 'border-line bg-surface/50 hover:border-line-strong',
                          )}
                        >
                          <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', active ? 'bg-action-primary text-fg-onbrand' : 'bg-subtle text-icon-secondary')}>
                            <Icon size={18} aria-hidden />
                          </span>
                          <div>
                            <p className="text-label-lg text-fg">{title}</p>
                            <p className="text-caption text-fg-secondary">{desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </Card>

                {/* Organization / Contact Details */}
                <Card>
                  <h2 className="text-h3 text-fg">2. {kind === 'corporate' ? 'Organization & contact details' : 'Personal & contact details'}</h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {kind === 'corporate' && (
                      <>
                        <TextInput
                          label="Company / Organization name"
                          leadingIcon={Building2}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. Acme Technologies Ltd"
                        />
                        <TextInput
                          label="Registration / RC number"
                          optional
                          value={registrationId}
                          onChange={(e) => setRegistrationId(e.target.value)}
                          placeholder="e.g. RC-1234567"
                        />
                      </>
                    )}
                    <TextInput
                      label={kind === 'corporate' ? 'Primary contact name' : 'Full name'}
                      leadingIcon={UserIcon}
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="e.g. Amaka Obi"
                    />
                    {kind === 'corporate' && (
                      <TextInput
                        label="Role / Job title"
                        value={contactRole}
                        onChange={(e) => setContactRole(e.target.value)}
                        placeholder="e.g. People Operations Lead"
                      />
                    )}
                    <TextInput
                      label="Work email"
                      type="email"
                      leadingIcon={Mail}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                    />
                    <TextInput
                      label="Phone number"
                      leadingIcon={Phone}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+234 800 000 0000"
                    />
                    <Select
                      label="Industry"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      options={[
                        { value: 'Technology & Software', label: 'Technology & Software' },
                        { value: 'Fintech & Banking', label: 'Fintech & Banking' },
                        { value: 'Consulting & Services', label: 'Consulting & Services' },
                        { value: 'Healthcare & Education', label: 'Healthcare & Education' },
                        { value: 'Retail & E-commerce', label: 'Retail & E-commerce' },
                      ]}
                    />
                    {kind === 'corporate' && (
                      <TextInput
                        label="Team seats requested"
                        type="number"
                        min={1}
                        max={5000}
                        value={seats}
                        onChange={(e) => setSeats(Number(e.target.value))}
                      />
                    )}
                  </div>
                </Card>

                {/* Program Selection */}
                <Card>
                  <h2 className="text-h3 text-fg">3. Training programs & cohort</h2>
                  <p className="mt-0.5 text-caption text-fg-secondary">Select one or more programs for this onboarding request.</p>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {publishedCourses.map((course) => {
                      const checked = courseIds.includes(course.id);
                      return (
                        <Checkbox
                          key={course.id}
                          label={course.title}
                          description={`${course.category} · ${course.durationWeeks} weeks`}
                          checked={checked}
                          onChange={() => toggleCourse(course.id)}
                        />
                      );
                    })}
                  </div>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Select
                      label="Preferred start cohort"
                      value={cohort}
                      onChange={(e) => setCohort(e.target.value)}
                      options={[
                        { value: 'January 2027 Cohort', label: 'January 2027 Cohort' },
                        { value: 'February 2027 Cohort', label: 'February 2027 Cohort' },
                        { value: 'Immediate Self-Paced', label: 'Immediate Self-Paced' },
                      ]}
                    />
                  </div>
                  <div className="mt-4">
                    <TextArea
                      label="Training goals or notes"
                      optional
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Share any custom curriculum requirements or team goals..."
                    />
                  </div>
                </Card>

                {/* Consent & Submit */}
                <Card>
                  {err && (
                    <p className="mb-4 flex items-center gap-2 rounded-lg bg-tint-danger px-3.5 py-2.5 text-body-sm text-fg-danger" role="alert">
                      <AlertCircle size={15} aria-hidden />
                      {err}
                    </p>
                  )}
                  <Checkbox
                    label="Data protection & confidentiality consent"
                    description="I confirm that the details provided are accurate and consent to MERP Academy securely processing this submission for onboarding and training administration."
                    checked={consent}
                    onChange={setConsent}
                  />
                  <div className="mt-5 flex justify-end border-t border-line pt-4">
                    <Button type="submit" icon={ShieldCheck}>
                      Submit secure onboarding
                    </Button>
                  </div>
                </Card>
              </Stack>
            </form>
          </Stack>
        )}
      </main>
    </div>
  );
}
