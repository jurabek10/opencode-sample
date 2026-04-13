'use client';

import Link from 'next/link';
import { ordersListQuerySchema, ordersListResponseSchema } from '@repo/validation';
import { useEffect, useState } from 'react';
import { z } from 'zod';

import { ApiError, authedApiFetch, isAuthError } from '../../../lib/api';
import { Alert } from '../../../components/ui/alert';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card, CardContent } from '../../../components/ui/card';
import { LoadingState } from '../../../components/ui/state';

type OrdersListResponse = z.infer<typeof ordersListResponseSchema>;

export default function AccountOrdersPage() {
  const [authRequired, setAuthRequired] = useState(false);
  const [orders, setOrders] = useState<OrdersListResponse['data']>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = async (cursor?: string) => {
    const query = ordersListQuerySchema.parse({ limit: 5, cursor });
    const params = new URLSearchParams({ limit: String(query.limit) });
    if (query.cursor) {
      params.set('cursor', query.cursor);
    }

    const response = await authedApiFetch<unknown>(`/api/v1/orders?${params.toString()}`);
    return ordersListResponseSchema.parse(response);
  };

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchOrders();
        setOrders(result.data);
        setHasNext(result.pageInfo.hasNext);
        setNextCursor(result.pageInfo.nextCursor);
        setAuthRequired(false);
      } catch (e) {
        if (isAuthError(e)) {
          setAuthRequired(true);
          return;
        }
        const message = e instanceof ApiError ? e.message : 'Unable to load orders';
        setError(message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <LoadingState label="Loading orders…" />;
  if (authRequired) return <Alert variant="warning">Please login to view your orders.</Alert>;

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">My orders</h1>
      {error ? <Alert variant="destructive">{error}</Alert> : null}

      {orders.length === 0 ? <p className="text-slate-600">No orders yet.</p> : null}
      <ul className="space-y-2">
        {orders.map((order) => (
          <Card key={order.id}>
          <CardContent className="space-y-1 p-4">
            <Link href={`/account/orders/${order.id}`} className="font-medium">
              {order.orderNumber}
            </Link>
            <p className="text-sm text-slate-600">
              <Badge variant="secondary">{order.status}</Badge> {order.totalAmount} {order.currency}
            </p>
            <p className="text-xs text-slate-500">Placed {order.placedAt.toLocaleString()}</p>
          </CardContent>
          </Card>
        ))}
      </ul>

      {hasNext && nextCursor ? (
        <Button
          type="button"
          disabled={loadingMore}
          variant="outline"
          onClick={() => {
            if (!nextCursor) return;
            void (async () => {
              setLoadingMore(true);
              setError(null);
              try {
                const result = await fetchOrders(nextCursor);
                setOrders((previous) => [...previous, ...result.data]);
                setHasNext(result.pageInfo.hasNext);
                setNextCursor(result.pageInfo.nextCursor);
              } catch (e) {
                if (isAuthError(e)) {
                  setAuthRequired(true);
                  return;
                }
                setError(e instanceof Error ? e.message : 'Unable to load more orders');
              } finally {
                setLoadingMore(false);
              }
            })();
          }}
        >
          {loadingMore ? 'Loading…' : 'Load more'}
        </Button>
      ) : null}
    </section>
  );
}
