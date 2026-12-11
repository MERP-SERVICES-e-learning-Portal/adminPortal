import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, BookOpen, CheckCircle2, ChevronRight, ClipboardCheck, ClipboardList, CreditCard,
  Download, MessageSquare, Plus, ScrollText, Settings, ShieldCheck, Users, Video, Wallet,
} from 'lucide-react';
import {
  Badge, BarChart, Button, Card, CategoryIcon, PageGrid, PageHeader,
  SectionHeader, SegmentedControl, Sparkbars, SplitLayout, Stack, StatCard, useToast,
} from '@/components/ui';
import { CommunicationModal, InternalProcessModal } from '@/components/AdminModals';
import { AdminPage, useAdmin } from '@/layouts/AdminShell';
import { NOTIF_META } from '@/components/NotificationList';
import { describeAuditAction } from '@/lib/activity';
import { DAY_MS, exportCsv, formatNGN, relativeDays } from '@/lib/utils';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

/**
 * Executive Admin Operations Dashboard (Microsoft Viva / Coursera Admin / Udemy Business style):
 * - Single crisp KPI ribbon (4 elevated cards with deltas & sparklines)
 * - Compact horizontal Operational Attention strip (no double-wall of 8 boxes)
 * - Interactive Weekly Performance chart (Revenue / Enrolments toggle) + Top Programs
 * - Governance Audit Trail + System Alerts & Quick Actions
 */
