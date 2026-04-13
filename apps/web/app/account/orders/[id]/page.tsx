'use client';

import {
  orderDetailResponseSchema,
  orderIdParamSchema,
  paymentConfirmResponseSchema,
  paymentConfirmSchema,
  paymentCreateAttemptResponseSchema,
  paymentCreateAttemptSchema,
} from '@repo/validation';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';

import { ApiError, authedApiFetch, isAuthError } from '../../../../lib/api';
import { Alert } from '../../../../components/ui/alert';
import { Badge } from '../../../../components/ui/badge';
import { Button } from '../../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../../../components/ui/card';
import { Input } from '../../../../components/ui/input';
import { Label } from '../../../../components/ui/label';
import { LoadingState } from '../../../../components/ui/state';

type OrderDetail = z.infer<typeof orderDetailResponseSchema>;
type PaymentResult = z.infer<typeof paymentCreateAttemptResponseSchema>;

export default function AccountOrderDetailPage() {
  const rawParams = useParams();
  const parsedParams = useMemo(() => orderIdParamSchema.safeParse({ id: rawParams.id }), [rawParams.id]);
  const orderId = parsedParams.success ? parsedParams.data.id : null;

  const [authRequired, setAuthRequired] = useState(false);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [paymentResult, setPaymentResult] = useState<PaymentResult | null>(null);
  const [providerReference, setProviderReference] = useState('');
  const [confirmSuccess, setConfirmSuccess] = useState(true);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = async (id: string) => {
    const response = await authedApiFetch<unknown>(`/api/v1/orders/${id}`);
    setOrder(orderDetailResponseSchema.parse(response));
  };

  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      setError('Invalid order id');
      return;
    }

    void (async () => {
      setLoading(true);
      setError(null);
      try {
        await loadOrder(orderId);
        setAuthRequired(false);
      } catch (e) {
        if (isAuthError(e)) {
          setAuthRequired(true);
          return;
        }
        const message = e instanceof ApiError ? e.message : 'Unable to load order detail';
        setError(message);
      } finally {
        setLoading(false);
      }
    })();
  }, [orderId]);

  if (loading) return <LoadingState label="Loading order…" />;
  if (authRequired) return <Alert variant="warning">Please login to view this order.</Alert>;
  if (!orderId || !parsedParams.success) return <Alert variant="destructive">Invalid order id.</Alert>;

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Order details</h1>
      {error ? <Alert variant="destructive">{error}</Alert> : null}

      {order ? (
        <Card>
        <CardContent className="space-y-2 p-4 text-sm">
          <p className="font-medium">{order.orderNumber}</p>
          <p>
            Status: <Badge variant="secondary">{order.status}</Badge> • Payment: <Badge variant="outline">{order.paymentStatus}</Badge>
          </p>
          <p>
            Total: {order.totalAmount} {order.currency}
          </p>
          <p className="text-slate-600">Placed {order.placedAt.toLocaleString()}</p>
        </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Items</CardTitle>
        </CardHeader>
        <CardContent>
        {order?.items.length ? (
          <ul className="space-y-1 text-sm">
            {order.items.map((item) => (
              <li key={item.id}>
                {item.title} (x{item.quantity}) — {item.lineTotal} {item.currency}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-600">No items found for this order.</p>
        )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Payment flow</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
        <Button
          type="button"
          disabled={submitting || !order}
          variant="outline"
          onClick={() => {
            if (!order) return;
            void (async () => {
              setSubmitting(true);
              setError(null);
              try {
                const payload = paymentCreateAttemptSchema.parse({ orderId: order.id, provider: 'mock' });
                const response = await authedApiFetch<unknown>('/api/v1/payments/attempts', {
                  method: 'POST',
                  body: JSON.stringify(payload),
                });
                setPaymentResult(paymentCreateAttemptResponseSchema.parse(response));
              } catch (e) {
                if (isAuthError(e)) {
                  setAuthRequired(true);
                  return;
                }
                setError(e instanceof Error ? e.message : 'Unable to create payment attempt');
              } finally {
                setSubmitting(false);
              }
            })();
          }}
        >
          {submitting ? 'Working…' : 'Create payment attempt'}
        </Button>

        {paymentResult ? (
          <Alert>
            <p>Payment: {paymentResult.payment.id}</p>
            <p>Status: {paymentResult.payment.status}</p>
            <p>
              Amount: {paymentResult.payment.amount} {paymentResult.payment.currency}
            </p>
          </Alert>
        ) : null}

        <form
          className="flex flex-col gap-2"
          action={(formData) => {
            if (!paymentResult) {
              setError('Create payment attempt first');
              return;
            }

            const payload = paymentConfirmSchema.safeParse({
              providerReference: String(formData.get('providerReference') ?? '') || undefined,
              success: formData.get('success') === 'on',
            });

            if (!payload.success) {
              setError(payload.error.issues[0]?.message ?? 'Invalid payment confirmation input');
              return;
            }

            setProviderReference(String(formData.get('providerReference') ?? ''));
            setConfirmSuccess(formData.get('success') === 'on');

            void (async () => {
              setSubmitting(true);
              setError(null);
              try {
                const response = await authedApiFetch<unknown>(`/api/v1/payments/${paymentResult.payment.id}/confirm`, {
                  method: 'POST',
                  headers: {
                    'idempotency-key': crypto.randomUUID(),
                  },
                  body: JSON.stringify(payload.data),
                });
                setPaymentResult(paymentConfirmResponseSchema.parse(response));
                await loadOrder(orderId);
              } catch (e) {
                if (isAuthError(e)) {
                  setAuthRequired(true);
                  return;
                }
                setError(e instanceof Error ? e.message : 'Unable to confirm payment');
              } finally {
                setSubmitting(false);
              }
            })();
          }}
        >
          <Label htmlFor="providerReference" className="text-xs text-slate-600">
            Provider reference (optional)
          </Label>
          <Input
            id="providerReference"
            name="providerReference"
            placeholder="Provider reference (optional)"
            value={providerReference}
            onChange={(event) => {
              setProviderReference(event.target.value);
            }}
          />
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              name="success"
              type="checkbox"
              checked={confirmSuccess}
              onChange={(event) => {
                setConfirmSuccess(event.target.checked);
              }}
            />
            Mark payment as successful
          </label>
          <Button type="submit" disabled={submitting || !paymentResult}>
            {submitting ? 'Confirming…' : 'Confirm payment'}
          </Button>
        </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Status history</CardTitle>
        </CardHeader>
        <CardContent>
        <ul className="space-y-1 text-sm">
          {order?.statusHistory.map((status) => (
            <li key={status.id}>
              {status.status} — {status.note ?? 'No note'} ({status.createdAt.toLocaleString()})
            </li>
          ))}
        </ul>
        </CardContent>
      </Card>
    </section>
  );
}
