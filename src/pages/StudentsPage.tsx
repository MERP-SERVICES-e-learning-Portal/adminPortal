import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, Ban, CheckCircle2, Mail, UserCheck, Users } from 'lucide-react';
import {
  Avatar, Badge, Button, Card, DataTable, Dialog, EmptyState, FilterToolbar,
  ProgressBar, SearchField, SectionHeader, SegmentedControl, StatCard, useToast,
  type DataColumn,
} from '@/components/ui';
import { AdminPage, useAdmin, type StudentRow } from '@/layouts/AdminShell';
import { CourseStatusBadge, StatusBadge } from '@/components/StatusBadges';
import { courseProgress, meetsCompletion } from '@/store/AdminStore';
import { findActivity } from '@/data/content';
import { getCourseById } from '@/data/courses';
import { PAYMENT_STATUS, type AssignmentStatus } from '@/lib/status';
import { filterByQuery, formatDate, formatDateTime, formatNGN, relativeDays } from '@/lib/utils';

/** Students — accounts, enrolments and progress (PRD §3.2). */
export default function AdminStudents() {
  const A = useAdmin();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [f, setF] = useState<'all' | 'active' | 'inactive' | 'review'>('all');

  const rows = useMemo(() => {
    const byStatus = A.students.filter((s) => f === 'all' || (f === 'active' ? s.active : f === 'inactive' ? !s.active : s.pending > 0));
    return filterByQuery(byStatus, q, (s) => [s.name, s.email])
      .sort((a, b) => +new Date(b.lastActive) - +new Date(a.lastActive));
  }, [A.students, f, q]);

  const columns: DataColumn<StudentRow>[] = [
    {
      key: 'student',
      header: 'Student',
      sortValue: (s) => s.name,
      render: (s) => (
        <Link to={`/students/${s.id}`} onClick={(e) => e.stopPropagation()} tabIndex={-1} className="flex items-center gap-2.5">
          <Avatar name={s.name} size={30} accent="neutral" />
          <span className="min-w-0">
            <span className="block truncate text-label-lg">{s.name}</span>
            <span className="block truncate text-caption text-fg-secondary">{s.email}</span>
          </span>
        </Link>
      ),
    },
    {
      key: 'courses',
      header: 'Courses',
      align: 'right',
      hideBelow: 'sm',
      sortValue: (s) => s.courses.length,
      render: (s) => <span className="text-body-md tabular">{s.courses.length}</span>,
    },
    {
      key: 'progress',
      header: 'Avg. progress',
      hideBelow: 'md',
      sortValue: (s) => s.avgProgress,
      render: (s) => (
        <div className="flex w-32 items-center gap-2">
          <ProgressBar value={s.avgProgress} size="sm" label={`${s.name} average progress`} />
          <span className="w-9 text-right text-label-sm tabular">{Math.round(s.avgProgress)}%</span>
        </div>
      ),
    },
    {
      key: 'pending',
      header: 'Pending',
      hideBelow: 'lg',
      sortValue: (s) => s.pending,
      render: (s) => (s.pending ? <Badge tone="highlight">{s.pending}</Badge> : <span className="text-fg-tertiary">—</span>),
    },
    {
      key: 'spent',
      header: 'Spent',
      align: 'right',
      hideBelow: 'lg',
      sortValue: (s) => s.spent,
      render: (s) => <span className="text-body-md tabular">{formatNGN(s.spent)}</span>,
    },
    {
      key: 'active',
      header: 'Last active',
      hideBelow: 'md',
      sortValue: (s) => s.lastActive,
      render: (s) => <span className="text-body-md text-fg-secondary">{relativeDays(s.lastActive)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (s) => (s.active ? 1 : 0),
      render: (s) => (s.active ? <Badge tone="success" dot>Active</Badge> : <Badge tone="neutral" dot>Deactivated</Badge>),
    },
  ];

  return (
    <AdminPage title="Students" heading="Students" description={`${A.students.length} registered · ${A.active} active in the last 14 days`}>
      <DataTable
        data={rows}
        columns={columns}
        rowKey={(s) => s.id}
        onRowClick={(s) => navigate(`/students/${s.id}`)}
        rowAriaLabel={(s) => `${s.name}, open student`}
        toolbar={
          <FilterToolbar
            left={
              <SegmentedControl
                ariaLabel="Filter students"
                value={f}
                onChange={setF}
                options={[
                  { value: 'all', label: 'All', count: A.students.length },
                  { value: 'active', label: 'Active', count: A.students.filter((s) => s.active).length },
                  { value: 'inactive', label: 'Deactivated', count: A.students.filter((s) => !s.active).length },
                  { value: 'review', label: 'Awaiting review', count: A.students.filter((s) => s.pending > 0).length },
                ]}
              />
            }
            right={<SearchField value={q} onChange={setQ} placeholder="Search name or email" className="w-full md:w-64" shadow={false} />}
          />
        }
        empty={{ icon: Users, title: 'No students match', description: 'Try another filter or search term.' }}
      />
    </AdminPage>
  );
}

/* ------------------------------------------------------------------ */
export function AdminStudentDetail() {
  const { studentId = '' } = useParams();
  const A = useAdmin();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const s = A.students.find((x) => x.id === studentId);
  if (!s) return <AdminPage title="Student"><EmptyState title="Student not found" action={<Button to="/students">Back to students</Button>} /></AdminPage>;
  const subs = A.queue.filter((x) => x.userId === s.id && x.status !== 'superseded');
  const payments = A.state.payments.filter((p) => p.userId === s.id).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const certs = A.state.certificates.filter((c) => c.userId === s.id);

  return (
    <AdminPage title={s.name} crumbs={[{ label: 'Students', to: '/students' }]}
      heading={<span className="flex flex-wrap items-center gap-3"><Avatar name={s.name} size={40} accent="neutral" />{s.name}{s.active ? <Badge tone="success" dot>Active</Badge> : <Badge tone="neutral" dot>Deactivated</Badge>}</span>}
      description={`${s.email} · joined ${formatDate(s.createdAt)} · last active ${relativeDays(s.lastActive).toLowerCase()}`}
      actions={<>
        <Button variant="secondary" icon={Mail} onClick={() => toast(`Email to ${s.email} (demo)`, 'neutral')}>Email</Button>
        {s.active ? <Button variant="danger" icon={Ban} onClick={() => setConfirm(true)}>Deactivate</Button> : <Button icon={UserCheck} onClick={() => { A.setUserActive(s.id, true); toast('Account reactivated'); }}>Reactivate</Button>}
      </>}>
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatCard icon={Users} accent="brand" label="Courses" value={String(s.courses.length)} />
          <StatCard icon={CheckCircle2} accent="green" label="Avg. progress" value={s.avgProgress.toFixed(1)} suffix="%" />
          <StatCard icon={Award} accent="yellow" label="Certificates" value={String(certs.filter((c) => c.status === 'valid').length)} />
          <StatCard icon={Mail} accent="blue" label="Total spent" value={formatNGN(s.spent)} />
        </div>

        <Card padded={false} className="overflow-hidden">
          <div className="px-4 py-3 md:px-5"><SectionHeader title="Enrolments & progress" /></div>
          <ul className="border-t border-line">
            {s.courses.map((c) => {
              const p = courseProgress(A.state, s.id, c);
              const eligible = meetsCompletion(A.state, s.id, c);
              const cert = certs.find((x) => x.courseId === c.id && x.status === 'valid');
              return (
                <li key={c.id} className="grid gap-3 border-b border-line px-4 py-3 last:border-0 md:grid-cols-[minmax(0,1fr)_180px_120px_auto] md:items-center md:px-5">
                  <div className="min-w-0"><Link to={`/courses/${c.id}`} className="block truncate text-label-lg hover:text-fg-brand">{c.title}</Link><p className="text-caption text-fg-secondary">{p.approvedTasks}/{p.totalTasks} tasks approved · {p.lessonsDone} lessons watched</p></div>
                  <div className="flex items-center gap-2"><ProgressBar value={p.pct} size="sm" tone={p.pct >= 100 ? 'success' : 'brand'} label={`${c.title} progress`} /><span className="w-9 text-right text-label-sm tabular">{Math.round(p.pct)}%</span></div>
                  <CourseStatusBadge status={p.status} />
                  <div className="md:text-right">
                    {cert ? <Badge tone="success" icon={Award}>Certified</Badge>
                      : <Button size="small" variant={eligible ? 'primary' : 'ghost'} onClick={() => { A.issueCertificate(s.id, c.id); toast(eligible ? 'Certificate issued' : 'Certificate issued manually (rules overridden)'); }}>{eligible ? 'Issue certificate' : 'Issue manually'}</Button>}
                  </div>
                </li>
              );
            })}
            {!s.courses.length && <li className="px-5 py-6 text-body-md text-fg-secondary">No enrolments yet.</li>}
          </ul>
        </Card>

        <div className="grid gap-5 xl:grid-cols-2 [&>*]:min-w-0">
          <Card padded={false} className="overflow-hidden">
            <div className="px-4 py-3 md:px-5"><SectionHeader title="Submissions" subtitle={`${subs.length} total`} /></div>
            <ul className="border-t border-line">
              {subs.slice(0, 8).map((x) => (
                <li key={x.id}>
                  <Link to={`/assignments/${x.id}`} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0 hover:bg-surface md:px-5">
                    <span className="min-w-0 flex-1"><span className="block truncate text-label-md">{findActivity(x.activityId)?.activity.title}</span><span className="block truncate text-caption text-fg-secondary">Attempt {x.attempt} · {formatDateTime(x.submittedAt)}{x.review ? ` · ${x.review.score}/${x.review.maxScore}` : ''}</span></span>
                    <StatusBadge status={x.status as AssignmentStatus} />
                  </Link>
                </li>
              ))}
              {!subs.length && <li className="px-5 py-6 text-body-md text-fg-secondary">No submissions yet.</li>}
            </ul>
          </Card>
          <Card padded={false} className="overflow-hidden">
            <div className="px-4 py-3 md:px-5"><SectionHeader title="Payments" /></div>
            <ul className="border-t border-line">
              {payments.map((p) => (
                <li key={p.ref} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0 md:px-5">
                  <span className="min-w-0 flex-1"><span className="block truncate text-label-md">{getCourseById(p.courseId)?.title}</span><span className="block text-caption text-fg-secondary">{p.ref} · {p.provider} · {formatDate(p.createdAt)}</span></span>
                  <span className="text-label-md tabular">{formatNGN(p.amount)}</span>
                  <Badge tone={PAYMENT_STATUS[p.status].tone} dot>{PAYMENT_STATUS[p.status].label}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Deactivate account?" size="sm"
        footer={<><Button variant="secondary" onClick={() => setConfirm(false)}>Cancel</Button><Button variant="danger" icon={Ban} onClick={() => { A.setUserActive(s.id, false); setConfirm(false); toast(`${s.name} deactivated`, 'neutral'); }}>Deactivate</Button></>}>
        <p className="text-body-lg text-fg-secondary">{s.name} won’t be able to log in until you reactivate the account. Their progress, submissions and certificates are kept.</p>
      </Dialog>
    </AdminPage>
  );
}
