import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Award, ExternalLink, RotateCcw, ShieldOff } from 'lucide-react';
import {
  Badge, Button, Card, CopyButton, DataTable, Dialog, FilterToolbar, FormSection,
  Menu, NumberInput, SearchField, SegmentedControl, Stack, Switch, TextInput, useToast,
  type DataColumn,
} from '@/components/ui';
import { AdminPage, useAdmin } from '@/layouts/AdminShell';
import { getCourseById } from '@/data/courses';
import type { CertificateRecord } from '@/data/certificates';
import { filterByQuery, formatDate } from '@/lib/utils';

export default function AdminCertificates() {
  const A = useAdmin();
  const toast = useToast();
  const { settings } = A.state;
  const [certParams] = useSearchParams();
  const [tab, setTab] = useState<'issued' | 'rules'>(certParams.get('view') === 'rules' ? 'rules' : 'issued');
  const [q, setQ] = useState(certParams.get('q') || '');
  const [revoke, setRevoke] = useState<string | null>(null);
  const [draft, setDraft] = useState(settings);

  const certs = useMemo(
    () =>
      filterByQuery(A.state.certificates, q, (c) => [c.id, c.studentName, getCourseById(c.courseId)?.title])
        .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)),
    [A.state.certificates, q],
  );

  const columns: DataColumn<CertificateRecord>[] = [
    {
      key: 'id',
      header: 'Certificate ID',
      sortValue: (c) => c.id,
      render: (c) => (
        <span className="inline-flex items-center gap-1.5">
          <span className="mono-id text-fg">{c.id}</span>
          <CopyButton value={c.id} label="Copy certificate ID" />
        </span>
      ),
    },
    {
      key: 'student',
      header: 'Student',
      sortValue: (c) => c.studentName,
      render: (c) =>
        c.userId ? (
          <Link to={`/students/${c.userId}`} className="text-label-lg hover:text-fg-brand">
            {c.studentName}
          </Link>
        ) : (
          <span className="text-label-lg">{c.studentName}</span>
        ),
    },
    {
      key: 'course',
      header: 'Course',
      hideBelow: 'md',
      sortValue: (c) => getCourseById(c.courseId)?.title || '',
      render: (c) => <span className="text-body-md text-fg-secondary">{getCourseById(c.courseId)?.title}</span>,
    },
    {
      key: 'issued',
      header: 'Issued',
      hideBelow: 'sm',
      sortValue: (c) => c.issuedAt,
      render: (c) => <span className="text-body-md tabular text-fg-secondary">{formatDate(c.issuedAt)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (c) => c.status,
      render: (c) => (c.status === 'valid' ? <Badge tone="success" dot>Valid</Badge> : <Badge tone="danger" dot>Revoked</Badge>),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (c) => (
        <Menu
          items={[
            { label: 'Open verification page', icon: ExternalLink, onSelect: () => window.open(`/verify/${c.id}`, '_blank') },
            c.status === 'valid'
              ? { label: 'Revoke', icon: ShieldOff, danger: true, onSelect: () => setRevoke(c.id) }
              : { label: 'Reinstate', icon: RotateCcw, onSelect: () => { A.reinstateCertificate(c.id); toast('Certificate reinstated'); } },
          ]}
        />
      ),
    },
  ];

  return (
    <AdminPage title="Certificates" heading="Certificates" description="Completion rules, certificate template and issued certificates">
      <Stack gap="md">
        <SegmentedControl
          ariaLabel="Certificates view"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'issued', label: 'Issued', count: A.state.certificates.length },
            { value: 'rules', label: 'Rules & template' },
          ]}
        />

        {tab === 'issued' ? (
          <DataTable
            data={certs}
            columns={columns}
            rowKey={(c) => c.id}
            toolbar={
              <FilterToolbar
                left={
                  <span className="text-body-md text-fg-secondary">
                    {A.state.certificates.filter((c) => c.status === 'valid').length} valid ·{' '}
                    {A.state.certificates.filter((c) => c.status === 'revoked').length} revoked
                  </span>
                }
                right={<SearchField value={q} onChange={setQ} placeholder="Search ID, student or course" className="w-full md:w-64" shadow={false} />}
              />
            }
            empty={{ icon: Award, title: 'No certificates match', description: 'Try clearing your search filter.' }}
          />
        ) : (
          <Card>
            <FormSection
              id="completion-rules"
              title="Completion requirements"
              description="A certificate is issued automatically when these conditions are satisfied."
            >
              <div className="flex items-center justify-between gap-4 rounded-md border border-line px-3.5 py-2.5">
                <span>
                  <span className="block text-label-lg">Require every lesson</span>
                  <span className="block text-caption text-fg-secondary">Off = only practical tasks & assessments must be approved</span>
                </span>
                <Switch label="Require every lesson" checked={draft.requireAllLessons} onChange={(v) => setDraft({ ...draft, requireAllLessons: v })} />
              </div>
              <div className="rounded-md border border-line bg-surface px-3.5 py-2.5 text-body-md text-fg-secondary">
                Every practical task must be <span className="font-medium text-fg">approved</span> — always required.
              </div>
              <NumberInput
                label="Minimum average score"
                suffix="%"
                min={0}
                max={100}
                value={draft.minScore}
                onChange={(v) => setDraft({ ...draft, minScore: Math.max(0, Math.min(100, v)) })}
                helper="0 = no minimum score required"
                wrapperClassName="max-w-[240px]"
              />
            </FormSection>

            <FormSection
              id="certificate-template"
              title="Certificate template"
              description="Text printed on every generated student certificate."
            >
              <TextInput label="Certificate title" value={draft.certTitle} onChange={(e) => setDraft({ ...draft, certTitle: e.target.value })} />
              <TextInput label="Issuing organisation" value={draft.issuer} onChange={(e) => setDraft({ ...draft, issuer: e.target.value })} />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput label="Signatory" optional value={draft.signatory} onChange={(e) => setDraft({ ...draft, signatory: e.target.value })} helper="Blank = course instructor" />
                <TextInput label="Signatory role" value={draft.signatoryRole} onChange={(e) => setDraft({ ...draft, signatoryRole: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={() => setDraft(settings)}>Discard</Button>
                <Button onClick={() => { A.updateSettings(draft); toast('Certificate settings saved'); }}>Save settings</Button>
              </div>
            </FormSection>
          </Card>
        )}
      </Stack>

      <Dialog
        open={!!revoke}
        onClose={() => setRevoke(null)}
        title="Revoke certificate?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRevoke(null)}>Cancel</Button>
            <Button variant="danger" icon={ShieldOff} onClick={() => { if (revoke) A.revokeCertificate(revoke); setRevoke(null); toast('Certificate revoked — the public verification page now shows it as revoked', 'neutral'); }}>
              Revoke
            </Button>
          </>
        }
      >
        <p className="text-body-lg text-fg-secondary">{revoke} will show as <span className="text-fg-danger">revoked</span> on the public verification page. You can reinstate it later.</p>
      </Dialog>
    </AdminPage>
  );
}