export default function AdminDashboard() {
  const A = useAdmin();
  const toast = useToast();
  const { state } = A;
  const now = new Date();
  const first = A.user?.name.split(' ')[0] || 'Admin';
  const [chartMode, setChartMode] = useState<'revenue' | 'enrolments'>('revenue');
  const [commOpen, setCommOpen] = useState(false);
  const [processOpen, setProcessOpen] = useState(false);

  const weeks = Array.from({ length: 8 }, (_, i) => {
    const end = now.getTime() - (7 - i) * 7 * DAY_MS;
    const start = end - 7 * DAY_MS;
    const label = new Date(end).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const revSum = state.payments
      .filter((p) => p.status === 'success' && +new Date(p.createdAt) > start && +new Date(p.createdAt) <= end)
      .reduce((n, p) => n + p.amount, 0);
    const enrolCount = state.enrolments.filter(
      (e) => +new Date(e.enrolledAt) > start && +new Date(e.enrolledAt) <= end,
    ).length;
    return {
      label,
      revK: Math.round(revSum / 1000),
      revDetail: `${formatNGN(revSum)} settled`,
      enrolCount,
      enrolDetail: `${enrolCount} new enrolment${enrolCount === 1 ? '' : 's'}`,
    };
  });

  const newStudents30 = A.students.filter((s) => Date.now() - +new Date(s.createdAt) < 30 * DAY_MS).length;
  const successfulPays = state.payments.filter((p) => p.status === 'success');
  const failed = state.payments.filter((p) => p.status === 'failed');
  const paySuccessRate = state.payments.length
    ? ((successfulPays.length / state.payments.length) * 100).toFixed(1)
    : '0.0';
  const liveWeek = state.liveClasses.filter(
    (l) => l.status === 'scheduled' && +new Date(l.startsAt) > Date.now() && +new Date(l.startsAt) - Date.now() < 7 * DAY_MS,
  );
  const published = state.courses.filter((c) => c.status === 'published').length;
  const drafts = state.courses.filter((c) => c.status === 'draft').length;
  const validCerts = state.certificates.filter((c) => c.status === 'valid').length;

  const recentAudit = [...(state.audit || [])]
    .sort((a, b) => +new Date(b.at) - +new Date(a.at))
    .slice(0, 5);
  const alerts = state.notifications
    .filter((n) => n.to === 'admin')
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .slice(0, 4);

  const topPrograms = state.courses
    .map((c) => ({
      c,
      enrolments: state.enrolments.filter((e) => e.courseId === c.id).length,
      revenue: state.payments
        .filter((p) => p.courseId === c.id && p.status === 'success')
        .reduce((n, p) => n + p.amount, 0),
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);
  const maxRev = Math.max(1, ...topPrograms.map((t) => t.revenue));
  const topFiveTotal = topPrograms.reduce((n, t) => n + t.revenue, 0);
  const topFiveShare = A.revenue > 0 ? Math.round((topFiveTotal / A.revenue) * 100) : 0;
  const PROGRAM_COLORS = ['bg-chart-1', 'bg-accent-pink', 'bg-accent-violet', 'bg-accent-blue', 'bg-accent-yellow'];

  const peakRevK = Math.max(0, ...weeks.map((w) => w.revK));
  const avgRevK = Math.round(weeks.reduce((n, w) => n + w.revK, 0) / weeks.length);

  const actionItems = [
    { label: 'Reviews awaiting action', count: A.pendingQueue.length, dot: 'bg-accent-brand', to: '/assignments' },
    { label: 'Failed transactions', count: failed.length, dot: 'bg-accent-red', to: '/payments?status=failed' },
    { label: 'Sessions this week', count: liveWeek.length, dot: 'bg-accent-violet', to: '/live-classes' },
    { label: 'Unpublished drafts', count: drafts, dot: 'bg-accent-yellow', to: '/courses?status=draft' },
  ];

  const handleExport = () => {
    exportCsv(
      'merp-operations-summary',
      [
        { header: 'Metric', value: (r) => r.metric },
        { header: 'Value', value: (r) => r.value },
      ],
      [
        { metric: 'Net revenue (NGN)', value: A.revenue },
        { metric: 'Payment success rate (%)', value: paySuccessRate },
        { metric: 'Registered accounts', value: A.students.length },
        { metric: 'Active accounts (14d)', value: A.active },
        { metric: 'Published programs', value: published },
        { metric: 'Valid certificates', value: validCerts },
        { metric: 'Pending reviews', value: A.pendingQueue.length },
      ],
    );
    toast('Operations summary exported', 'neutral');
  };

  return (
    <AdminPage title="Dashboard" crumbs={[{ label: 'Operations' }]}>
      <Stack gap="lg" className="animate-fade-up">
        <PageHeader
          eyebrow={now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
          title={`${greeting()}, ${first}`}
          description="Executive overview of revenue, operational queues, and platform governance."
          actions={
            <>
              <Button variant="secondary" icon={Download} onClick={handleExport}>Export summary</Button>
              <Button icon={Plus} to="/courses/new">New program</Button>
            </>
          }
        />

        {/* Executive KPIs */}
        <PageGrid cols={4} gap="md">
          <StatCard
            icon={Wallet}
            accent="green"
            label="Net revenue"
            value={formatNGN(A.revenue)}
            to="/payments"
            footer={<span>{successfulPays.length} settled transactions</span>}
          >
            <Sparkbars values={weeks.map((w) => w.revK)} />
          </StatCard>
          <StatCard
            icon={CreditCard}
            accent="brand"
            label="Payment success"
            value={paySuccessRate}
            suffix="%"
            to="/payments"
            footer={<span>{failed.length} failed · {state.payments.length} total</span>}
          />
          <StatCard
            icon={Users}
            accent="blue"
            label="Registered accounts"
            value={String(A.students.length)}
            to="/students"
            footer={<span>{A.active} active · +{newStudents30} (30d)</span>}
          />
          <StatCard
            icon={ShieldCheck}
            accent="violet"
            label="Catalog & credentials"
            value={String(published)}
            suffix={` / ${state.courses.length}`}
            to="/certificates"
            footer={<span>{validCerts} active certificates</span>}
          />
        </PageGrid>

        {/* Compact Operational Attention Bar (gap-px bg-line for pixel-perfect 1px dividers) */}
        <Card padded={false} className="overflow-hidden">
          <div className="grid grid-cols-1 gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
            {actionItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="group flex items-center justify-between gap-3 bg-canvas px-4 py-3.5 transition-colors hover:bg-surface-hover"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${item.dot}`} aria-hidden />
                  <span className="truncate text-label-md text-fg-secondary group-hover:text-fg">
                    {item.label}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="rounded-md bg-subtle px-2 py-0.5 text-label-md tabular text-fg">
                    {item.count}
                  </span>
                  <ArrowRight size={14} className="text-icon-secondary transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden />
                </div>
              </Link>
            ))}
          </div>
        </Card>

        {/* Weekly Performance & Top Revenue Programs */}
        <SplitLayout ratio="2:1">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-title-lg text-fg">Weekly performance</h2>
                <p className="mt-0.5 text-body-md text-fg-secondary">
                  {chartMode === 'revenue'
                    ? `Peak week ₦${peakRevK}k · Avg ₦${avgRevK}k / week (last 8 weeks)`
                    : 'New student enrolments per week (last 8 weeks)'}
                </p>
              </div>
              <SegmentedControl
                ariaLabel="Chart metric"
                value={chartMode}
                onChange={setChartMode}
                options={[
                  { value: 'revenue', label: 'Revenue' },
                  { value: 'enrolments', label: 'Enrolments' },
                ]}
              />
            </div>
            <div className="mt-5">
              <BarChart
                data={weeks.map((w) => ({
                  label: w.label,
                  value: chartMode === 'revenue' ? w.revK : w.enrolCount,
                  detail: chartMode === 'revenue' ? w.revDetail : w.enrolDetail,
                }))}
                unit={chartMode === 'revenue' ? 'k' : ''}
                height={230}
                label={chartMode === 'revenue' ? 'Weekly revenue in thousands of naira' : 'Weekly enrolments'}
              />
            </div>
          </Card>

          <Card className="flex flex-col">
            <SectionHeader
              title="Revenue by program"
              subtitle="Top performing courses"
              action={
                <Link
                  to="/reports"
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-label-md text-fg-link transition-colors hover:bg-surface-hover"
                >
                  Reports <ArrowUpRight size={14} aria-hidden />
                </Link>
              }
            />

            {/* Multi-segment revenue mix strip */}
            <div className="mt-4 rounded-xl border border-line bg-surface/60 p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-caption text-fg-secondary">Top 5 total</span>
                <span className="text-caption font-medium text-fg-brand tabular">
                  {topFiveShare}% of academy revenue
                </span>
              </div>
              <p className="mt-0.5 text-h3 text-fg tabular">{formatNGN(topFiveTotal)}</p>
              <div className="mt-2.5 flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-chart-track">
                {topPrograms.map(({ c, revenue }, idx) => {
                  const pct = topFiveTotal > 0 ? (revenue / topFiveTotal) * 100 : 0;
                  return (
                    <div
                      key={c.id}
                      title={`${c.title}: ${formatNGN(revenue)}`}
                      className={`h-full first:rounded-l-full last:rounded-r-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${PROGRAM_COLORS[idx % PROGRAM_COLORS.length]}`}
                      style={{ width: `${pct}%` }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Interactive ranked program list */}
            <ul className="mt-3 flex flex-1 flex-col divide-y divide-line">
              {topPrograms.map(({ c, enrolments, revenue }, idx) => {
                const revShare = A.revenue > 0 ? Math.round((revenue / A.revenue) * 100) : 0;
                const barColor = PROGRAM_COLORS[idx % PROGRAM_COLORS.length];
                return (
                  <li key={c.id}>
                    <Link
                      to={`/courses/${c.id}`}
                      className="group -mx-2 flex flex-col gap-2 rounded-xl px-2.5 py-2.5 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-surface-hover"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line bg-canvas text-caption font-semibold text-fg-secondary transition-colors group-hover:border-line-focus/40 group-hover:text-fg">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-label-md text-fg transition-colors group-hover:text-fg-brand">
                              {c.title}
                            </p>
                            <p className="flex items-center gap-1.5 text-caption text-fg-tertiary">
                              <span className={`inline-block h-1.5 w-1.5 rounded-full ${barColor}`} aria-hidden />
                              <span>{enrolments} enrolled</span>
                              <span>·</span>
                              <span className="tabular">{revShare}% share</span>
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="text-label-lg text-fg tabular">{formatNGN(revenue)}</span>
                          <ChevronRight
                            size={14}
                            className="text-fg-tertiary transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-fg-brand"
                            aria-hidden
                          />
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-chart-track">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:brightness-110 ${barColor}`}
                          style={{ width: `${(revenue / maxRev) * 100}%` }}
                        />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        </SplitLayout>

        {/* Recent Team Activity & System Alerts */}
        <SplitLayout ratio="2:1">
          <Card padded={false} className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 md:px-5">
              <SectionHeader title="Recent team activity" subtitle="Latest updates across courses, reviews, and accounts" />
              <div className="flex items-center gap-2">
                <Button size="small" variant="secondary" icon={MessageSquare} onClick={() => setCommOpen(true)}>
                  Send notice
                </Button>
                <Button size="small" variant="ghost" icon={ScrollText} to="/audit">
                  View all
                </Button>
              </div>
            </div>
            <ul className="border-t border-line">
              {recentAudit.map((entry) => {
                const meta = describeAuditAction(entry.action);
                return (
                  <li key={entry.id} className="border-b border-line last:border-0">
                    <Link
                      to={entry.link || '/audit'}
                      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-hover md:px-5"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-subtle text-fg-brand">
                        <CheckCircle2 size={15} aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-label-lg text-fg">{entry.target}</p>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </div>
                        <p className="mt-0.5 truncate text-caption text-fg-secondary">
                          By {entry.actor}
                          {entry.detail ? ` · ${entry.detail}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-caption tabular-nums text-fg-tertiary">
                        {relativeDays(entry.at)}
                      </span>
                    </Link>
                  </li>
                );
              })}
              {!recentAudit.length && (
                <li className="px-5 py-6 text-body-md text-fg-secondary">No team updates recorded yet.</li>
              )}
            </ul>
          </Card>

          <Stack gap="md">
            <Card>
              <SectionHeader
                title="System alerts"
                action={
                  <Link to="/notifications" className="text-label-md text-fg-link hover:underline">
                    All
                  </Link>
                }
              />
              <ul className="mt-3 flex flex-col gap-1">
                {alerts.map((n) => {
                  const m = NOTIF_META[n.kind];
                  return (
                    <li key={n.id}>
                      <Link
                        to={n.link || '/'}
                        className="flex items-start gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-hover"
                      >
                        <CategoryIcon icon={m.icon} accent={m.accent} size="small" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-label-md">{n.title}</span>
                          <span className="block truncate text-caption text-fg-secondary">{n.body}</span>
                        </span>
                        <span className="shrink-0 text-caption text-fg-tertiary">{relativeDays(n.createdAt)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card>
              <SectionHeader title="Quick administration" />
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button size="small" variant="secondary" icon={MessageSquare} onClick={() => setCommOpen(true)} fullWidth>Send notice</Button>
                <Button size="small" variant="secondary" icon={ClipboardList} onClick={() => setProcessOpen(true)} fullWidth>Start workflow</Button>
                <Button size="small" variant="secondary" icon={BookOpen} to="/courses/new" fullWidth>New program</Button>
                <Button size="small" variant="secondary" icon={ClipboardCheck} to="/assignments" fullWidth>Review queue</Button>
                <Button size="small" variant="secondary" icon={Video} to="/live-classes" fullWidth>Live sessions</Button>
                <Button size="small" variant="secondary" icon={Settings} to="/settings" fullWidth>Settings</Button>
              </div>
            </Card>
          </Stack>
        </SplitLayout>
      </Stack>

      <CommunicationModal open={commOpen} onClose={() => setCommOpen(false)} />
      <InternalProcessModal open={processOpen} onClose={() => setProcessOpen(false)} />
    </AdminPage>
  );
}
