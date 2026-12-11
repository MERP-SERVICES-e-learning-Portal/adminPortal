import { useMemo, useState, type FormEvent } from 'react';
import {
  Building2, CheckCircle2, Clock, Copy, ExternalLink, Link2, Lock,
  Mail, Phone, Plus, ShieldCheck, Users, XCircle,
} from 'lucide-react';
import {
  Badge, Button, Card, CopyButton, Dialog, EmptyState, FilterToolbar,
  PageGrid, SearchField, SectionHeader, SegmentedControl, Select, Stack,
  StatCard, TextInput, useToast, type BadgeTone,
} from '@/components/ui';
import { AdminPage, useAdmin } from '@/layouts/AdminShell';
import { maskEmail, maskPhone } from '@/lib/security';
import { formatDate, relativeDays } from '@/lib/utils';
import type { CompanyPartner, CompanyStatus, OnboardingKind } from '@/store/types';

const STATUS_META: Record<CompanyStatus, { label: string; tone: BadgeTone }> = {
  pending_review: { label: 'Pending review', tone: 'warning' },
  approved: { label: 'Approved', tone: 'info' },
  active: { label: 'Active partner', tone: 'success' },
  suspended: { label: 'Suspended', tone: 'danger' },
};

export default function CompaniesPage() {
  const A = useAdmin();
  const toast = useToast();
  const companies = A.state.companies || [];
  const invites = A.state.onboardingInvites || [];

  const [filter, setFilter] = useState<'all' | CompanyStatus>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<CompanyPartner | null>(null);
  const [revealPii, setRevealPii] = useState(false);

  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkKind, setLinkKind] = useState<OnboardingKind>('corporate');
  const [linkLabel, setLinkLabel] = useState('Corporate Partner Onboarding');
  const [linkDays, setLinkDays] = useState(14);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://admin.merp.academy';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return companies.filter((c) => {
      if (filter !== 'all' && c.status !== filter) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.contactName.toLowerCase().includes(q) &&
        !c.industry.toLowerCase().includes(q) &&
        !c.referenceCode.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [companies, filter, query]);

  const pendingCount = companies.filter((c) => c.status === 'pending_review').length;
  const activeSeats = companies
    .filter((c) => c.status === 'active' || c.status === 'approved')
    .reduce((n, c) => n + c.seatsRequested, 0);

  const handleGenerateLink = (e: FormEvent) => {
    e.preventDefault();
    const inv = A.generateOnboardingLink({ kind: linkKind, label: linkLabel, expiresInDays: linkDays });
    const fullUrl = `${origin}/onboard/${inv.token}`;
    setGeneratedUrl(fullUrl);
    toast('Signed onboarding link generated');
  };

  return (
    <AdminPage
      title="Company Onboarding"
      crumbs={[{ label: 'Business', to: '/companies' }, { label: 'Companies' }]}
      heading="Company & partner onboarding"
      description="Review corporate training applications, manage seats, and generate protected onboarding links."
      actions={
        <>
          <Button variant="secondary" icon={ExternalLink} to="/onboard">
            Open public form
          </Button>
          <Button icon={Link2} onClick={() => { setGeneratedUrl(null); setLinkModalOpen(true); }}>
            Create onboarding link
          </Button>
        </>
      }
    >
      <Stack gap="lg">
        {/* KPI Strip */}
        <PageGrid cols={4} gap="md">
          <StatCard
            icon={Building2}
            accent="brand"
            label="Total organizations"
            value={String(companies.length)}
            footer={<span>Corporate & executive partners</span>}
          />
          <StatCard
            icon={Clock}
            accent={pendingCount ? 'orange' : 'green'}
            label="Pending review"
            value={String(pendingCount)}
            footer={<span>Awaiting verification</span>}
          />
          <StatCard
            icon={Users}
            accent="green"
            label="Approved seats"
            value={String(activeSeats)}
            footer={<span>Across active partners</span>}
          />
          <StatCard
            icon={ShieldCheck}
            accent="violet"
            label="Active invite links"
            value={String(invites.length)}
            footer={<span>Signed & time-limited</span>}
          />
        </PageGrid>

        {/* Active Signed Links Summary */}
        {invites.length > 0 && (
          <Card className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock size={15} className="text-fg-brand" aria-hidden />
                <h2 className="text-label-lg text-fg">Active onboarding links</h2>
                <Badge tone="success">NDPR & Token Protected</Badge>
              </div>
              <Button size="small" variant="ghost" icon={Plus} onClick={() => { setGeneratedUrl(null); setLinkModalOpen(true); }}>
                New link
              </Button>
            </div>
            <div className="grid gap-2.5 md:grid-cols-2">
              {invites.slice(0, 4).map((inv) => {
                const url = `${origin}/onboard/${inv.token}`;
                return (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface/60 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-label-md text-fg">{inv.label}</p>
                        <Badge tone={inv.kind === 'corporate' ? 'brand' : 'info'}>
                          {inv.kind === 'corporate' ? 'Corporate' : 'Individual'}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-caption text-fg-secondary">
                        Expires {formatDate(inv.expiresAt)} · {inv.usedCount} submission{inv.usedCount === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <CopyButton value={url} label="Copy onboarding link" />
                      <Button size="small" variant="secondary" icon={ExternalLink} to={`/onboard/${inv.token}`}>
                        Open
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {/* Companies Table */}
        <Card padded={false} className="overflow-hidden">
          <FilterToolbar
            left={
              <SegmentedControl
                ariaLabel="Filter companies by status"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'all', label: 'All', count: companies.length },
                  { value: 'pending_review', label: 'Pending review', count: pendingCount },
                  { value: 'approved', label: 'Approved' },
                  { value: 'active', label: 'Active' },
                  { value: 'suspended', label: 'Suspended' },
                ]}
              />
            }
            right={
              <SearchField
                value={query}
                onChange={setQuery}
                placeholder="Search company, contact, or reference"
                className="w-full md:w-72"
                shadow={false}
              />
            }
          />

          {filtered.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={Building2}
                title="No matching organizations"
                description="Share a signed onboarding link so companies or individuals can submit their details online."
              />
            </div>
          ) : (
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[820px] text-left">
                <thead>
                  <tr className="border-y border-line bg-surface text-label-sm text-fg-secondary">
                    <th className="px-5 py-2.5 font-medium">Organization / Applicant</th>
                    <th className="px-3 py-2.5 font-medium">Primary contact</th>
                    <th className="px-3 py-2.5 font-medium">Seats</th>
                    <th className="px-3 py-2.5 font-medium">Programs</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 font-medium">Submitted</th>
                    <th className="px-5 py-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((comp) => {
                    const meta = STATUS_META[comp.status];
                    return (
                      <tr key={comp.id} className="border-b border-line last:border-0 hover:bg-surface-hover/60">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-subtle text-fg-brand">
                              <Building2 size={17} aria-hidden />
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="truncate text-label-lg text-fg">{comp.name}</p>
                                <Badge tone="neutral">{comp.kind === 'corporate' ? 'Corporate' : 'Individual'}</Badge>
                              </div>
                              <p className="truncate text-caption text-fg-secondary">
                                {comp.industry} · {comp.referenceCode}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <p className="text-label-md text-fg">{comp.contactName}</p>
                          <p className="text-caption text-fg-secondary">{maskEmail(comp.email)}</p>
                        </td>
                        <td className="px-3 py-3.5 text-body-sm tabular text-fg">
                          {comp.seatsRequested}
                        </td>
                        <td className="px-3 py-3.5 text-caption text-fg-secondary">
                          {comp.courseIds.length} program{comp.courseIds.length === 1 ? '' : 's'}
                        </td>
                        <td className="px-3 py-3.5">
                          <Badge tone={meta.tone} dot>{meta.label}</Badge>
                        </td>
                        <td className="px-3 py-3.5 text-caption tabular text-fg-secondary">
                          {relativeDays(comp.submittedAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            size="small"
                            variant="secondary"
                            onClick={() => { setSelected(comp); setRevealPii(false); }}
                          >
                            Review
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </Stack>

      {/* Generate Signed Onboarding Link Modal */}
      <Dialog
        open={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        title="Generate onboarding link"
        size="md"
        footer={
          generatedUrl ? (
            <Button onClick={() => setLinkModalOpen(false)}>Done</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setLinkModalOpen(false)}>Cancel</Button>
              <Button type="submit" form="gen-link-form" icon={Link2}>Generate signed link</Button>
            </>
          )
        }
      >
        {generatedUrl ? (
          <Stack gap="md">
            <div className="flex items-start gap-3 rounded-xl border border-line bg-tint-success/40 p-3.5">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-fg-success" aria-hidden />
              <div>
                <p className="text-label-lg text-fg">Protected link ready to share</p>
                <p className="text-caption text-fg-secondary">
                  This link includes an integrity signature and expires in {linkDays} days.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2.5">
              <code className="min-w-0 flex-1 truncate text-caption text-fg">{generatedUrl}</code>
              <CopyButton value={generatedUrl} label="Copy onboarding link" />
            </div>
            <div className="flex justify-end">
              <Button
                size="small"
                variant="secondary"
                icon={Copy}
                onClick={() => {
                  navigator.clipboard?.writeText(generatedUrl);
                  toast('Link copied to clipboard');
                }}
              >
                Copy link
              </Button>
            </div>
          </Stack>
        ) : (
          <form id="gen-link-form" onSubmit={handleGenerateLink}>
            <Stack gap="md">
              <Select
                label="Onboarding type"
                value={linkKind}
                onChange={(e) => setLinkKind(e.target.value as OnboardingKind)}
                options={[
                  { value: 'corporate', label: 'Corporate / Organization' },
                  { value: 'individual', label: 'Individual / Executive' },
                ]}
              />
              <TextInput
                label="Link label"
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
                placeholder="e.g. Q1 Enterprise Partner Intake"
              />
              <Select
                label="Link validity"
                value={String(linkDays)}
                onChange={(e) => setLinkDays(Number(e.target.value))}
                options={[
                  { value: '7', label: '7 days' },
                  { value: '14', label: '14 days' },
                  { value: '30', label: '30 days' },
                ]}
              />
            </Stack>
          </form>
        )}
      </Dialog>

      {/* Review Company Modal */}
      <Dialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? selected.name : 'Organization'}
        size="md"
        footer={
          selected && (
            <>
              <Button
                variant="danger"
                icon={XCircle}
                disabled={selected.status === 'suspended'}
                onClick={() => {
                  A.updateCompanyStatus(selected.id, 'suspended');
                  toast(`${selected.name} suspended`, 'neutral');
                  setSelected(null);
                }}
              >
                Suspend
              </Button>
              {selected.status !== 'active' && (
                <Button
                  icon={CheckCircle2}
                  onClick={() => {
                    A.updateCompanyStatus(selected.id, selected.status === 'pending_review' ? 'approved' : 'active');
                    toast(selected.status === 'pending_review' ? `${selected.name} approved` : `${selected.name} activated`);
                    setSelected(null);
                  }}
                >
                  {selected.status === 'pending_review' ? 'Approve partner' : 'Mark active'}
                </Button>
              )}
            </>
          )
        }
      >
        {selected && (
          <Stack gap="md">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5">
              <div className="text-caption text-fg-secondary">
                Ref: <strong className="text-fg">{selected.referenceCode}</strong> · Consent accepted {formatDate(selected.consentAcceptedAt)}
              </div>
              <Badge tone={STATUS_META[selected.status].tone}>{STATUS_META[selected.status].label}</Badge>
            </div>

            <div className="rounded-xl border border-line bg-canvas p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-label-lg text-fg">Protected contact details</h3>
                <button
                  type="button"
                  onClick={() => setRevealPii((v) => !v)}
                  className="text-caption font-medium text-fg-brand hover:underline"
                >
                  {revealPii ? 'Mask PII' : 'Reveal PII'}
                </button>
              </div>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2 text-body-sm">
                <div>
                  <dt className="text-caption text-fg-tertiary">Contact person</dt>
                  <dd className="font-medium text-fg">{selected.contactName} ({selected.contactRole})</dd>
                </div>
                <div>
                  <dt className="text-caption text-fg-tertiary">Industry & seats</dt>
                  <dd className="font-medium text-fg">{selected.industry} · {selected.seatsRequested} seats</dd>
                </div>
                <div className="flex items-center gap-1.5">
                  <Mail size={14} className="text-fg-tertiary" aria-hidden />
                  <span>{revealPii ? selected.email : maskEmail(selected.email)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Phone size={14} className="text-fg-tertiary" aria-hidden />
                  <span>{revealPii ? selected.phone : maskPhone(selected.phone)}</span>
                </div>
              </dl>
            </div>

            <div>
              <p className="text-label-md text-fg">Selected training programs</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selected.courseIds.map((cid) => {
                  const course = A.state.courses.find((x) => x.id === cid);
                  return <Badge key={cid} tone="brand">{course?.title || cid}</Badge>;
                })}
              </div>
            </div>

            {selected.notes && (
              <div className="rounded-lg border border-line bg-surface/60 p-3 text-body-sm text-fg-secondary">
                {selected.notes}
              </div>
            )}
          </Stack>
        )}
      </Dialog>
    </AdminPage>
  );
}
