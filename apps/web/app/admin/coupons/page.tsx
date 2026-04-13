'use client';

import { FormEvent, useEffect, useState } from 'react';

import { AdminGuard } from '../../../components/admin-guard';
import { Alert } from '../../../components/ui/alert';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card, CardContent } from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select } from '../../../components/ui/select';
import { ApiError } from '../../../lib/api';
import { createAdminCoupon, fetchAdminCoupons, updateAdminCoupon } from '../../../lib/admin-api';

type CouponsState = Awaited<ReturnType<typeof fetchAdminCoupons>>;

export default function AdminCouponsPage() {
  return (
    <AdminGuard>
      {({ token }) => <AdminCouponsContent token={token} />}
    </AdminGuard>
  );
}

const AdminCouponsContent = ({ token }: { token: string }) => {
  const [state, setState] = useState<CouponsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCoupons = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchAdminCoupons(token, { limit: 20 });
      setState(response);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to load coupons');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCoupons();
  }, [token]);

  const onCreateCoupon = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const discountType = String(form.get('discountType')) as 'percent' | 'fixed';

    setSubmitting(true);
    setError(null);
    try {
      await createAdminCoupon(token, {
        code: String(form.get('code') ?? '').toUpperCase(),
        discountType,
        discountValue: String(form.get('discountValue') ?? ''),
        currency: discountType === 'fixed' ? String(form.get('currency') ?? '').toUpperCase() || undefined : undefined,
        isActive: true,
      });
      event.currentTarget.reset();
      await loadCoupons();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to create coupon');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleCoupon = async (couponId: string, isActive: boolean) => {
    setError(null);
    try {
      await updateAdminCoupon(token, couponId, { isActive: !isActive });
      await loadCoupons();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to update coupon');
    }
  };

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-medium">Coupons</h2>
      {error ? <Alert variant="destructive">{error}</Alert> : null}

      <form onSubmit={onCreateCoupon} className="grid gap-2 rounded border bg-white p-4 sm:grid-cols-4">
        <div className="space-y-1">
          <Label htmlFor="coupon-code">Coupon code</Label>
          <Input id="coupon-code" name="code" required placeholder="WELCOME10" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="coupon-discount-type">Discount type</Label>
          <Select id="coupon-discount-type" name="discountType" defaultValue="percent">
            <option value="percent">Percent</option>
            <option value="fixed">Fixed</option>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="coupon-discount-value">Discount value</Label>
          <Input id="coupon-discount-value" name="discountValue" required type="number" step="0.01" min="0.01" placeholder="10" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="coupon-currency">Currency (for fixed)</Label>
          <Input id="coupon-currency" name="currency" maxLength={3} placeholder="USD" />
        </div>
        <Button type="submit" disabled={submitting} className="sm:col-span-4">
          {submitting ? 'Creating coupon…' : 'Create coupon'}
        </Button>
      </form>

      {loading ? <p className="text-sm text-slate-600">Loading coupons…</p> : null}
      {!loading && !state?.data.length ? <p className="text-sm text-slate-600">No coupons yet.</p> : null}

      <ul className="space-y-2">
        {state?.data.map((coupon) => (
          <Card key={coupon.id}>
            <CardContent className="p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium">{coupon.code}</p>
                <p className="text-slate-600">
                  {coupon.discountType === 'percent' ? `${coupon.discountValue}%` : `${coupon.discountValue} ${coupon.currency ?? ''}`.trim()} · used{' '}
                  {coupon.usageCount}
                  {coupon.usageLimit ? `/${coupon.usageLimit}` : ''}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  void toggleCoupon(coupon.id, coupon.isActive);
                }}
              >
                {coupon.isActive ? <Badge variant="warning">Deactivate</Badge> : <Badge variant="success">Activate</Badge>}
              </Button>
            </div>
            </CardContent>
          </Card>
        ))}
      </ul>
    </section>
  );
};
