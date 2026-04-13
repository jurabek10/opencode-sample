'use client';

import Link from 'next/link';
import {
  cartResponseSchema,
  checkoutDiscountApplyResponseSchema,
  checkoutDiscountApplySchema,
  checkoutDiscountValidationResponseSchema,
  checkoutDiscountValidateSchema,
  orderDetailResponseSchema,
  placeOrderSchema,
} from '@repo/validation';
import { useEffect, useState } from 'react';
import { z } from 'zod';

import { ApiError, authedApiFetch, isAuthError } from '../../lib/api';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { LoadingState } from '../../components/ui/state';

type Cart = z.infer<typeof cartResponseSchema>;
type OrderDetail = z.infer<typeof orderDetailResponseSchema>;
type DiscountValidation = z.infer<typeof checkoutDiscountValidationResponseSchema>;
type DiscountApply = z.infer<typeof checkoutDiscountApplyResponseSchema>;

export default function CheckoutPage() {
  const [authRequired, setAuthRequired] = useState(false);
  const [cart, setCart] = useState<Cart | null>(null);
  const [placedOrder, setPlacedOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [discountSubmitting, setDiscountSubmitting] = useState(false);
  const [discountSource, setDiscountSource] = useState<'coupon' | 'promotion'>('coupon');
  const [couponCode, setCouponCode] = useState('');
  const [promotionId, setPromotionId] = useState('');
  const [discountValidation, setDiscountValidation] = useState<DiscountValidation | null>(null);
  const [appliedDiscount, setAppliedDiscount] = useState<DiscountApply | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await authedApiFetch<unknown>('/api/v1/cart');
        setCart(cartResponseSchema.parse(response));
        setAuthRequired(false);
      } catch (e) {
        if (isAuthError(e)) {
          setAuthRequired(true);
          return;
        }
        const message = e instanceof ApiError ? e.message : 'Unable to load checkout cart';
        setError(message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <LoadingState label="Loading checkout…" />;
  if (authRequired) return <Alert variant="warning">Please login to continue to checkout.</Alert>;

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Checkout</h1>
      {error ? <Alert variant="destructive">{error}</Alert> : null}

      <Card>
      <CardContent className="space-y-1 p-4">
        <p className="text-sm text-slate-700">Items in cart: {cart?.totals.itemCount ?? 0}</p>
        <p className="text-sm text-slate-700">Subtotal: {(cart?.totals.subtotalAmount ?? 0).toFixed(2)} {cart?.currency ?? 'USD'}</p>
      </CardContent>
      </Card>

      <Button
        type="button"
        disabled={submitting || !cart || cart.items.length === 0}
        onClick={() => {
          void (async () => {
            setSubmitting(true);
            setError(null);
            try {
              const payload = placeOrderSchema.parse({});
              const response = await authedApiFetch<unknown>('/api/v1/orders/checkout', {
                method: 'POST',
                headers: {
                  'idempotency-key': crypto.randomUUID(),
                },
                body: JSON.stringify(payload),
              });
              setPlacedOrder(orderDetailResponseSchema.parse(response));
                setDiscountValidation(null);
                setAppliedDiscount(null);
              } catch (e) {
                if (isAuthError(e)) {
                  setAuthRequired(true);
                  return;
                }
                const message = e instanceof Error ? e.message : 'Unable to place order';
                setError(message);
              } finally {
              setSubmitting(false);
            }
          })();
        }}
      >
        {submitting ? 'Placing order…' : 'Place order'}
      </Button>

      {placedOrder ? (
        <Alert variant="success">
          <p className="font-medium text-emerald-900">Order placed: {placedOrder.orderNumber}</p>
          <p>Status: {placedOrder.status}</p>
          <Link className="underline" href={`/account/orders/${placedOrder.id}`}>
            View order details
          </Link>
        </Alert>
      ) : null}

      {placedOrder ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Apply coupon or promotion</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
          <p className="text-sm text-slate-600">Discounts can be applied before payment is confirmed.</p>

          <form
            className="space-y-2"
            action={(formData) => {
              if (!placedOrder) return;

              const action = String(formData.get('discountAction') ?? 'validate');
              const source = String(formData.get('source') ?? 'coupon');
              const coupon = String(formData.get('couponCode') ?? '').trim();
              const promotion = String(formData.get('promotionId') ?? '').trim();

              const payloadResult =
                action === 'validate'
                  ? checkoutDiscountValidateSchema.safeParse({
                      orderId: placedOrder.id,
                      couponCode: source === 'coupon' ? coupon : undefined,
                      promotionId: source === 'promotion' ? promotion : undefined,
                    })
                  : checkoutDiscountApplySchema.safeParse({
                      orderId: placedOrder.id,
                      couponCode: source === 'coupon' ? coupon : undefined,
                      promotionId: source === 'promotion' ? promotion : undefined,
                    });

              if (!payloadResult.success) {
                setError(payloadResult.error.issues[0]?.message ?? 'Invalid discount payload');
                return;
              }

              void (async () => {
                setDiscountSubmitting(true);
                setError(null);
                try {
                  if (action === 'validate') {
                    const response = await authedApiFetch<unknown>('/api/v1/promotions/checkout/discounts/validate', {
                      method: 'POST',
                      body: JSON.stringify(payloadResult.data),
                    });
                    const parsed = checkoutDiscountValidationResponseSchema.parse(response);
                    setDiscountValidation(parsed);
                    return;
                  }

                  const response = await authedApiFetch<unknown>('/api/v1/promotions/checkout/discounts/apply', {
                    method: 'POST',
                    body: JSON.stringify(payloadResult.data),
                  });
                  const parsed = checkoutDiscountApplyResponseSchema.parse(response);
                  setAppliedDiscount(parsed);
                  setDiscountValidation(null);
                  setPlacedOrder((previous) => (previous ? { ...previous, totalAmount: parsed.newTotalAmount } : previous));
                } catch (e) {
                  if (isAuthError(e)) {
                    setAuthRequired(true);
                    return;
                  }
                  setError(e instanceof Error ? e.message : 'Unable to process discount');
                } finally {
                  setDiscountSubmitting(false);
                }
              })();
            }}
          >
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Discount source</legend>
              <div className="flex flex-wrap gap-4 text-sm">
                <div className="inline-flex items-center gap-2">
                  <input
                    id="discount-source-coupon"
                    type="radio"
                    name="source"
                    value="coupon"
                    checked={discountSource === 'coupon'}
                    onChange={() => setDiscountSource('coupon')}
                  />
                  <Label htmlFor="discount-source-coupon">Coupon code</Label>
                </div>
                <div className="inline-flex items-center gap-2">
                  <input
                    id="discount-source-promotion"
                    type="radio"
                    name="source"
                    value="promotion"
                    checked={discountSource === 'promotion'}
                    onChange={() => setDiscountSource('promotion')}
                  />
                  <Label htmlFor="discount-source-promotion">Promotion ID</Label>
                </div>
              </div>
            </fieldset>

            {discountSource === 'coupon' ? (
              <div className="space-y-1">
                <Label htmlFor="coupon-code">Coupon code</Label>
                <Input
                  id="coupon-code"
                  name="couponCode"
                  placeholder="e.g. WELCOME10"
                  value={couponCode}
                  onChange={(event) => setCouponCode(event.target.value.toUpperCase())}
                />
              </div>
            ) : (
              <div className="space-y-1">
                <Label htmlFor="promotion-id">Promotion ID</Label>
                <Input
                  id="promotion-id"
                  name="promotionId"
                  placeholder="Promotion UUID"
                  value={promotionId}
                  onChange={(event) => setPromotionId(event.target.value)}
                />
              </div>
            )}

            <div className="flex gap-2">
              <Button
                type="submit"
                name="discountAction"
                value="validate"
                disabled={discountSubmitting}
                variant="outline"
              >
                {discountSubmitting ? 'Working…' : 'Validate'}
              </Button>
              <Button
                type="submit"
                name="discountAction"
                value="apply"
                disabled={discountSubmitting}
              >
                {discountSubmitting ? 'Working…' : 'Apply discount'}
              </Button>
            </div>
          </form>

          {discountValidation ? (
            <Alert>
              <p className="font-medium">{discountValidation.valid ? 'Discount is valid' : 'Discount is not applicable'}</p>
              <p>
                {discountValidation.label} • {discountValidation.discountAmount} {discountValidation.currency}
              </p>
            </Alert>
          ) : null}

          {appliedDiscount ? (
            <Alert variant="success">
              <p className="font-medium">Discount applied</p>
              <p>
                New total: {appliedDiscount.newTotalAmount} {placedOrder.currency}
              </p>
            </Alert>
          ) : null}
          </CardContent>
        </Card>
      ) : null}
    </section>
  );
}
