import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ClipboardList, Copy, Download, Eye, Plus, Trash2, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useModal, useToast } from '@/components/ui';
import { backendApi, type FormFieldDef, type RegistrationFormItem } from '@/lib/backendApi';
import { exportCsv } from '@/lib/csv';
import { ApiError } from '@/lib/http';

export default function FormsBuilderPage() {
  const toast = useToast();
  const modal = useModal();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [type, setType] = useState<RegistrationFormItem['type']>('EVENT');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState<FormFieldDef[]>([
    { id: 'organization', label: 'Organization / School', type: 'text', required: true },
    { id: 'phone', label: 'Phone Number', type: 'phone', required: false },
  ]);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<FormFieldDef['type']>('text');
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null);

  const { data: formsData, isFetching } = useQuery({
    queryKey: ['forms'],
    queryFn: () => backendApi.forms.list({ page: 1, limit: 25 }),
  });

  const { data: submissionsData } = useQuery({
    queryKey: ['forms', 'submissions', selectedFormId],
    queryFn: () => backendApi.forms.listSubmissions(selectedFormId!),
    enabled: Boolean(selectedFormId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      backendApi.forms.create({
        title: title.trim(),
        type,
        description: description.trim() || undefined,
        fields,
        isPublished: true,
      }),
    onSuccess: (created) => {
      setTitle('');
      setDescription('');
      setSelectedFormId(created.id);
      void queryClient.invalidateQueries({ queryKey: ['forms'] });
      const publicUrl = `${window.location.origin}/f/${created.slug}`;
      void modal.response({
        tone: 'success',
        badge: created.type,
        title: 'Form Created & Published',
        message: 'Your form is live and ready to accept submissions.',
        details: [
          { label: 'Title', value: created.title },
          { label: 'Shareable Link', value: publicUrl, mono: true },
        ],
        rawPayload: publicUrl,
      });
    },
    onError: (err) =>
      void modal.response({
        tone: 'danger',
        title: 'Failed to Create Form',
        message: err instanceof ApiError ? err.message : 'Unable to create form.',
      }),
  });

  const addField = () => {
    if (!newFieldLabel.trim()) return;
    const id = newFieldLabel
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_');
    setFields((prev) => [...prev, { id: `${id}_${prev.length + 1}`, label: newFieldLabel.trim(), type: newFieldType, required: true }]);
    setNewFieldLabel('');
  };

  const forms = (formsData?.items ?? []).filter((f) => f.type !== 'ONBOARDING');
  const submissions = submissionsData?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Event & Survey Forms"
        description="Build custom event registration forms and feedback surveys, publish shareable links, and review submissions."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2">
            <ClipboardList size={18} className="text-accent-blue" />
            <h2 className="text-title-sm font-semibold">Create Registration Form</h2>
          </div>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (title.trim()) createMutation.mutate();
            }}
            className="space-y-3"
          >
            <TextInput
              label="Form Title"
              placeholder="2026 Cloud Architecture Bootcamp Registration"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-caption font-medium text-fg-secondary">Form Type</label>
                <select
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-body-sm text-fg"
                  value={type}
                  onChange={(e) => setType(e.target.value as RegistrationFormItem['type'])}
                >
                  <option value="EVENT">Event Registration</option>
                  <option value="SURVEY">Feedback Survey</option>
                </select>
              </div>
              <TextInput
                label="Description"
                placeholder="Short subtitle for attendees"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-2 rounded-lg border border-line p-3">
              <div className="text-caption font-semibold text-fg-secondary">
                Custom Fields (Name &amp; Email are always included)
              </div>
              {fields.map((f) => (
                <div key={f.id} className="flex items-center justify-between gap-2 text-body-sm">
                  <span>
                    {f.label} <Badge tone="neutral">{f.type}</Badge>
                  </span>
                  <Button
                    type="button"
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
                    placeholder="New field label..."
                    value={newFieldLabel}
                    onChange={(e) => setNewFieldLabel(e.target.value)}
                  />
                </div>
                <select
                  className="rounded-lg border border-line bg-surface px-2 py-2 text-body-sm text-fg"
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
              Publish Form
            </Button>
          </form>
        </Card>

        <Card className="space-y-3 p-5">
          <h2 className="text-title-sm font-semibold">Published &amp; Draft Forms</h2>
          {forms.length === 0 && !isFetching ? (
            <EmptyState
              icon={ClipboardList}
              title="No event or survey forms yet"
              description="Create your first event registration or feedback survey form on the left."
            />
          ) : (
            <div className="divide-y divide-line">
              {forms.map((form) => {
                const publicUrl = `${window.location.origin}/f/${form.slug}`;
                return (
                  <div key={form.id} className="space-y-2 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-fg">{form.title}</span>
                        <Badge tone={form.isPublished ? 'success' : 'neutral'}>
                          {form.isPublished ? 'Published' : 'Draft'}
                        </Badge>
                        <Badge tone="neutral">{form._count?.submissions ?? 0} submissions</Badge>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          variant="secondary"
                          onClick={() =>
                            void backendApi.forms
                              .togglePublish(form.id, !form.isPublished)
                              .then(() => {
                                toast(form.isPublished ? 'Form unpublished' : 'Form published');
                                void queryClient.invalidateQueries({ queryKey: ['forms'] });
                              })
                              .catch((err) =>
                                toast(err instanceof ApiError ? err.message : 'Update failed', 'danger'),
                              )
                          }
                        >
                          {form.isPublished ? 'Unpublish' : 'Publish'}
                        </Button>
                        <Button
                          variant="secondary"
                          icon={Copy}
                          onClick={() => {
                            void navigator.clipboard.writeText(publicUrl);
                            toast('Public form link copied');
                          }}
                        >
                          Copy Link
                        </Button>
                        <Button variant="secondary" onClick={() => setSelectedFormId(form.id)}>
                          Submissions
                        </Button>
                        <Button
                          variant="secondary"
                          icon={Trash2}
                          onClick={async () => {
                            const ok = await modal.confirm({
                              tone: 'danger',
                              badge: 'Destructive Action',
                              title: 'Delete Form?',
                              message: 'This will permanently delete the form and disable its public submission link.',
                              confirmLabel: 'Delete Form',
                              details: [
                                { label: 'Form', value: form.title },
                                { label: 'Submissions', value: `${form._count?.submissions ?? 0}` },
                              ],
                            });
                            if (!ok) return;
                            try {
                              await backendApi.forms.remove(form.id);
                              toast('Form deleted');
                              if (selectedFormId === form.id) setSelectedFormId(null);
                              void queryClient.invalidateQueries({ queryKey: ['forms'] });
                            } catch (err) {
                              void modal.response({
                                tone: 'danger',
                                title: 'Delete Failed',
                                message: err instanceof ApiError ? err.message : 'Unable to delete form.',
                              });
                            }
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {selectedFormId && (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-title-sm font-semibold">Form Submissions ({submissions.length})</h2>
            {submissions.length > 0 && (
              <Button
                variant="secondary"
                icon={Download}
                onClick={() =>
                  exportCsv(
                    `form-submissions-${selectedFormId.slice(0, 8)}.csv`,
                    [
                      { header: 'Name', value: (s) => s.submitterName },
                      { header: 'Email', value: (s) => s.submitterEmail },
                      { header: 'Status', value: (s) => s.status },
                      { header: 'Submitted At', value: (s) => s.submittedAt },
                      { header: 'Answers', value: (s) => JSON.stringify(s.answersJson) },
                    ],
                    submissions,
                  )
                }
              >
                Export CSV
              </Button>
            )}
          </div>
          {submissions.length === 0 ? (
            <p className="text-body-sm text-fg-secondary">No submissions received for this form yet.</p>
          ) : (
            <div className="divide-y divide-line">
              {submissions.map((s) => (
                <div key={s.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2 font-medium text-fg">
                      <span>{s.submitterName}</span>
                      <Badge tone={s.status === 'APPROVED' ? 'success' : s.status === 'REJECTED' ? 'danger' : 'neutral'}>
                        {s.status}
                      </Badge>
                    </div>
                    <p className="text-caption text-fg-secondary">
                      {s.submitterEmail} · {new Date(s.submittedAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      icon={Eye}
                      onClick={() =>
                        void modal.inspect({
                          title: s.submitterName,
                          subtitle: `${s.submitterEmail} · ${new Date(s.submittedAt).toLocaleString()}`,
                          badge: {
                            label: s.status,
                            tone: s.status === 'APPROVED' ? 'success' : s.status === 'REJECTED' ? 'danger' : 'neutral',
                          },
                          details: [
                            { label: 'Submission ID', value: s.id, mono: true },
                            ...Object.entries(s.answersJson ?? {}).map(([k, v]) => ({
                              label: k.replace(/_/g, ' '),
                              value: typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v ?? '—'),
                            })),
                          ],
                          rawPayload: JSON.stringify(s.answersJson, null, 2),
                        })
                      }
                    >
                      Inspect
                    </Button>
                    <Button
                      variant="secondary"
                      icon={Check}
                      onClick={async () => {
                        const ok = await modal.confirm({
                          tone: 'primary',
                          title: 'Approve Submission?',
                          message: `Approve ${s.submitterName}'s submission?`,
                          confirmLabel: 'Approve',
                        });
                        if (!ok) return;
                        try {
                          await backendApi.forms.decideSubmission(s.id, 'APPROVED');
                          void queryClient.invalidateQueries({ queryKey: ['forms', 'submissions', selectedFormId] });
                          void modal.response({
                            tone: 'success',
                            title: 'Submission Approved',
                            message: `${s.submitterName} (${s.submitterEmail}) has been approved.`,
                          });
                        } catch (err) {
                          void modal.response({
                            tone: 'danger',
                            title: 'Update Failed',
                            message: err instanceof ApiError ? err.message : 'Could not approve submission.',
                          });
                        }
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="secondary"
                      icon={X}
                      onClick={async () => {
                        const ok = await modal.confirm({
                          tone: 'danger',
                          title: 'Reject Submission?',
                          message: `Reject ${s.submitterName}'s submission?`,
                          confirmLabel: 'Reject',
                        });
                        if (!ok) return;
                        try {
                          await backendApi.forms.decideSubmission(s.id, 'REJECTED');
                          void queryClient.invalidateQueries({ queryKey: ['forms', 'submissions', selectedFormId] });
                          void modal.response({
                            tone: 'info',
                            title: 'Submission Rejected',
                            message: `${s.submitterName} (${s.submitterEmail}) has been marked rejected.`,
                          });
                        } catch (err) {
                          void modal.response({
                            tone: 'danger',
                            title: 'Update Failed',
                            message: err instanceof ApiError ? err.message : 'Could not reject submission.',
                          });
                        }
                      }}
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
