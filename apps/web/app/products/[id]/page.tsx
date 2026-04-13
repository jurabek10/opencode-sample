import { storefrontProductDetailSchema } from '@repo/validation';

import { apiFetch } from '../../../lib/api';
import { AddToCartForm } from '../../../components/add-to-cart-form';
import { ProductReviewsSection } from '../../../components/product-reviews-section';
import { WishlistToggleButton } from '../../../components/wishlist-toggle-button';
import { Badge } from '../../../components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rawProduct = await apiFetch<unknown>(`/api/v1/catalog/products/${id}`);
  const product = storefrontProductDetailSchema.parse(rawProduct);

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{product.name}</CardTitle>
          <p className="text-sm text-[var(--muted-foreground)]">{product.description ?? 'No description yet.'}</p>
        </CardHeader>
        <CardContent>
          <WishlistToggleButton productId={product.id} />
        </CardContent>
      </Card>
      <h2 className="text-lg font-semibold">Variants</h2>
      {product.variants.length === 0 ? <p className="text-sm text-[var(--muted-foreground)]">No variants yet.</p> : null}
      <ul className="space-y-3">
        {product.variants.map((variant) => (
          <Card key={variant.id}>
            <CardContent className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="font-medium">{variant.title}</p>
                <Badge variant="outline">{variant.price} {variant.currency}</Badge>
              </div>
              <p className="text-sm text-[var(--muted-foreground)]">SKU: {variant.sku}</p>
              <AddToCartForm variantId={variant.id} />
            </CardContent>
          </Card>
        ))}
      </ul>
      <ProductReviewsSection productId={product.id} />
    </section>
  );
}
