import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award, BookOpen, Building2, ClipboardCheck, CreditCard, Download, Mail, ScrollText,
  Settings as SettingsIcon, UserCog, Video,
} from 'lucide-react';
import {
  Badge, Button, Card, CategoryIcon, EmptyState, FilterToolbar, SearchField,
  SegmentedControl, useToast, type Accent,
} from '@/components/ui';
import { AdminPage, useAdmin } from '@/layouts/AdminShell';
import type { AuditEntry } from '@/store/AdminStore';
import { AUDIT_META, describeAuditAction, type ActivityGroup } from '@/lib/activity';
import { exportCsv, filterByQuery, formatDateTime } from '@/lib/utils';

type AuditGroup = 'all' | ActivityGroup;

const GROUP_ICON: Record<ActivityGroup, { icon: typeof Award; accent: Accent }> = {
  reviews: { icon: ClipboardCheck, accent: 'brand' },
  courses: { icon: BookOpen, accent: 'pink' },
  students: { icon: UserCog, accent: 'blue' },
  payments: { icon: CreditCard, accent: 'orange' },
  certificates: { icon: Award, accent: 'yellow' },
  live: { icon: Video, accent: 'violet' },
  settings: { icon: SettingsIcon, accent: 'green' },
  companies: { icon: Building2, accent: 'brand' },
  communications: { icon: Mail, accent: 'blue' },
};

const GROUPS: { value: AuditGroup; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'reviews', label: 'Reviews' },
  { value: 'courses', label: 'Courses' },
  { value: 'students', label: 'Students' },
  { value: 'payments', label: 'Payments' },
  { value: 'certificates', label: 'Certificates' },
  { value: 'live', label: 'Live classes' },
  { value: 'settings', label: 'Settings' },
];

export default function AdminAudit() {
  const A = useAdmin();
  const toast = useToast();
  const [group, setGroup] = useState<AuditGroup>('all');
  const [q, setQ] = useState('');

  const all: AuditEntry[] = useMemo(
    () => [...(A.state.audit || [])].sort((a, b) => +new Date(b.at) - +new Date(a.at)),
    [A.state.audit],
  );
  const inGroup = (e: AuditEntry, g: AuditGroup) => g === 'all' || AUDIT_META[e.action]?.group === g;
  const rows = useMemo(
    () =>
      filterByQuery(
        all.filter((e) => inGroup(e, group)),
        q,
        (e) => [e.actor, e.target, e.detail, AUDIT_META[e.action]?.label],
      ),
    [all, group, q],
  );
  const count = (g: AuditGroup) => all.filter((e) => inGroup(e, g)).length;

  const handleExport = () => {
    exportCsv('merp-audit-log', [
      { header: 'Timestamp', value: (e) => e.at },
      { header: 'Actor', value: (e) => e.actor },
      { header: 'Action', value: (e) => AUDIT_META[e.action]?.label || e.action },
      { header: 'Target', value: (e) => e.target },
      { header: 'Detail', value: (e) => e.detail || '' },
    ], rows);
    toast(`Exported ${rows.length} audit entr${rows.length === 1 ? 'y' : 'ies'}`, 'neutral');
  };

  return (
    <AdminPage
      title="Audit log"
      heading="Audit log"
      description="Approvals, revocations, refunds, price changes, deactivations and other important Admin actions"
      actions={<Button variant="secondary" icon={Download} onClick={handleExport}>Export CSV</Button>}
    >
      <Card padded={false} className="overflow-hidden">
        <FilterToolbar
          className="2xl:flex-row"
          left={
            <SegmentedControl
              ariaLabel="Filter audit log"
              value={group}
              onChange={setGroup}
              options={GROUPS.map((g) => ({ ...g, count: count(g.value) }))}
            />
          }
          right={
            <SearchField value={q} onChange={setQ} placeholder="Search admin, student or course" className="w-full md:w-64" shadow={false} />
          }
        />
        {rows.length ? (
          <ul className="border-t border-line">
            {rows.map((e) => {
              const m = describeAuditAction(e.action);
              const g = GROUP_ICON[m.group];
              const body = (
                <>
                  <CategoryIcon icon={g.icon} accent={g.accent} size="small" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-md">
                      <span className="text-label-lg">{e.actor}</span>
                      <Badge tone={m.tone}>{m.label}</Badge>
                    </p>
                    <p className="mt-0.5 truncate text-body-md">
                      {e.target}
                      {e.detail && <span className="text-fg-secondary"> · {e.detail}</span>}
                    </p>
                  </div>
                  <time dateTime={e.at} className="shrink-0 text-caption tabular text-fg-secondary">{formatDateTime(e.at)}</time>
                </>
              );
              return (
                <li key={e.id} className="border-b border-line last:border-0">
                  {e.link ? (
                    <Link to={e.link} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-hover md:px-5">{body}</Link>
                  ) : (
                    <div className="flex items-center gap-3 px-4 py-3 md:px-5">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="border-t border-line p-5">
            <EmptyState icon={ScrollText} title="No matching entries" description="Important Admin actions are recorded here automatically." />
          </div>
        )}
      </Card>
      <p className="mt-3 text-caption text-fg-tertiary">Entries can’t be edited or deleted. In production this log is written server-side.</p>
    </AdminPage>
  );
}
