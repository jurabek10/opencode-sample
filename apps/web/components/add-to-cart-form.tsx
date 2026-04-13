'use client';

import { cartAddItemSchema } from '@repo/validation';
import { useState } from 'react';

import { authedApiFetch, isAuthError } from '../lib/api';
import { Button } from './ui/button';
import { Input } from './ui/input';

export const AddToCartForm = ({ variantId }: { variantId: string }) => {
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  return (
    <form
      className="mt-2 flex items-center gap-2"
      action={() => {
        const payload = cartAddItemSchema.safeParse({ variantId, quantity });
        if (!payload.success) {
          setError(payload.error.issues[0]?.message ?? 'Invalid cart input');
          setSuccess(null);
          return;
        }

        void (async () => {
          setLoading(true);
          setError(null);
          setSuccess(null);
          try {
            await authedApiFetch('/api/v1/cart/items', {
              method: 'POST',
              body: JSON.stringify(payload.data),
            });
            setSuccess('Added to cart');
          } catch (e) {
            if (isAuthError(e)) {
              setError('Login required to add items');
              return;
            }
            setError(e instanceof Error ? e.message : 'Unable to add item');
          } finally {
            setLoading(false);
          }
        })();
      }}
    >
      <Input
        aria-label="Quantity"
        type="number"
        min={1}
        max={99}
        value={quantity}
        onChange={(event) => {
          setQuantity(Number(event.target.value));
        }}
        className="h-9 w-16"
      />
      <Button type="submit" variant="outline" size="sm" disabled={loading}>
        {loading ? 'Adding…' : 'Add to cart'}
      </Button>
      {error ? <span className="text-xs text-red-600">{error}</span> : null}
      {success ? <span className="text-xs text-emerald-700">{success}</span> : null}
    </form>
  );
};
