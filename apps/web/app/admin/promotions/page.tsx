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
import { Textarea } from '../../../components/ui/textarea';
import { ApiError } from '../../../lib/api';
import { createAdminPromotion, fetchAdminPromotions, updateAdminPromotion } from '../../../lib/admin-api';

type PromotionsState = Awaited<ReturnType<typeof fetchAdminPromotions>>;

export default function AdminPromotionsPage() {
  return (
    <AdminGuard>
      {({ token }) => <AdminPromotionsContent token={token} />}
    </AdminGuard>
  );
}

const AdminPromotionsContent = ({ token }: { token: string }) => {
  const [state, setState] = useState<PromotionsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPromotions = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchAdminPromotions(token, { limit: 20 });
      setState(response);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to load promotions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPromotions();
  }, [token]);

  const onCreatePromotion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const discountType = String(form.get('discountType')) as 'percent' | 'fixed';

    setSubmitting(true);
    setError(null);
    try {
      await createAdminPromotion(token, {
        name: String(form.get('name') ?? ''),
        description: String(form.get('description') ?? '') || undefined,
        discountType,
        discountValue: String(form.get('discountValue') ?? ''),
        currency: discountType === 'fixed' ? String(form.get('currency') ?? '').toUpperCase() || undefined : undefined,
        isActive: true,
      });
      event.currentTarget.reset();
      await loadPromotions();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to create promotion');
    } finally {
      setSubmitting(false);
    }
  };

  const togglePromotion = async (promotionId: string, isActive: boolean) => {
    setError(null);
    try {
      await updateAdminPromotion(token, promotionId, { isActive: !isActive });
      await loadPromotions();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to update promotion');
    }
  };

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-medium">Promotions</h2>
      {error ? <Alert variant="destructive">{error}</Alert> : null}

      <form onSubmit={onCreatePromotion} className="grid gap-2 rounded border bg-white p-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="promotion-name">Promotion name</Label>
          <Input id="promotion-name" name="name" required placeholder="Spring Sale" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="promotion-discount-type">Discount type</Label>
          <Select id="promotion-discount-type" name="discountType" defaultValue="percent">
            <option value="percent">Percent</option>
            <option value="fixed">Fixed</option>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="promotion-discount-value">Discount value</Label>
          <Input id="promotion-discount-value" name="discountValue" required type="number" step="0.01" min="0.01" placeholder="15" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="promotion-currency">Currency (for fixed)</Label>
          <Input id="promotion-currency" name="currency" maxLength={3} placeholder="USD" />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="promotion-description">Description (optional)</Label>
          <Textarea id="promotion-description" name="description" rows={2} placeholder="Optional description" />
        </div>
        <Button type="submit" disabled={submitting} className="sm:col-span-2">
          {submitting ? 'Creating promotion…' : 'Create promotion'}
        </Button>
      </form>

      {loading ? <p className="text-sm text-slate-600">Loading promotions…</p> : null}
      {!loading && !state?.data.length ? <p className="text-sm text-slate-600">No promotions yet.</p> : null}

      <ul className="space-y-2">
        {state?.data.map((promotion) => (
          <Card key={promotion.id}>
            <CardContent className="p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium">{promotion.name}</p>
                <p className="text-slate-600">
                  {promotion.discountType === 'percent'
                    ? `${promotion.discountValue}%`
                    : `${promotion.discountValue} ${promotion.currency ?? ''}`.trim()}
                </p>
                {promotion.description ? <p className="text-xs text-slate-500">{promotion.description}</p> : null}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  void togglePromotion(promotion.id, promotion.isActive);
                }}
              >
                {promotion.isActive ? <Badge variant="warning">Deactivate</Badge> : <Badge variant="success">Activate</Badge>}
              </Button>
            </div>
            </CardContent>
          </Card>
        ))}
      </ul>
    </section>
  );
};
