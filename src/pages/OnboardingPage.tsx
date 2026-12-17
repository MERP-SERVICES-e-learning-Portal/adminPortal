import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check, Copy, Download, ExternalLink, Eye, Plus, Sparkles, Trash2, UserCheck, UserPlus, Users, X,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useModal, useToast } from '@/components/ui';
import { backendApi, type FormFieldDef, type FormSubmissionItem, type RegistrationFormItem } from '@/lib/backendApi';
import { exportCsv } from '@/lib/csv';
import { ApiError } from '@/lib/http';

interface OnboardingPreset {
  id: string;
  label: string;
  title: string;
  description: string;
  fields: FormFieldDef[];
}

const ONBOARDING_PRESETS: OnboardingPreset[] = [
  {
    id: 'learner',
    label: 'Learner Cohort',
    title: 'Learner Cohort Onboarding',
    description: 'Collect learner profile, cohort track, and readiness details prior to enrollment.',
    fields: [
      { id: 'organization', label: 'Organization / School', type: 'text', required: true },
      { id: 'phone', label: 'Phone Number', type: 'phone', required: true },
      { id: 'track', label: 'Learning Track / Cohort', type: 'text', required: true },
      { id: 'goals', label: 'Learning Objectives', type: 'textarea', required: false },
    ],
  },
  {
    id: 'instructor',
    label: 'Instructor / Faculty',
    title: 'Instructor & Faculty Onboarding',
    description: 'Capture teaching credentials, subject specialization, and availability.',
    fields: [
      { id: 'specialization', label: 'Primary Subject Area', type: 'text', required: true },
      { id: 'phone', label: 'Phone Number', type: 'phone', required: true },
      { id: 'linkedin', label: 'Portfolio / LinkedIn URL', type: 'text', required: false },
      { id: 'bio', label: 'Teaching Experience Summary', type: 'textarea', required: true },
    ],
  },
  {
    id: 'corporate',
    label: 'Corporate Partner',
    title: 'Corporate Team Onboarding',
    description: 'Onboard enterprise sponsors, seat counts, and billing contact details.',
    fields: [
      { id: 'company', label: 'Company Name', type: 'text', required: true },
      { id: 'phone', label: 'Primary Contact Phone', type: 'phone', required: true },
      { id: 'seat_count', label: 'Estimated Learner Seats', type: 'text', required: true },
      { id: 'notes', label: 'Custom Training Requirements', type: 'textarea', required: false },
    ],
  },
];

