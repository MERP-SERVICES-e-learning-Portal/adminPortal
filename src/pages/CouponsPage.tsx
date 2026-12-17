import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, TextInput, useModal } from '@/components/ui';
import { backendApi } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

export default function CouponsPage() {
  const modal = useModal();
  const queryClient = useQueryClient();
  const [code, setCode] = useState('');
  const [discountPct, setDiscountPct] = useState('20');
  const [maxUses, setMaxUses] = useState('100');

  const { data, isFetching, refetch } = useQuery({
    queryKey: ['commerce', 'coupons'],
    queryFn: ({ signal }) => backendApi.commerce.listOrders({ page: 1, limit: 10, signal }),
  });

  const createCoupon = useMutation({
    mutationFn: () =>
      backendApi.commerce.createCoupon({
        code: code.trim().toUpperCase(),
        discountPct: Number(discountPct) || 20,
        maxUses: Number(maxUses) || 100,
      }),
    onSuccess: () => {
      const createdCode = code.trim().toUpperCase();
      setCode('');
      void queryClient.invalidateQueries({ queryKey: ['commerce'] });
      void queryClient.invalidateQueries({ queryKey: ['finance'] });
      void modal.response({
        tone: 'success',
        badge: 'Active Coupon',
        title: 'Promo Coupon Created',
        message: 'The promotional code is now active for learner checkout.',
        details: [
          { label: 'Code', value: createdCode, mono: true },
          { label: 'Discount', value: `${Number(discountPct) || 20}%` },
          { label: 'Max Redemptions', value: `${Number(maxUses) || 100}` },
        ],
      });
    },
    onError: (err) => {
      void modal.response({
        tone: 'danger',
        title: 'Could Not Create Coupon',
        message: err instanceof ApiError ? err.message : 'Failed to create promotional coupon.',
      });
    },
  });

  const handleCouponSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    createCoupon.mutate();
  };

  const coupons = data?.coupons ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Coupons & Promos"
        description="Create promotional discount codes and monitor redemption limits across course checkouts."
        actions={
          <Button variant="secondary" onClick={() => void refetch()} loading={isFetching}>
            Refresh
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Tag size={18} className="text-fg-brand" aria-hidden />
            <h2 className="text-title-lg text-fg">Create Promo Coupon</h2>
          </div>
          <form onSubmit={handleCouponSubmit} className="space-y-3">
            <TextInput
              label="Coupon Code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="LAUNCH25"
            />
            <div className="grid gap-3 sm:grid-cols-2">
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
            </div>
            <Button type="submit" icon={Plus} loading={createCoupon.isPending}>
              Create Coupon
            </Button>
          </form>
        </Card>

        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-title-lg text-fg">Configured Coupons</h2>
            <Badge tone="brand">{coupons.length}</Badge>
          </div>
          {coupons.length === 0 && !isFetching ? (
            <EmptyState
              icon={Tag}
              title="No promo coupons yet"
              description="Create your first promotional code on the left to offer checkout discounts."
            />
          ) : (
            <div className="divide-y divide-line">
              {coupons.map((c) => {
                const pct = c.maxUses > 0 ? Math.min(100, Math.round((c.usedCount / c.maxUses) * 100)) : 0;
                return (
                  <div key={c.id} className="space-y-2 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="mono-id font-semibold text-fg">{c.code}</span>
                        <Badge tone={c.isActive ? 'success' : 'neutral'}>
                          {c.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                        <Badge tone="brand">-{c.discountPct}%</Badge>
                      </div>
                      <span className="text-caption tabular text-fg-secondary">
                        {c.usedCount} / {c.maxUses} used
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
