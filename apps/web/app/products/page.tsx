import Link from 'next/link';
import { storefrontProductListResponseSchema } from '@repo/validation';

import { apiFetch } from '../../lib/api';
import { WishlistToggleButton } from '../../components/wishlist-toggle-button';
import { Badge } from '../../components/ui/badge';
import { buttonVariants } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { cn } from '../../lib/utils';

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  if (params.cursor) qs.set('cursor', params.cursor);
  if (params.q) qs.set('q', params.q);
  qs.set('limit', '10');

  const rawResponse = await apiFetch<unknown>(`/api/v1/catalog/products?${qs.toString()}`);
  const response = storefrontProductListResponseSchema.parse(rawResponse);

  return (
    <section className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Products</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex max-w-md items-center gap-2" action="/products" method="get">
            <Input name="q" defaultValue={params.q ?? ''} placeholder="Search products" aria-label="Search products" />
            <button className={cn(buttonVariants({ variant: 'outline' }))} type="submit">
              Search
            </button>
          </form>
        </CardContent>
      </Card>
      <ul className="grid gap-3 md:grid-cols-2">
        {response.data.map((product) => (
          <Card key={product.id}>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link href={`/products/${product.id}`} className="font-semibold hover:underline">
                    {product.name}
                  </Link>
                  <p className="text-xs text-[var(--muted-foreground)]">{product.slug}</p>
                </div>
                <Badge variant="secondary">{product.status}</Badge>
              </div>
              <WishlistToggleButton productId={product.id} compact />
            </CardContent>
          </Card>
        ))}
      </ul>
      {response.pageInfo.hasNext && response.pageInfo.nextCursor ? (
        <Link
          href={`/products?cursor=${encodeURIComponent(response.pageInfo.nextCursor)}${params.q ? `&q=${encodeURIComponent(params.q)}` : ''}`}
          className={cn(buttonVariants({ variant: 'outline' }))}
        >
          Load more
        </Link>
      ) : null}
    </section>
  );
}