export default function OnboardingPage() {
  const toast = useToast();
  const modal = useModal();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('Learner Cohort Onboarding');
  const [description, setDescription] = useState(
    'Collect learner profile, cohort track, and readiness details prior to enrollment.',
  );
  const [fields, setFields] = useState<FormFieldDef[]>(ONBOARDING_PRESETS[0].fields);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<FormFieldDef['type']>('text');
  const [selectedFlowId, setSelectedFlowId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | FormSubmissionItem['status']>('ALL');

  const { data: formsData, isFetching } = useQuery({
    queryKey: ['forms'],
    queryFn: () => backendApi.forms.list({ page: 1, limit: 50 }),
  });

  const onboardingFlows = useMemo(
    () => (formsData?.items ?? []).filter((f) => f.type === 'ONBOARDING'),
    [formsData?.items],
  );

  const activeFlow = useMemo(
    () => onboardingFlows.find((f) => f.id === selectedFlowId) ?? onboardingFlows[0] ?? null,
    [onboardingFlows, selectedFlowId],
  );

  const { data: submissionsData, isFetching: isFetchingSubmissions } = useQuery({
    queryKey: ['forms', 'submissions', activeFlow?.id],
    queryFn: () => backendApi.forms.listSubmissions(activeFlow!.id),
    enabled: Boolean(activeFlow?.id),
  });

  const submissions = submissionsData?.items ?? [];
  const filteredSubmissions = useMemo(
    () => (statusFilter === 'ALL' ? submissions : submissions.filter((s) => s.status === statusFilter)),
    [submissions, statusFilter],
  );

  const totalSubmissionsAcrossFlows = useMemo(
    () => onboardingFlows.reduce((sum, f) => sum + (f._count?.submissions ?? 0), 0),
    [onboardingFlows],
  );
  const publishedCount = useMemo(
    () => onboardingFlows.filter((f) => f.isPublished).length,
    [onboardingFlows],
  );
  const pendingCount = useMemo(
    () => submissions.filter((s) => s.status === 'SUBMITTED').length,
    [submissions],
  );
  const approvedCount = useMemo(
    () => submissions.filter((s) => s.status === 'APPROVED').length,
    [submissions],
  );

  const createMutation = useMutation({
    mutationFn: () =>
      backendApi.forms.create({
        title: title.trim(),
        type: 'ONBOARDING',
        description: description.trim() || undefined,
        fields,
        isPublished: true,
      }),
    onSuccess: (created) => {
      setSelectedFlowId(created.id);
      void queryClient.invalidateQueries({ queryKey: ['forms'] });
      const publicUrl = `${window.location.origin}/f/${created.slug}`;
      void modal.response({
        tone: 'success',
        badge: 'Onboarding Published',
        title: 'Onboarding Flow Ready',
        message: 'Your standalone onboarding flow has been created and published for applicants.',
        details: [
          { label: 'Flow Title', value: created.title },
          { label: 'Fields', value: `${created.fieldsJson.length} custom fields` },
          { label: 'Shareable URL', value: publicUrl, mono: true },
        ],
        rawPayload: publicUrl,
      });
    },
    onError: (err) => {
      void modal.response({
        tone: 'danger',
        badge: 'Creation Failed',
        title: 'Could Not Create Onboarding Flow',
        message: err instanceof ApiError ? err.message : 'An unexpected error occurred while creating the flow.',
      });
    },
  });

  const applyPreset = (preset: OnboardingPreset) => {
    setTitle(preset.title);
    setDescription(preset.description);
    setFields(preset.fields);
    toast(`Loaded "${preset.label}" onboarding template`, 'neutral');
  };

  const addField = () => {
    if (!newFieldLabel.trim()) return;
    const id = newFieldLabel
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_');
    setFields((prev) => [
      ...prev,
      { id: `${id}_${prev.length + 1}`, label: newFieldLabel.trim(), type: newFieldType, required: true },
    ]);
    setNewFieldLabel('');
  };

  const handleTogglePublish = async (flow: RegistrationFormItem) => {
    try {
      await backendApi.forms.togglePublish(flow.id, !flow.isPublished);
      toast(flow.isPublished ? 'Onboarding flow unpublished' : 'Onboarding flow published');
      void queryClient.invalidateQueries({ queryKey: ['forms'] });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Publish Update Failed',
        message: err instanceof ApiError ? err.message : 'Could not update onboarding flow status.',
      });
    }
  };

  const handleDeleteFlow = async (flow: RegistrationFormItem) => {
    const ok = await modal.confirm({
      tone: 'danger',
      badge: 'Destructive Action',
      title: 'Delete Onboarding Flow?',
      message: 'This will permanently remove the onboarding flow and deactivate its public link.',
      confirmLabel: 'Delete Flow',
      details: [
        { label: 'Flow', value: flow.title },
        { label: 'Submissions', value: `${flow._count?.submissions ?? 0} recorded` },
      ],
    });
    if (!ok) return;
    try {
      await backendApi.forms.remove(flow.id);
      if (selectedFlowId === flow.id) setSelectedFlowId(null);
      void queryClient.invalidateQueries({ queryKey: ['forms'] });
      toast('Onboarding flow deleted');
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Delete Failed',
        message: err instanceof ApiError ? err.message : 'Failed to delete onboarding flow.',
      });
    }
  };

  const handleDecideSubmission = async (
    submission: FormSubmissionItem,
    status: 'APPROVED' | 'REJECTED',
  ) => {
    const isApprove = status === 'APPROVED';
    const ok = await modal.confirm({
      tone: isApprove ? 'primary' : 'danger',
      badge: isApprove ? 'Approve Applicant' : 'Decline Applicant',
      title: isApprove ? 'Approve Onboarding Submission?' : 'Decline Onboarding Submission?',
      message: isApprove
        ? 'The applicant will be marked as approved for onboarding.'
        : 'The applicant will be marked as rejected.',
      confirmLabel: isApprove ? 'Approve' : 'Reject',
      details: [
        { label: 'Applicant', value: submission.submitterName },
        { label: 'Email', value: submission.submitterEmail },
      ],
    });
    if (!ok) return;

    try {
      await backendApi.forms.decideSubmission(submission.id, status);
      void queryClient.invalidateQueries({ queryKey: ['forms', 'submissions', activeFlow?.id] });
      void modal.response({
        tone: isApprove ? 'success' : 'info',
        badge: status,
        title: isApprove ? 'Applicant Approved' : 'Applicant Declined',
        message: `${submission.submitterName} (${submission.submitterEmail}) has been marked ${status.toLowerCase()}.`,
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Decision Failed',
        message: err instanceof ApiError ? err.message : 'Unable to update submission status.',
      });
    }
  };

  const handleInspectSubmission = (submission: FormSubmissionItem) => {
    const answerRows = Object.entries(submission.answersJson ?? {}).map(([key, val]) => ({
      label: key.replace(/_/g, ' '),
      value: typeof val === 'boolean' ? (val ? 'Yes' : 'No') : String(val ?? '—'),
    }));

    void modal.inspect({
      title: submission.submitterName,
      subtitle: `${submission.submitterEmail} · Submitted ${new Date(submission.submittedAt).toLocaleString()}`,
      badge: {
        label: submission.status,
        tone: submission.status === 'APPROVED' ? 'success' : submission.status === 'REJECTED' ? 'danger' : 'neutral',
      },
      details: [
        { label: 'Submission ID', value: submission.id, mono: true },
        ...answerRows,
      ],
      rawPayload: JSON.stringify(submission.answersJson, null, 2),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Onboarding"
        description="Dedicated learner, instructor, and corporate partner onboarding workflows with shareable intake links and applicant review."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-caption font-medium text-fg-secondary">Onboarding Flows</span>
            <UserPlus size={16} className="text-fg-brand" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{onboardingFlows.length}</p>
          <p className="mt-0.5 text-caption text-fg-secondary">{publishedCount} published</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-caption font-medium text-fg-secondary">Total Applicants</span>
            <Users size={16} className="text-accent-blue" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{totalSubmissionsAcrossFlows}</p>
          <p className="mt-0.5 text-caption text-fg-secondary">Across all onboarding flows</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-caption font-medium text-fg-secondary">Pending Review</span>
            <Sparkles size={16} className="text-fg-warning" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{pendingCount}</p>
          <p className="mt-0.5 text-caption text-fg-secondary">In selected flow</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-caption font-medium text-fg-secondary">Approved</span>
            <UserCheck size={16} className="text-fg-success" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{approvedCount}</p>
          <p className="mt-0.5 text-caption text-fg-secondary">In selected flow</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserPlus size={18} className="text-fg-brand" aria-hidden />
              <h2 className="text-title-lg text-fg">Create Onboarding Flow</h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ONBOARDING_PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  type="button"
                  size="small"
                  variant="secondary"
                  onClick={() => applyPreset(preset)}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (title.trim()) createMutation.mutate();
            }}
            className="space-y-3"
          >
            <TextInput
              label="Flow Title"
              placeholder="e.g. Cohort 2026 Learner Onboarding"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <TextInput
              label="Welcome Subtitle / Instructions"
              placeholder="Instructions displayed to applicants"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />

            <div className="space-y-2 rounded-lg border border-line p-3">
              <div className="text-caption font-semibold text-fg-secondary">
                Onboarding Intake Fields (Full Name &amp; Email are always collected)
              </div>
              {fields.map((f) => (
                <div key={f.id} className="flex items-center justify-between gap-2 text-body-sm">
                  <span className="flex items-center gap-2">
                    <span className="text-fg">{f.label}</span>
                    <Badge tone="neutral">{f.type}</Badge>
                  </span>
                  <Button
                    type="button"
                    size="small"
                    variant="secondary"
                    onClick={() => setFields((prev) => prev.filter((item) => item.id !== f.id))}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <div className="flex flex-wrap gap-2 pt-2">
                <div className="min-w-[160px] flex-1">
                  <TextInput
                    label=""
                    placeholder="Add onboarding field..."
                    value={newFieldLabel}
                    onChange={(e) => setNewFieldLabel(e.target.value)}
                  />
                </div>
                <select
                  className="rounded-lg border border-line bg-surface px-2.5 py-2 text-body-sm text-fg"
                  value={newFieldType}
                  onChange={(e) => setNewFieldType(e.target.value as FormFieldDef['type'])}
                >
                  <option value="text">Text</option>
                  <option value="phone">Phone</option>
                  <option value="date">Date</option>
                  <option value="textarea">Long Text</option>
                  <option value="checkbox">Checkbox</option>
                </select>
                <Button type="button" variant="secondary" icon={Plus} onClick={addField}>
                  Add Field
                </Button>
              </div>
            </div>

            <Button type="submit" icon={Plus} loading={createMutation.isPending}>
              Publish Onboarding Flow
            </Button>
          </form>
        </Card>

        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-title-lg text-fg">Active &amp; Draft Onboarding Flows</h2>
            <Badge tone="brand">{onboardingFlows.length}</Badge>
          </div>
          {onboardingFlows.length === 0 && !isFetching ? (
            <EmptyState
              icon={UserPlus}
              title="No onboarding flows yet"
              description="Choose a template or create a custom onboarding flow on the left."
            />
          ) : (
            <div className="divide-y divide-line">
              {onboardingFlows.map((flow) => {
                const publicUrl = `${window.location.origin}/f/${flow.slug}`;
                const isSelected = activeFlow?.id === flow.id;
                return (
                  <div
                    key={flow.id}
                    className={`space-y-2 rounded-lg px-2 py-3 transition ${isSelected ? 'bg-surface' : ''}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-fg">{flow.title}</span>
                        <Badge tone={flow.isPublished ? 'success' : 'neutral'}>
                          {flow.isPublished ? 'Published' : 'Draft'}
                        </Badge>
                        <Badge tone="neutral">{flow._count?.submissions ?? 0} applicants</Badge>
                      </div>
                    </div>
                    {flow.description && (
                      <p className="text-caption text-fg-secondary">{flow.description}</p>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={() => void handleTogglePublish(flow)}
                      >
                        {flow.isPublished ? 'Unpublish' : 'Publish'}
                      </Button>
                      <Button
                        size="small"
                        variant="secondary"
                        icon={Copy}
                        onClick={() => {
                          void navigator.clipboard.writeText(publicUrl);
                          toast('Onboarding link copied');
                        }}
                      >
                        Copy Link
                      </Button>
                      <Button
                        size="small"
                        variant="secondary"
                        icon={ExternalLink}
                        onClick={() => window.open(publicUrl, '_blank', 'noopener,noreferrer')}
                      >
                        Preview
                      </Button>
                      <Button
                        size="small"
                        variant={isSelected ? 'primary' : 'secondary'}
                        onClick={() => setSelectedFlowId(flow.id)}
                      >
                        Review Applicants
                      </Button>
                      <Button
                        size="small"
                        variant="secondary"
                        icon={Trash2}
                        onClick={() => void handleDeleteFlow(flow)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {activeFlow && (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-title-lg text-fg">
                Onboarding Applicants · {activeFlow.title}
              </h2>
              <p className="text-caption text-fg-secondary">
                Inspect intake responses, approve or decline applicants, and export records.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-lg border border-line bg-surface p-0.5">
                {(['ALL', 'SUBMITTED', 'APPROVED', 'REJECTED'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`rounded-md px-2.5 py-1 text-caption font-medium transition ${
                      statusFilter === status
                        ? 'bg-canvas text-fg shadow-sm'
                        : 'text-fg-secondary hover:text-fg'
                    }`}
                  >
                    {status === 'ALL' ? 'All' : status}
                  </button>
                ))}
              </div>
              {submissions.length > 0 && (
                <Button
                  size="small"
                  variant="secondary"
                  icon={Download}
                  onClick={() =>
                    exportCsv(
                      `onboarding-${activeFlow.slug}.csv`,
                      [
                        { header: 'Name', value: (s) => s.submitterName },
                        { header: 'Email', value: (s) => s.submitterEmail },
                        { header: 'Status', value: (s) => s.status },
                        { header: 'Submitted At', value: (s) => s.submittedAt },
                        { header: 'Answers', value: (s) => JSON.stringify(s.answersJson) },
                      ],
                      filteredSubmissions,
                    )
                  }
                >
                  Export CSV
                </Button>
              )}
            </div>
          </div>

          {filteredSubmissions.length === 0 && !isFetchingSubmissions ? (
            <EmptyState
              icon={Users}
              title="No matching onboarding applicants"
              description="Share the onboarding link above to begin receiving applications."
            />
          ) : (
            <div className="divide-y divide-line">
              {filteredSubmissions.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-medium text-fg">
                      <span>{s.submitterName}</span>
                      <Badge
                        tone={
                          s.status === 'APPROVED'
                            ? 'success'
                            : s.status === 'REJECTED'
                              ? 'danger'
                              : 'neutral'
                        }
                      >
                        {s.status}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-caption text-fg-secondary">
                      {s.submitterEmail} · {new Date(s.submittedAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="small"
                      variant="secondary"
                      icon={Eye}
                      onClick={() => handleInspectSubmission(s)}
                    >
                      Inspect
                    </Button>
                    <Button
                      size="small"
                      variant="secondary"
                      icon={Check}
                      onClick={() => void handleDecideSubmission(s, 'APPROVED')}
                    >
                      Approve
                    </Button>
                    <Button
                      size="small"
                      variant="secondary"
                      icon={X}
                      onClick={() => void handleDecideSubmission(s, 'REJECTED')}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
