import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Building2, CreditCard, Download, Eye, Landmark, Receipt, Search, TrendingUp,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useModal } from '@/components/ui';
import { PaginationBar } from '@/components/PaginationBar';
import { backendApi } from '@/lib/backendApi';
import { exportCsv } from '@/lib/csv';
import { useAuth } from '@/store/AuthContext';

export default function FinanceTrackerPage() {
  const { user } = useAuth();
  const modal = useModal();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAID' | 'PENDING' | 'FAILED'>('ALL');

  const { data, isFetching, refetch } = useQuery({
    queryKey: ['finance', 'orders', page],
    queryFn: ({ signal }) => backendApi.commerce.listOrders({ page, limit: 25, signal }),
  });

  const orders = data?.orders ?? [];

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.user.fullName.toLowerCase().includes(q) ||
        o.user.email.toLowerCase().includes(q) ||
        o.course.title.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q)
      );
    });
  }, [orders, query, statusFilter]);

  const paidOrders = useMemo(() => orders.filter((o) => o.status === 'PAID'), [orders]);
  const avgOrderCents = useMemo(() => {
    if (!data?.paidOrdersCount) return 0;
    return Math.round(data.totalRevenueCents / data.paidOrdersCount);
  }, [data]);
  const discountedCount = useMemo(() => orders.filter((o) => Boolean(o.coupon)).length, [orders]);

  const courseBreakdown = useMemo(() => {
    const map = new Map<string, { title: string; revenueCents: number; count: number }>();
    for (const o of paidOrders) {
      const existing = map.get(o.course.title) ?? { title: o.course.title, revenueCents: 0, count: 0 };
      existing.revenueCents += o.amountCents;
      existing.count += 1;
      map.set(o.course.title, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.revenueCents - a.revenueCents).slice(0, 5);
  }, [paidOrders]);

  const maxCourseRevenue = courseBreakdown[0]?.revenueCents || 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account & Finance Tracker"
        description="Monitor organization revenue, paid course enrollments, transaction ledger entries, and financial exports."
        actions={
          <div className="flex flex-wrap gap-2">
            {filteredOrders.length > 0 && (
              <Button
                variant="secondary"
                icon={Download}
                onClick={() =>
                  exportCsv(
                    `finance-ledger-page-${page}.csv`,
                    [
                      { header: 'Transaction ID', value: (o) => o.id },
                      { header: 'Learner', value: (o) => o.user.fullName },
                      { header: 'Email', value: (o) => o.user.email },
                      { header: 'Course', value: (o) => o.course.title },
                      { header: 'Amount', value: (o) => (o.amountCents / 100).toFixed(2) },
                      { header: 'Currency', value: (o) => o.currency },
                      { header: 'Status', value: (o) => o.status },
                      { header: 'Coupon', value: (o) => o.coupon?.code ?? '' },
                      { header: 'Date', value: (o) => o.createdAt },
                    ],
                    filteredOrders,
                  )
                }
              >
                Export Ledger CSV
              </Button>
            )}
            <Button variant="secondary" onClick={() => void refetch()} loading={isFetching}>
              Refresh
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Total Paid Revenue</span>
            <Landmark size={16} className="text-fg-brand" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">
            ${((data?.totalRevenueCents ?? 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
          <p className="mt-0.5 text-caption text-fg-secondary">
            {data?.paidOrdersCount ?? 0} settled orders
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Average Order Value</span>
            <TrendingUp size={16} className="text-fg-success" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">
            ${(avgOrderCents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
          <p className="mt-0.5 text-caption text-fg-secondary">Per paid enrollment</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Promo Redemptions</span>
            <Receipt size={16} className="text-accent-blue" aria-hidden />
          </div>
          <p className="mt-2 text-kpi tabular text-fg">{discountedCount}</p>
          <p className="mt-0.5 text-caption text-fg-secondary">Orders on current page</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-caption text-fg-secondary">
            <span>Account Entity</span>
            <Building2 size={16} className="text-fg-secondary" aria-hidden />
          </div>
          <p className="mt-2 truncate text-title-lg font-semibold text-fg">
            {user?.organization?.name || 'MERP Organization'}
          </p>
          <p className="mt-0.5 text-caption text-fg-secondary">
            Role: {user?.role || 'ADMIN'}
          </p>
        </Card>
      </div>

      {courseBreakdown.length > 0 && (
        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-title-lg text-fg">Revenue by Course</h2>
            <Badge tone="neutral">Top {courseBreakdown.length} on page</Badge>
          </div>
          <div className="space-y-3">
            {courseBreakdown.map((item) => {
              const pct = Math.max(4, Math.round((item.revenueCents / maxCourseRevenue) * 100));
              return (
                <div key={item.title} className="space-y-1">
                  <div className="flex items-center justify-between text-body-sm">
                    <span className="truncate font-medium text-fg">{item.title}</span>
                    <span className="tabular text-fg-secondary">
                      ${(item.revenueCents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })} ({item.count})
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-title-lg text-fg">Transaction Ledger</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-60">
              <TextInput
                label=""
                placeholder="Search learner, course, or ID..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                leadingIcon={Search}
              />
            </div>
            <div className="flex rounded-lg border border-line bg-surface p-0.5">
              {(['ALL', 'PAID', 'PENDING', 'FAILED'] as const).map((status) => (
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
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No ledger transactions found"
            description="Paid learner enrollments and checkout transactions will appear here."
          />
        ) : (
          <div className="divide-y divide-line">
            {filteredOrders.map((o) => (
              <div
                key={o.id}
                className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-fg">{o.user.fullName}</span>
                    <Badge tone={o.status === 'PAID' ? 'success' : o.status === 'FAILED' ? 'danger' : 'highlight'}>
                      {o.status}
                    </Badge>
                    {o.coupon && (
                      <Badge tone="brand">
                        {o.coupon.code} (-{o.coupon.discountPct}%)
                      </Badge>
                    )}
                  </div>
                  <p className="truncate text-caption text-fg-secondary">
                    {o.course.title} · {o.user.email} · {new Date(o.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-title-md font-semibold tabular text-fg">
                    ${(o.amountCents / 100).toFixed(2)} {o.currency}
                  </span>
                  <Button
                    size="small"
                    variant="secondary"
                    icon={Eye}
                    onClick={() =>
                      void modal.inspect({
                        title: `Transaction ${o.id.slice(0, 8)}`,
                        subtitle: `${o.course.title} · ${new Date(o.createdAt).toLocaleString()}`,
                        badge: {
                          label: o.status,
                          tone: o.status === 'PAID' ? 'success' : o.status === 'FAILED' ? 'danger' : 'highlight',
                        },
                        details: [
                          { label: 'Transaction ID', value: o.id, mono: true },
                          { label: 'Learner', value: o.user.fullName },
                          { label: 'Email', value: o.user.email },
                          { label: 'Course', value: o.course.title },
                          { label: 'Amount', value: `$${(o.amountCents / 100).toFixed(2)} ${o.currency}` },
                          {
                            label: 'Promo Coupon',
                            value: o.coupon ? `${o.coupon.code} (${o.coupon.discountPct}% off)` : 'None',
                          },
                          { label: 'Account', value: user?.organization?.name || 'MERP Organization' },
                        ],
                      })
                    }
                  >
                    Inspect
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {data && data.totalPages > 1 && (
        <PaginationBar
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
