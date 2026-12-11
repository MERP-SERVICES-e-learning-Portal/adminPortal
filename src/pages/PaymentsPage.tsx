import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Award, CreditCard, Download, RotateCcw, Wallet, XCircle } from 'lucide-react';
import { PAYMENT_STATUS } from '@/lib/status';
import {
  Badge, Button, Checkbox, CopyButton, DataTable, Dialog, FilterToolbar, Menu,
  PageGrid, SearchField, SegmentedControl, Stack, StatCard, TextArea, useToast,
  type DataColumn,
} from '@/components/ui';
import { AdminPage, useAdmin } from '@/layouts/AdminShell';
import { getCourseById } from '@/data/courses';
import type { Payment } from '@/store/AdminStore';
import { exportCsv, filterByQuery, formatDate, formatDateTime, formatNGN } from '@/lib/utils';

export default function AdminPayments() {
  const A = useAdmin();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') || 'all') as Payment['status'] | 'all';
  const [q, setQ] = useState(params.get('q') || '');
  const [refundRef, setRefundRef] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [removeAccess, setRemoveAccess] = useState(true);

  const name = (id: string) => A.state.users.find((u) => u.id === id)?.name || '—';

  const rows = useMemo(() => {
    const byStatus = A.state.payments.filter((p) => status === 'all' || p.status === status);
    return filterByQuery(byStatus, q, (p) => [p.ref, name(p.userId), getCourseById(p.courseId)?.title, p.provider])
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  }, [A.state.payments, A.state.users, status, q]);

  const ok = A.state.payments.filter((p) => p.status === 'success');
  const failed = A.state.payments.filter((p) => p.status === 'failed');
  const refunded = A.state.payments.filter((p) => p.status === 'refunded');
  const rate = A.state.payments.length ? ((ok.length + refunded.length) / A.state.payments.length) * 100 : 0;

  const toRefund = A.state.payments.find((p) => p.ref === refundRef);
  const hasCert = !!toRefund && A.state.certificates.some((c) => c.userId === toRefund.userId && c.courseId === toRefund.courseId && c.status === 'valid');
  const openRefund = (ref: string) => { setRefundRef(ref); setReason(''); setRemoveAccess(true); };
  const confirmRefund = () => {
    if (!toRefund) return;
    const r = A.refundPayment(toRefund.ref, reason, removeAccess);
    if (!r.ok) { toast(r.error, 'danger'); return; }
    toast(removeAccess ? 'Refunded — course access removed and student notified' : 'Refunded — student keeps access', 'neutral');
    setRefundRef(null);
  };
  const count = (s: Payment['status'] | 'all') => A.state.payments.filter((p) => s === 'all' || p.status === s).length;

  const handleExport = () => {
    exportCsv('merp-payments', [
      { header: 'Reference', value: (p) => p.ref },
      { header: 'Student', value: (p) => name(p.userId) },
      { header: 'Course', value: (p) => getCourseById(p.courseId)?.title || '' },
      { header: 'Provider', value: (p) => p.provider },
      { header: 'Amount (NGN)', value: (p) => p.amount },
      { header: 'Status', value: (p) => p.status },
      { header: 'Date', value: (p) => p.createdAt },
    ], rows);
    toast(`Exported ${rows.length} payment${rows.length === 1 ? '' : 's'}`, 'neutral');
  };

  const columns: DataColumn<Payment>[] = [
    {
      key: 'ref',
      header: 'Reference',
      sortValue: (p) => p.ref,
      render: (p) => (
        <span className="inline-flex items-center gap-1.5">
          <span className="mono-id text-fg">{p.ref}</span>
          <CopyButton value={p.ref} label="Copy reference" />
        </span>
      ),
    },
    {
      key: 'student',
      header: 'Student',
      sortValue: (p) => name(p.userId),
      render: (p) => (
        <Link to={`/students/${p.userId}`} className="text-label-lg hover:text-fg-brand">
          {name(p.userId)}
        </Link>
      ),
    },
    {
      key: 'course',
      header: 'Course',
      hideBelow: 'md',
      sortValue: (p) => getCourseById(p.courseId)?.title || '',
      render: (p) => <span className="text-body-md text-fg-secondary">{getCourseById(p.courseId)?.title}</span>,
    },
    {
      key: 'provider',
      header: 'Provider',
      hideBelow: 'lg',
      sortValue: (p) => p.provider,
      render: (p) => <span className="text-body-md text-fg-secondary">{p.provider}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      hideBelow: 'sm',
      sortValue: (p) => p.createdAt,
      render: (p) => <span className="text-body-md tabular text-fg-secondary">{formatDateTime(p.createdAt)}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      sortValue: (p) => p.amount,
      render: (p) => <span className="text-label-md tabular">{formatNGN(p.amount)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (p) => p.status,
      render: (p) => (
        <div>
          <Badge tone={PAYMENT_STATUS[p.status].tone} dot>{PAYMENT_STATUS[p.status].label}</Badge>
          {p.refund && (
            <span className="mt-0.5 block text-caption text-fg-secondary">
              {p.refund.accessRemoved ? 'Access removed' : 'Access kept'} · {formatDate(p.refund.at)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (p) =>
        p.status === 'success' ? (
          <Menu label={`Actions for ${p.ref}`} items={[{ label: 'Refund payment', icon: RotateCcw, danger: true, onSelect: () => openRefund(p.ref) }]} />
        ) : null,
    },
  ];

  return (
    <AdminPage
      title="Payments"
      heading="Payments"
      description="Course purchases in Nigerian Naira via Paystack and Flutterwave"
      actions={<Button variant="secondary" icon={Download} onClick={handleExport}>Export CSV</Button>}
    >
      <Stack gap="lg">
        <PageGrid cols={4} gap="sm">
          <StatCard icon={Wallet} accent="green" label="Revenue (net)" value={formatNGN(A.revenue)} footer={<span>{ok.length} successful{refunded.length ? ` · ${refunded.length} refunded` : ''}</span>} />
          <StatCard icon={CreditCard} accent="brand" label="Payment success rate" value={rate.toFixed(1)} suffix="%" footer={<span>{A.state.payments.length} attempts</span>} />
          <StatCard icon={XCircle} accent="red" label="Failed payments" value={String(failed.length)} footer={<span>{formatNGN(failed.reduce((n, p) => n + p.amount, 0))} not collected</span>} />
          <StatCard icon={Award} accent="yellow" label="Avg. order value" value={formatNGN(ok.length ? A.revenue / ok.length : 0)} footer={<span>Individual courses</span>} />
        </PageGrid>

        <DataTable
          data={rows}
          columns={columns}
          rowKey={(p) => p.ref}
          toolbar={
            <FilterToolbar
              left={
                <SegmentedControl
                  ariaLabel="Filter payments"
                  value={status}
                  onChange={(v) => setParams(v === 'all' ? {} : { status: v }, { replace: true })}
                  options={[
                    { value: 'all', label: 'All', count: count('all') },
                    { value: 'success', label: 'Successful', count: count('success') },
                    { value: 'pending', label: 'Pending', count: count('pending') },
                    { value: 'failed', label: 'Failed', count: count('failed') },
                    { value: 'refunded', label: 'Refunded', count: count('refunded') },
                  ]}
                />
              }
              right={<SearchField value={q} onChange={setQ} placeholder="Search reference or student" className="w-full md:w-64" shadow={false} />}
            />
          }
          empty={{ icon: CreditCard, title: 'No payments in this view' }}
        />

        <p className="text-caption text-fg-tertiary">
          Payments are verified server-side in production; repeated provider callbacks never create duplicate enrolments. Refunds are recorded here; the money is returned through the provider’s dashboard.
        </p>
      </Stack>

      <Dialog
        open={!!toRefund}
        onClose={() => setRefundRef(null)}
        title="Refund payment?"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRefundRef(null)}>Cancel</Button>
            <Button variant="danger" icon={RotateCcw} onClick={confirmRefund}>Refund {toRefund ? formatNGN(toRefund.amount) : ''}</Button>
          </>
        }
      >
        {toRefund && (
          <div className="flex flex-col gap-4">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-md bg-surface px-3 py-2.5 text-body-md">
              <dt className="text-fg-secondary">Student</dt><dd>{name(toRefund.userId)}</dd>
              <dt className="text-fg-secondary">Course</dt><dd>{getCourseById(toRefund.courseId)?.title}</dd>
              <dt className="text-fg-secondary">Amount</dt><dd className="tabular">{formatNGN(toRefund.amount)} · {toRefund.provider} · {toRefund.ref}</dd>
            </dl>
            <TextArea label="Reason (optional)" placeholder="e.g. Requested within the 7-day window" value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-[64px]" />
            <Checkbox
              label="Also remove course access"
              checked={removeAccess}
              onChange={setRemoveAccess}
              description={`The course leaves the student’s list. Their progress is kept if they buy again.${hasCert ? ' Their certificate for this course will be revoked.' : ''}`}
            />
            <p className="text-caption text-fg-tertiary">The student is notified. This is recorded in the audit log and can’t be undone here.</p>
          </div>
        )}
      </Dialog>
    </AdminPage>
  );
}
