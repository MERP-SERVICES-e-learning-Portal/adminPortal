import { useState } from 'react';
import { ClipboardCheck, Download, TrendingUp, Users, Wallet } from 'lucide-react';
import {
  BarChart, Button, Card, DataTable, EmptyState, PageGrid, ProgressBar, SectionHeader,
  SegmentedControl, Select, SplitLayout, Stack, StatCard, useToast,
  type DataColumn,
} from '@/components/ui';
import { AdminPage, useAdmin } from '@/layouts/AdminShell';
import { courseProgress, meetsCompletion } from '@/store/AdminStore';
import type { Course } from '@/data/courses';
import { DAY_MS, exportCsv, formatNGN } from '@/lib/utils';

type Range = '30' | '90' | 'all';

type CoursePerfRow = {
  c: Course;
  enrolments: number;
  revenue: number;
  submissions: number;
  approvalRate: number;
  avgScore: number;
  avgProgress: number;
  completionRate: number;
  attempts: number;
  success: number;
};

export default function AdminReports() {
  const A = useAdmin();
  const toast = useToast();
  const [course, setCourse] = useState('all');
  const [range, setRange] = useState<Range>('90');
  const since = range === 'all' ? 0 : Date.now() - Number(range) * DAY_MS;
  const inRange = (iso: string) => +new Date(iso) >= since;
  const { state } = A;
  const courses = state.courses.filter((c) => course === 'all' || c.id === course);

  const rows: CoursePerfRow[] = courses.map((c) => {
    const en = state.enrolments.filter((e) => e.courseId === c.id && inRange(e.enrolledAt));
    const pays = state.payments.filter((p) => p.courseId === c.id && inRange(p.createdAt));
    const revenue = pays.filter((p) => p.status === 'success').reduce((n, p) => n + p.amount, 0);
    const subs = state.submissions.filter((x) => x.courseId === c.id && inRange(x.submittedAt));
    const reviewed = subs.filter((x) => x.review);
    const approved = reviewed.filter((x) => x.review!.decision === 'approved');
    const avgScore = approved.length
      ? approved.reduce((n, x) => n + (x.review!.score / x.review!.maxScore) * 100, 0) / approved.length
      : 0;
    const avgProgress = en.length
      ? en.reduce((n, e) => n + courseProgress(state, e.userId, c).pct, 0) / en.length
      : 0;
    const completed = en.filter((e) => meetsCompletion(state, e.userId, c)).length;
    return {
      c,
      enrolments: en.length,
      revenue,
      submissions: subs.length,
      approvalRate: reviewed.length ? (approved.length / reviewed.length) * 100 : 0,
      avgScore,
      avgProgress,
      completionRate: en.length ? (completed / en.length) * 100 : 0,
      attempts: pays.length,
      success: pays.filter((p) => p.status === 'success').length,
    };
  });

  const sum = (k: 'enrolments' | 'revenue' | 'submissions' | 'attempts' | 'success') => rows.reduce((n, r) => n + r[k], 0);
  const reviewedAll = state.submissions.filter((x) => x.review && inRange(x.submittedAt) && courses.some((c) => c.id === x.courseId));
  const approvalAll = reviewedAll.length ? (reviewedAll.filter((x) => x.review!.decision === 'approved').length / reviewedAll.length) * 100 : 0;
  const enrolAll = sum('enrolments');
  const completionAll = enrolAll ? (rows.reduce((n, r) => n + (r.completionRate / 100) * r.enrolments, 0) / enrolAll) * 100 : 0;
  const chart = rows
    .filter((r) => r.revenue > 0 || course !== 'all')
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8)
    .map((r) => ({ label: r.c.title.split(/[\s:&]+/).slice(0, 2).join(' '), value: Math.round(r.revenue / 1000), detail: r.c.title }));

  const handleExport = () => {
    exportCsv('merp-course-reports', [
      { header: 'Course', value: (r) => r.c.title },
      { header: 'Enrolments', value: (r) => r.enrolments },
      { header: 'Revenue (NGN)', value: (r) => r.revenue },
      { header: 'Submissions', value: (r) => r.submissions },
      { header: 'Approval rate (%)', value: (r) => (r.submissions ? r.approvalRate.toFixed(0) : '') },
      { header: 'Avg score (%)', value: (r) => (r.avgScore ? r.avgScore.toFixed(0) : '') },
      { header: 'Completion (%)', value: (r) => (r.enrolments ? r.completionRate.toFixed(0) : '') },
    ], rows);
    toast('Course performance report exported', 'neutral');
  };

  const columns: DataColumn<CoursePerfRow>[] = [
    { key: 'course', header: 'Course', sortValue: (r) => r.c.title, render: (r) => <span className="text-label-lg">{r.c.title}</span> },
    { key: 'enrolments', header: 'Enrolments', align: 'right', sortValue: (r) => r.enrolments, render: (r) => <span className="text-body-md tabular">{r.enrolments}</span> },
    { key: 'revenue', header: 'Revenue', align: 'right', sortValue: (r) => r.revenue, render: (r) => <span className="text-body-md tabular">{formatNGN(r.revenue)}</span> },
    { key: 'submissions', header: 'Submissions', align: 'right', hideBelow: 'sm', sortValue: (r) => r.submissions, render: (r) => <span className="text-body-md tabular">{r.submissions}</span> },
    { key: 'approval', header: 'Approval rate', align: 'right', hideBelow: 'md', sortValue: (r) => r.approvalRate, render: (r) => <span className="text-body-md tabular">{r.submissions ? `${r.approvalRate.toFixed(0)}%` : '—'}</span> },
    { key: 'score', header: 'Avg. score', align: 'right', hideBelow: 'lg', sortValue: (r) => r.avgScore, render: (r) => <span className="text-body-md tabular">{r.avgScore ? `${r.avgScore.toFixed(0)}%` : '—'}</span> },
    { key: 'completion', header: 'Completion', align: 'right', sortValue: (r) => r.completionRate, render: (r) => <span className="text-body-md tabular">{r.enrolments ? `${r.completionRate.toFixed(0)}%` : '—'}</span> },
  ];

  return (
    <AdminPage
      title="Reports & Analytics"
      heading="Reports & analytics"
      description="Learning outcomes, engagement and revenue"
      actions={
        <>
          <Select
            aria-label="Course"
            wrapperClassName="w-full sm:w-56"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            options={[{ value: 'all', label: 'All courses' }, ...state.courses.map((c) => ({ value: c.id, label: c.title }))]}
          />
          <Button variant="secondary" icon={Download} onClick={handleExport}>Export CSV</Button>
        </>
      }
    >
      <Stack gap="lg">
        <SegmentedControl
          ariaLabel="Date range"
          value={range}
          onChange={setRange}
          options={[{ value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }, { value: 'all', label: 'All time' }]}
        />

        <PageGrid cols={4} gap="sm">
          <StatCard icon={Users} accent="blue" label="Enrolments" value={String(enrolAll)} footer={<span>{sum('success')} paid purchases</span>} />
          <StatCard icon={Wallet} accent="green" label="Revenue" value={formatNGN(sum('revenue'))} footer={<span>{sum('attempts') ? ((sum('success') / sum('attempts')) * 100).toFixed(0) : 0}% payment success</span>} />
          <StatCard icon={ClipboardCheck} accent="brand" label="Approval rate" value={approvalAll.toFixed(1)} suffix="%" footer={<span>{reviewedAll.length} reviewed submissions</span>} />
          <StatCard icon={TrendingUp} accent="violet" label="Course completion" value={completionAll.toFixed(1)} suffix="%" footer={<span>{state.certificates.filter((c) => c.status === 'valid').length} certificates</span>} />
        </PageGrid>

        <SplitLayout ratio="2:1">
          <Card>
            <SectionHeader title="Revenue by course" subtitle="₦ thousands, selected period" />
            <div className="mt-4">
              {chart.length ? <BarChart data={chart} unit="k" height={220} label="Revenue by course in thousands of naira" /> : <EmptyState icon={Wallet} title="No revenue in this period" />}
            </div>
          </Card>
          <Card>
            <SectionHeader title="Average progress" subtitle="Across enrolled students" />
            <ul className="mt-4 flex flex-col gap-3.5">
              {rows.filter((r) => r.enrolments).sort((a, b) => b.avgProgress - a.avgProgress).map((r) => (
                <li key={r.c.id}>
                  <div className="flex justify-between gap-3 text-body-md">
                    <span className="truncate">{r.c.title}</span>
                    <span className="shrink-0 tabular text-fg-secondary">{Math.round(r.avgProgress)}%</span>
                  </div>
                  <ProgressBar className="mt-1.5" value={r.avgProgress} size="sm" label={`${r.c.title} average progress`} />
                </li>
              ))}
              {!rows.some((r) => r.enrolments) && <li className="text-body-md text-fg-secondary">No enrolments in this period.</li>}
            </ul>
          </Card>
        </SplitLayout>

        <DataTable
          data={rows}
          columns={columns}
          rowKey={(r) => r.c.id}
          toolbar={
            <div className="px-4 py-3.5 md:px-5">
              <SectionHeader title="Course performance" />
            </div>
          }
        />
      </Stack>
    </AdminPage>
  );
}
