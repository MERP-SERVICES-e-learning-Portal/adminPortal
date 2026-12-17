import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Plus, Tag } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useToast } from '@/components/ui';
import { PaginationBar } from '@/components/PaginationBar';
import { backendApi } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

export default function CommercePage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [code, setCode] = useState('');
  const [discountPct, setDiscountPct] = useState('20');
  const [maxUses, setMaxUses] = useState('100');

  const { data, isFetching, refetch } = useQuery({
    queryKey: ['commerce', page],
    queryFn: ({ signal }) => backendApi.commerce.listOrders({ page, limit: 20, signal }),
  });

  const createCoupon = useMutation({
    mutationFn: () =>
      backendApi.commerce.createCoupon({
        code: code.trim().toUpperCase(),
        discountPct: Number(discountPct) || 20,
        maxUses: Number(maxUses) || 100,
      }),
    onSuccess: () => {
      toast('Promo coupon created');
      setCode('');
      void queryClient.invalidateQueries({ queryKey: ['commerce'] });
    },
    onError: (err) => {
      toast(err instanceof ApiError ? err.message : 'Failed to create coupon', 'danger');
    },
  });

  const handleCouponSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    createCoupon.mutate();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="E-Commerce, Revenue & Coupons"
        description="Real-time paid orders, automatic course enrollments, and promotional discount codes."
        actions={
          <Button variant="secondary" onClick={() => void refetch()} loading={isFetching}>
            Refresh
          </Button>
        }
      />

      {data && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-caption text-fg-secondary">
              <CreditCard size={15} /> Total Paid Revenue
            </div>
            <div className="mt-2 text-title-lg font-semibold tabular">
              ${(data.totalRevenueCents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <p className="mt-1 text-caption text-fg-tertiary">{data.paidOrdersCount} paid orders</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 text-caption text-fg-secondary">
              <Tag size={15} /> Active Promo Coupons
            </div>
            <div className="mt-2 text-title-lg font-semibold tabular">{data.coupons.length}</div>
            <p className="mt-1 text-caption text-fg-tertiary">Instant checkout discount validation</p>
          </Card>
        </div>
      )}

      <Card className="space-y-4 p-5">
        <h2 className="text-title-sm font-semibold">Create Promo Coupon</h2>
        <form onSubmit={handleCouponSubmit} className="grid gap-3 md:grid-cols-3">
          <TextInput
            label="Coupon Code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="LAUNCH25"
          />
          <TextInput
            label="Discount %"
            type="number"
            value={discountPct}
            onChange={(e) => setDiscountPct(e.target.value)}
          />
          <TextInput
            label="Max Uses"
            type="number"
            value={maxUses}
            onChange={(e) => setMaxUses(e.target.value)}
          />
          <div className="md:col-span-3">
            <Button type="submit" icon={Plus} loading={createCoupon.isPending}>
              Create coupon
            </Button>
          </div>
        </form>
      </Card>

      {!data || data.orders.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No orders yet"
          description="Learner checkouts and paid orders will appear here automatically."
        />
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {data.orders.map((o) => (
            <div key={o.id} className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-fg">{o.user.fullName}</span>
                  <Badge tone={o.status === 'PAID' ? 'success' : 'warning'}>{o.status}</Badge>
                  {o.coupon && <Badge tone="brand">{o.coupon.code} (-{o.coupon.discountPct}%)</Badge>}
                </div>
                <p className="text-caption text-fg-secondary">
                  {o.course.title} · ${(o.amountCents / 100).toFixed(2)} {o.currency}
                </p>
              </div>
              <span className="text-caption text-fg-tertiary">
                {new Date(o.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </Card>
      )}

      {data && (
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
