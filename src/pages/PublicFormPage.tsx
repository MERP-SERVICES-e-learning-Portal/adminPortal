import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { Button, Card, EmptyState, PageSkeleton, Select, TextInput, useToast } from '@/components/ui';
import { backendApi } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

export default function PublicFormPage() {
  const { slug = '' } = useParams();
  const toast = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [submitted, setSubmitted] = useState(false);

  const { data: form, isLoading, isError } = useQuery({
    queryKey: ['public-form', slug],
    queryFn: () => backendApi.forms.getPublic(slug),
    enabled: Boolean(slug),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      backendApi.forms.submitPublic(slug, {
        submitterName: name.trim(),
        submitterEmail: email.trim(),
        answers,
      }),
    onSuccess: () => setSubmitted(true),
    onError: (err) => toast(err instanceof ApiError ? err.message : 'Submission failed', 'danger'),
  });

  if (isLoading) return <div className="mx-auto max-w-xl p-6"><PageSkeleton /></div>;
  if (isError || !form) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <EmptyState title="Form not found" description="This registration form is unavailable or unpublished." />
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <Card className="space-y-3 p-6 text-center">
          <CheckCircle2 size={36} className="mx-auto text-accent-green" />
          <h1 className="text-title-md font-semibold text-fg">Registration Received</h1>
          <p className="text-body-sm text-fg-secondary">
            Thank you, <strong>{name}</strong>. A confirmation email has been sent to <strong>{email}</strong>.
          </p>
        </Card>
      </div>
    );
  }

  const fields = Array.isArray(form.fieldsJson) ? form.fieldsJson : [];

  return (
    <div className="mx-auto max-w-xl p-6">
      <Card className="space-y-5 p-6">
        <div>
          <div className="text-caption font-semibold uppercase tracking-wide text-accent-blue">
            {form.organization?.name || 'MERP Academy'} · {form.type}
          </div>
          <h1 className="mt-1 text-title-lg font-semibold text-fg">{form.title}</h1>
          {form.description && <p className="mt-1 text-body-sm text-fg-secondary">{form.description}</p>}
        </div>

        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            submitMutation.mutate();
          }}
          className="space-y-4"
        >
          <TextInput label="Full Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <TextInput label="Email Address" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />

          {fields.map((field) => {
            if (field.type === 'textarea') {
              return (
                <div key={field.id} className="space-y-1">
                  <label className="block text-caption font-medium text-fg-secondary">
                    {field.label}{field.required ? ' *' : ''}
                  </label>
                  <textarea
                    rows={3}
                    required={Boolean(field.required)}
                    className="w-full rounded-lg border border-line bg-surface p-3 text-body-sm text-fg"
                    value={String(answers[field.id] ?? '')}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))}
                  />
                </div>
              );
            }
            if (field.type === 'checkbox') {
              return (
                <label key={field.id} className="flex items-center gap-2 text-body-sm text-fg">
                  <input
                    type="checkbox"
                    required={Boolean(field.required)}
                    checked={Boolean(answers[field.id])}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [field.id]: e.target.checked }))}
                  />
                  <span>{field.label}{field.required ? ' *' : ''}</span>
                </label>
              );
            }
            if (field.type === 'select') {
              const opts = field.options ?? [];
              const isRatingScale =
                opts.length === 5 && opts.every((o, i) => o.startsWith(`${i + 1} -`));
              if (isRatingScale) {
                return (
                  <div key={field.id} className="space-y-1.5">
                    <label className="block text-label-md text-fg">
                      {field.label}{field.required ? ' *' : ''}
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      {opts.map((opt, idx) => {
                        const selected = answers[field.id] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setAnswers((prev) => ({ ...prev, [field.id]: opt }))}
                            className={`rounded-lg border px-2 py-2.5 text-center text-caption font-semibold transition ${
                              selected
                                ? 'border-brand bg-brand text-fg-onbrand shadow-sm'
                                : 'border-line bg-surface text-fg hover:border-line-strong'
                            }`}
                            title={opt}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }
              return (
                <Select
                  key={field.id}
                  label={`${field.label}${field.required ? ' *' : ''}`}
                  required={Boolean(field.required)}
                  value={String(answers[field.id] ?? '')}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))}
                  options={[
                    { value: '', label: 'Select…' },
                    ...opts.map((opt) => ({ value: opt, label: opt })),
                  ]}
                />
              );
            }
            return (
              <TextInput
                key={field.id}
                label={`${field.label}${field.required ? ' *' : ''}`}
                type={field.type === 'date' ? 'date' : field.type === 'phone' ? 'tel' : 'text'}
                required={Boolean(field.required)}
                value={String(answers[field.id] ?? '')}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))}
              />
            );
          })}

          <Button type="submit" loading={submitMutation.isPending}>
            {form.type === 'SURVEY'
              ? 'Submit Survey'
              : form.type === 'ONBOARDING'
                ? 'Submit Onboarding'
                : 'Submit Registration'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
