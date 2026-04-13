'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { AdminGuard } from '../../../components/admin-guard';
import { Alert } from '../../../components/ui/alert';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { buttonVariants } from '../../../components/ui/button';
import { Card, CardContent } from '../../../components/ui/card';
import { LoadingState } from '../../../components/ui/state';
import { ApiError } from '../../../lib/api';
import { cn } from '../../../lib/utils';
import { fetchAdminProducts } from '../../../lib/admin-api';

type ProductsResponse = Awaited<ReturnType<typeof fetchAdminProducts>>;

export default function AdminCatalogPage() {
  return (
    <AdminGuard>
      {({ token }) => <CatalogContent token={token} />}
    </AdminGuard>
  );
}

const CatalogContent = ({ token }: { token: string }) => {
  const [items, setItems] = useState<ProductsResponse['data']>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (cursor?: string) => fetchAdminProducts(token, { limit: 10, cursor });

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await load();
        setItems(response.data);
        setHasNext(response.pageInfo.hasNext);
        setNextCursor(response.pageInfo.nextCursor);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Unable to load catalog products');
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  if (loading) return <LoadingState label="Loading catalog…" />;

  return (
    <section className="space-y-3">
      {error ? <Alert variant="destructive">{error}</Alert> : null}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-medium">Catalog products</h2>
        <Link href="/admin/catalog/new" className={cn(buttonVariants())}>
          Create product
        </Link>
      </div>
      {items.length === 0 ? <p className="text-sm text-slate-600">No products found.</p> : null}
      <ul className="space-y-2">
        {items.map((item) => (
          <Card key={item.id}>
            <CardContent className="space-y-1 p-3 text-sm">
            <p className="font-medium">{item.name}</p>
            <p className="text-slate-600">{item.slug}</p>
            <p>Status: <Badge variant="secondary">{item.status}</Badge></p>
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
                setItems((prev) => [...prev, ...response.data]);
                setHasNext(response.pageInfo.hasNext);
                setNextCursor(response.pageInfo.nextCursor);
              } catch (e) {
                setError(e instanceof ApiError ? e.message : 'Unable to load more products');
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
