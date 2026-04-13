'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';

import { AdminGuard } from '../../../../components/admin-guard';
import { Alert } from '../../../../components/ui/alert';
import { Button } from '../../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../../../components/ui/card';
import { Input } from '../../../../components/ui/input';
import { Label } from '../../../../components/ui/label';
import { Select } from '../../../../components/ui/select';
import { Textarea } from '../../../../components/ui/textarea';
import { ApiError } from '../../../../lib/api';
import { createCatalogProduct, createCatalogProductVariant, fetchCatalogCategories } from '../../../../lib/admin-api';

type CategoriesResponse = Awaited<ReturnType<typeof fetchCatalogCategories>>;

type CreateSuccessState = {
  productId: string;
  variantId: string;
};

const statuses = ['draft', 'active', 'archived'] as const;

export default function AdminCatalogCreatePage() {
  return (
    <AdminGuard>
      {({ token }) => <AdminCatalogCreateContent token={token} />}
    </AdminGuard>
  );
}

const AdminCatalogCreateContent = ({ token }: { token: string }) => {
  const [categories, setCategories] = useState<CategoriesResponse>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<CreateSuccessState | null>(null);

  useEffect(() => {
    void (async () => {
      setLoadingCategories(true);
      setError(null);
      try {
        const response = await fetchCatalogCategories(token);
        setCategories(response.filter((category) => category.isActive));
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Unable to load categories');
      } finally {
        setLoadingCategories(false);
      }
    })();
  }, [token]);

  const toggleCategory = (categoryId: string) => {
    setSelectedCategoryIds((prev) => (prev.includes(categoryId) ? prev.filter((id) => id !== categoryId) : [...prev, categoryId]));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const product = await createCatalogProduct(token, {
        name: String(form.get('name') ?? ''),
        slug: String(form.get('slug') ?? ''),
        description: String(form.get('description') ?? '') || undefined,
        status: String(form.get('status') ?? 'draft'),
        categoryIds: selectedCategoryIds,
      });

      let variant;
      try {
        variant = await createCatalogProductVariant(token, product.id, {
          sku: String(form.get('sku') ?? ''),
          title: String(form.get('variantTitle') ?? ''),
          price: String(form.get('price') ?? ''),
          currency: String(form.get('currency') ?? '').toUpperCase(),
          isActive: form.get('isActive') === 'on',
        });
      } catch (e) {
        setError(
          e instanceof ApiError
            ? `Product created (${product.id}) but initial variant failed: ${e.message}`
            : `Product created (${product.id}) but initial variant failed`,
        );
        return;
      }

      setSuccess({ productId: product.id, variantId: variant.id });
      setSelectedCategoryIds([]);
      event.currentTarget.reset();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to create product');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-medium">Create catalog product</h2>
        <Link href="/admin/catalog" className="rounded border px-3 py-1.5 text-sm hover:bg-slate-50">
          Back to catalog
        </Link>
      </div>

      {error ? <Alert variant="destructive">{error}</Alert> : null}
      {success ? (
        <Alert variant="success">
          <p className="font-medium">Product created successfully.</p>
          <p>Product ID: {success.productId}</p>
          <p>Variant ID: {success.variantId}</p>
          <Link href="/admin/catalog" className="mt-2 inline-block underline">
            Return to catalog list
          </Link>
        </Alert>
      ) : null}

      <Card>
      <CardContent className="p-4">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Product name</Label>
            <Input name="name" required placeholder="Everyday Tee" />
          </div>

          <div className="space-y-1">
            <Label>Slug</Label>
            <Input name="slug" required placeholder="everyday-tee" />
          </div>

          <div className="space-y-1 sm:col-span-2">
            <Label>Description (optional)</Label>
            <Textarea name="description" rows={3} placeholder="Soft cotton t-shirt" />
          </div>

          <div className="space-y-1">
            <Label>Status</Label>
            <Select name="status" defaultValue="draft">
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </Select>
          </div>

          <fieldset className="rounded border p-3 text-sm sm:col-span-2">
            <legend className="px-1 text-xs uppercase tracking-wide text-slate-600">Categories</legend>
            {loadingCategories ? <p className="text-slate-600">Loading categories…</p> : null}
            {!loadingCategories && categories.length === 0 ? <p className="text-slate-600">No active categories available.</p> : null}
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {categories.map((category) => (
              <label key={category.id} className="flex items-center gap-2 rounded border px-3 py-2">
                <input
                    type="checkbox"
                    checked={selectedCategoryIds.includes(category.id)}
                    onChange={() => toggleCategory(category.id)}
                  />
                  <span>
                    {category.name} <span className="text-xs text-slate-500">({category.slug})</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="border-t pt-4">
          <h3 className="mb-3 font-medium">Initial variant</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>SKU</Label>
              <Input name="sku" required placeholder="TEE-001-BLK-S" />
            </div>

            <div className="space-y-1">
              <Label>Title</Label>
              <Input name="variantTitle" required placeholder="Black / Small" />
            </div>

            <div className="space-y-1">
              <Label>Price</Label>
              <Input name="price" required type="number" min="0.01" step="0.01" placeholder="29.99" />
            </div>

            <div className="space-y-1">
              <Label>Currency</Label>
              <Input name="currency" required defaultValue="USD" maxLength={3} className="uppercase" />
            </div>

            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input name="isActive" type="checkbox" defaultChecked />
              Initial variant is active
            </label>
          </div>
        </div>

        <Button type="submit" disabled={submitting}>
          {submitting ? 'Creating product…' : 'Create product'}
        </Button>
      </form>
      </CardContent>
      </Card>
    </section>
  );
};
