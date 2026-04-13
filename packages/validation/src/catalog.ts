import { z } from 'zod';

export const categoryCreateSchema = z.object({
  name: z.string().min(1).max(120),
  slug: z.string().min(1).max(140).regex(/^[a-z0-9-]+$/),
  description: z.string().max(1000).optional(),
  parentId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

export const productCreateSchema = z.object({
  name: z.string().min(1).max(160),
  slug: z.string().min(1).max(180).regex(/^[a-z0-9-]+$/),
  description: z.string().max(2000).optional(),
  brandId: z.string().uuid().nullable().optional(),
  status: z.enum(['draft', 'active', 'archived']).default('draft'),
  categoryIds: z.array(z.string().uuid()).default([]),
});

export const productUpdateSchema = productCreateSchema.partial();

export const productListQuerySchema = z.object({
  q: z.string().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().optional(),
});

export const productVariantCreateSchema = z.object({
  sku: z.string().min(1).max(64),
  title: z.string().min(1).max(160),
  price: z.coerce.number().positive(),
  compareAtPrice: z.coerce.number().positive().nullable().optional(),
  currency: z.string().length(3).default('USD'),
  isActive: z.boolean().default(true),
});

export const productVariantUpdateSchema = productVariantCreateSchema.partial();

export const categoryResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  parentId: z.string().uuid().nullable(),
  isActive: z.boolean(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const categoryListResponseSchema = z.array(categoryResponseSchema);

export const productVariantResponseSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  sku: z.string(),
  title: z.string(),
  price: z.string(),
  compareAtPrice: z.string().nullable(),
  currency: z.string().length(3),
  isActive: z.boolean(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const productResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  brandId: z.string().uuid().nullable(),
  status: z.enum(['draft', 'active', 'archived']),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  variants: z.array(productVariantResponseSchema),
  categoryIds: z.array(z.string().uuid()),
});

export const storefrontProductListItemSchema = productResponseSchema.pick({
  id: true,
  name: true,
  slug: true,
  status: true,
});

export const storefrontProductListResponseSchema = z.object({
  data: z.array(storefrontProductListItemSchema),
  pageInfo: z.object({
    hasNext: z.boolean(),
    nextCursor: z.string().nullable(),
  }),
});

export const storefrontProductDetailSchema = productResponseSchema;

export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;
export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type ProductListQueryInput = z.infer<typeof productListQuerySchema>;
export type ProductVariantCreateInput = z.infer<typeof productVariantCreateSchema>;
export type ProductVariantUpdateInput = z.infer<typeof productVariantUpdateSchema>;
export type CategoryResponse = z.infer<typeof categoryResponseSchema>;
export type ProductVariantResponse = z.infer<typeof productVariantResponseSchema>;
export type ProductResponse = z.infer<typeof productResponseSchema>;
export type StorefrontProductListItem = z.infer<typeof storefrontProductListItemSchema>;
export type StorefrontProductListResponse = z.infer<typeof storefrontProductListResponseSchema>;
export type StorefrontProductDetail = z.infer<typeof storefrontProductDetailSchema>;
