'use client';

import { wishlistAddItemSchema, wishlistResponseSchema } from '@repo/validation';
import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';

import { authedApiFetch, isAuthError } from '../lib/api';
import { Button } from './ui/button';

type WishlistToggleButtonProps = {
  productId: string;
  compact?: boolean;
};

export const WishlistToggleButton = ({ productId, compact = false }: WishlistToggleButtonProps) => {
  const [authRequired, setAuthRequired] = useState(false);
  const [wishlistItemId, setWishlistItemId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWishlist = async () => {
    const response = await authedApiFetch<unknown>('/api/v1/wishlist');
    const parsed = wishlistResponseSchema.parse(response);
    const item = parsed.items.find((entry) => entry.productId === productId);
    setWishlistItemId(item?.id ?? null);
  };

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        await loadWishlist();
        setAuthRequired(false);
      } catch (e) {
        if (isAuthError(e)) {
          setAuthRequired(true);
          return;
        }
        setError(e instanceof Error ? e.message : 'Unable to load wishlist state');
      } finally {
        setLoading(false);
      }
    })();
  }, [productId]);

  const isInWishlist = Boolean(wishlistItemId);

  return (
    <div className="space-y-1">
      <Button
        type="button"
        disabled={loading || submitting}
        size="sm"
        variant="outline"
        onClick={() => {
          void (async () => {
            setSubmitting(true);
            setError(null);
            try {
              if (!isInWishlist) {
                const payload = wishlistAddItemSchema.parse({ productId });
                const response = await authedApiFetch<unknown>('/api/v1/wishlist/items', {
                  method: 'POST',
                  body: JSON.stringify(payload),
                });
                const parsed = wishlistResponseSchema.parse(response);
                const item = parsed.items.find((entry) => entry.productId === productId);
                setWishlistItemId(item?.id ?? null);
                return;
              }

              await authedApiFetch(`/api/v1/wishlist/items/${wishlistItemId}`, { method: 'DELETE' });
              setWishlistItemId(null);
            } catch (e) {
              if (isAuthError(e)) {
                setAuthRequired(true);
                setError('Login required for wishlist');
                return;
              }
              setError(e instanceof Error ? e.message : 'Wishlist request failed');
            } finally {
              setSubmitting(false);
            }
          })();
        }}
      >
        <Heart className="size-3.5" aria-hidden />
        {loading ? 'Loading…' : submitting ? 'Saving…' : isInWishlist ? 'Remove wishlist' : 'Add wishlist'}
      </Button>
      {!compact && authRequired ? <p className="text-xs text-slate-500">Login to save this product.</p> : null}
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
};
