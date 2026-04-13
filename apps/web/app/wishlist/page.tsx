'use client';

import Link from 'next/link';
import { wishlistResponseSchema } from '@repo/validation';
import { useEffect, useState } from 'react';
import { z } from 'zod';

import { ApiError, authedApiFetch, isAuthError } from '../../lib/api';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { LoadingState } from '../../components/ui/state';

type Wishlist = z.infer<typeof wishlistResponseSchema>;

export default function WishlistPage() {
  const [authRequired, setAuthRequired] = useState(false);
  const [wishlist, setWishlist] = useState<Wishlist | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWishlist = async () => {
    const response = await authedApiFetch<unknown>('/api/v1/wishlist');
    setWishlist(wishlistResponseSchema.parse(response));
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
        const message = e instanceof ApiError ? e.message : 'Unable to load wishlist';
        setError(message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <LoadingState label="Loading wishlist…" />;
  if (authRequired) return <Alert variant="warning">Please login to view your wishlist.</Alert>;

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">My wishlist</h1>
      {error ? <Alert variant="destructive">{error}</Alert> : null}

      {wishlist?.items.length === 0 ? <p className="text-slate-600">Your wishlist is empty.</p> : null}
      <ul className="space-y-2">
        {wishlist?.items.map((item) => (
          <Card key={item.id}>
          <CardHeader className="pb-2">
            <Link href={`/products/${item.productId}`} className="font-medium underline">
              Product {item.productId}
            </Link>
            <p className="text-xs text-slate-600">Saved {item.createdAt.toLocaleString()}</p>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              disabled={submitting}
              variant="destructive"
              size="sm"
              onClick={() => {
                void (async () => {
                  setSubmitting(true);
                  setError(null);
                  try {
                    const response = await authedApiFetch<unknown>(`/api/v1/wishlist/items/${item.id}`, {
                      method: 'DELETE',
                    });
                    setWishlist(wishlistResponseSchema.parse(response));
                  } catch (e) {
                    if (isAuthError(e)) {
                      setAuthRequired(true);
                      return;
                    }
                    setError(e instanceof Error ? e.message : 'Unable to remove wishlist item');
                  } finally {
                    setSubmitting(false);
                  }
                })();
              }}
            >
              Remove
            </Button>
          </CardContent>
          </Card>
        ))}
      </ul>
    </section>
  );
}
