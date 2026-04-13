'use client';

import { useEffect, useState } from 'react';

import { AdminGuard } from '../../../components/admin-guard';
import { Alert } from '../../../components/ui/alert';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card, CardContent } from '../../../components/ui/card';
import { LoadingState } from '../../../components/ui/state';
import { ApiError } from '../../../lib/api';
import { fetchAdminOrders } from '../../../lib/admin-api';

type OrdersResponse = Awaited<ReturnType<typeof fetchAdminOrders>>;

export default function AdminOrdersPage() {
  return (
    <AdminGuard>
      {({ token }) => <OrdersContent token={token} />}
    </AdminGuard>
  );
}

const OrdersContent = ({ token }: { token: string }) => {
  const [orders, setOrders] = useState<OrdersResponse['data']>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (cursor?: string) => fetchAdminOrders(token, { limit: 10, cursor });

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await load();
        setOrders(response.data);
        setHasNext(response.pageInfo.hasNext);
        setNextCursor(response.pageInfo.nextCursor);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Unable to load orders');
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  if (loading) return <LoadingState label="Loading orders…" />;

  return (
    <section className="space-y-3">
      {error ? <Alert variant="destructive">{error}</Alert> : null}
      <h2 className="text-lg font-medium">Orders</h2>
      {orders.length === 0 ? <p className="text-sm text-slate-600">No orders found.</p> : null}
      <ul className="space-y-2">
        {orders.map((order) => (
          <Card key={order.id}>
            <CardContent className="space-y-1 p-3 text-sm">
            <p className="font-medium">{order.orderNumber}</p>
            <p>
              <Badge variant="secondary">{order.status}</Badge> • Payment: <Badge variant="outline">{order.paymentStatus}</Badge>
            </p>
            <p>
              {order.totalAmount} {order.currency}
            </p>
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
                const response = await load(nextCursor);
                setOrders((prev) => [...prev, ...response.data]);
                setHasNext(response.pageInfo.hasNext);
                setNextCursor(response.pageInfo.nextCursor);
              } catch (e) {
                setError(e instanceof ApiError ? e.message : 'Unable to load more orders');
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
};
