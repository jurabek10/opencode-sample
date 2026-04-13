'use client';

import { cartAddItemSchema, cartResponseSchema, cartUpdateItemSchema } from '@repo/validation';
import { useEffect, useState } from 'react';
import { z } from 'zod';

import { ApiError, authedApiFetch, isAuthError } from '../../lib/api';
import { Alert } from '../../components/ui/alert';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { LoadingState } from '../../components/ui/state';

type Cart = z.infer<typeof cartResponseSchema>;

const formatMoney = (amount: number, currency: string | null) => `${amount.toFixed(2)} ${currency ?? 'USD'}`;

export default function CartPage() {
  const [authRequired, setAuthRequired] = useState(false);
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCart = async () => {
    const response = await authedApiFetch<unknown>('/api/v1/cart');
    setCart(cartResponseSchema.parse(response));
  };

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        await loadCart();
        setAuthRequired(false);
      } catch (e) {
        if (isAuthError(e)) {
          setAuthRequired(true);
          return;
        }
        const message = e instanceof ApiError ? e.message : 'Unable to load cart';
        setError(message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const runMutation = async (request: () => Promise<void>) => {
    setSubmitting(true);
    setError(null);
    try {
      await request();
      await loadCart();
      setAuthRequired(false);
    } catch (e) {
      if (isAuthError(e)) {
        setAuthRequired(true);
        return;
      }
      const message = e instanceof Error ? e.message : 'Request failed';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading cart…" />;
  if (authRequired) return <Alert variant="warning">Please login to manage your cart.</Alert>;

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Cart</h1>

      <Card>
      <CardHeader>
        <CardTitle>Add item</CardTitle>
      </CardHeader>
      <CardContent>
      <form
        className="space-y-3"
        action={(formData) => {
          const parsed = cartAddItemSchema.safeParse({
            variantId: String(formData.get('variantId') ?? ''),
            quantity: String(formData.get('quantity') ?? ''),
          });

          if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? 'Invalid add item input');
            return;
          }

          void runMutation(async () => {
            await authedApiFetch('/api/v1/cart/items', {
              method: 'POST',
              body: JSON.stringify(parsed.data),
            });
          });
        }}
      >
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="variantId">Variant UUID</Label>
            <Input id="variantId" name="variantId" placeholder="Variant UUID" required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="quantity">Quantity</Label>
            <Input id="quantity" name="quantity" type="number" min={1} max={99} defaultValue={1} required />
          </div>
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add to cart'}
        </Button>
      </form>
      </CardContent>
      </Card>

      {error ? <Alert variant="destructive">{error}</Alert> : null}

      {cart ? (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Active cart</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitting || cart.items.length === 0}
              onClick={() => {
                void runMutation(async () => {
                  await authedApiFetch('/api/v1/cart/items', { method: 'DELETE' });
                });
              }}
            >
              Clear cart
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
          <p className="text-sm text-slate-600">
            <Badge variant="secondary">{cart.totals.itemCount} items</Badge> Subtotal {formatMoney(cart.totals.subtotalAmount, cart.currency)}
          </p>
          {cart.items.length === 0 ? <p className="text-sm text-slate-600">Your cart is empty.</p> : null}
          <ul className="space-y-2">
            {cart.items.map((item) => (
              <li key={item.id} className="rounded border p-3">
                <p className="text-sm">Variant: {item.variantId}</p>
                <p className="text-xs text-slate-600">
                  Unit: {item.unitPrice} {item.currency}
                </p>
                <form
                  className="mt-2 flex flex-wrap items-center gap-2"
                  action={(formData) => {
                    const parsed = cartUpdateItemSchema.safeParse({ quantity: String(formData.get('quantity') ?? '') });
                    if (!parsed.success) {
                      setError(parsed.error.issues[0]?.message ?? 'Invalid quantity');
                      return;
                    }

                    void runMutation(async () => {
                      await authedApiFetch(`/api/v1/cart/items/${item.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify(parsed.data),
                      });
                    });
                  }}
                >
                  <Label htmlFor={`quantity-${item.id}`} className="text-xs text-slate-600">
                    Quantity
                  </Label>
                  <Input
                    id={`quantity-${item.id}`}
                    name="quantity"
                    type="number"
                    min={1}
                    max={99}
                    defaultValue={item.quantity}
                    className="w-24"
                  />
                  <Button type="submit" variant="outline" size="sm" disabled={submitting}>
                    Update
                  </Button>
                  <Button
                    type="button"
                    disabled={submitting}
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      void runMutation(async () => {
                        await authedApiFetch(`/api/v1/cart/items/${item.id}`, { method: 'DELETE' });
                      });
                    }}
                  >
                    Remove
                  </Button>
                </form>
              </li>
            ))}
          </ul>
          </CardContent>
        </Card>
      ) : null}
    </section>
  );
}
