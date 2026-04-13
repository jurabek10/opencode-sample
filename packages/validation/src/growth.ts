import { z } from 'zod';

import { idParamSchema, paginationQuerySchema } from './common';

export const discountTypeSchema = z.enum(['percent', 'fixed']);
export const reviewStatusSchema = z.enum(['pending', 'approved', 'rejected']);

export const reviewCreateSchema = z.object({
  productId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().min(1).max(160).optional(),
  body: z.string().min(1).max(4000).optional(),
});

export const productReviewsQuerySchema = paginationQuerySchema.extend({
  status: reviewStatusSchema.optional(),
});

export const reviewIdParamSchema = idParamSchema;

export const reviewVoteSchema = z.object({
  vote: z.union([z.literal(1), z.literal(-1)]),
});

export const reviewVoteResponseSchema = z.object({
  reviewId: z.string().uuid(),
  userId: z.string().uuid(),
  vote: z.union([z.literal(1), z.literal(-1)]),
  helpfulVotesCount: z.number().int().nonnegative(),
  totalVotesCount: z.number().int().nonnegative(),
});

export const reviewModerationSchema = z.object({
  status: z.enum(['approved', 'rejected']),
});

export const reviewResponseSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  productId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  title: z.string().nullable(),
  body: z.string().nullable(),
  status: reviewStatusSchema,
  isVerifiedPurchase: z.boolean(),
  helpfulVotesCount: z.number().int().nonnegative(),
  totalVotesCount: z.number().int().nonnegative(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const productReviewsResponseSchema = z.object({
  data: z.array(reviewResponseSchema),
  pageInfo: z.object({
    hasNext: z.boolean(),
    nextCursor: z.string().nullable(),
  }),
});

export const productIdParamSchema = idParamSchema;

export const wishlistAddItemSchema = z.object({
  productId: z.string().uuid(),
});

export const wishlistItemIdParamSchema = z.object({
  itemId: z.string().uuid(),
});

export const wishlistItemResponseSchema = z.object({
  id: z.string().uuid(),
  wishlistId: z.string().uuid(),
  productId: z.string().uuid(),
  createdAt: z.coerce.date(),
});

export const wishlistResponseSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  name: z.string(),
  isDefault: z.boolean(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  items: z.array(wishlistItemResponseSchema),
});

const couponBaseSchema = z.object({
  code: z.string().min(3).max(64).regex(/^[A-Z0-9_-]+$/),
  discountType: discountTypeSchema,
  discountValue: z.coerce.number().positive(),
  currency: z.string().length(3).optional(),
  minOrderAmount: z.coerce.number().nonnegative().optional(),
  maxDiscountAmount: z.coerce.number().positive().optional(),
  usageLimit: z.coerce.number().int().positive().optional(),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional(),
  isActive: z.boolean().default(true),
});

const promotionBaseSchema = z.object({
  name: z.string().min(1).max(160),
  description: z.string().max(2000).optional(),
  discountType: discountTypeSchema,
  discountValue: z.coerce.number().positive(),
  currency: z.string().length(3).optional(),
  minOrderAmount: z.coerce.number().nonnegative().optional(),
  maxDiscountAmount: z.coerce.number().positive().optional(),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional(),
  isActive: z.boolean().default(true),
});

const validateDiscountWindow = (value: { startsAt?: Date; endsAt?: Date }, ctx: z.RefinementCtx) => {
  if (value.startsAt && value.endsAt && value.endsAt < value.startsAt) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'endsAt must be after startsAt', path: ['endsAt'] });
  }
};

const validateFixedCurrency = (
  value: { discountType?: 'percent' | 'fixed'; currency?: string },
  ctx: z.RefinementCtx,
) => {
  if (value.discountType === 'fixed' && !value.currency) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'currency is required for fixed discounts', path: ['currency'] });
  }
};

export const couponCreateSchema = couponBaseSchema.superRefine((value, ctx) => {
  validateFixedCurrency(value, ctx);
  validateDiscountWindow(value, ctx);
});

export const couponUpdateSchema = couponBaseSchema.partial().superRefine((value, ctx) => {
  if (Object.keys(value).length === 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'At least one field is required' });
  }
  validateFixedCurrency(value, ctx);
  validateDiscountWindow(value, ctx);
});

export const promotionCreateSchema = promotionBaseSchema.superRefine((value, ctx) => {
  validateFixedCurrency(value, ctx);
  validateDiscountWindow(value, ctx);
});

export const promotionUpdateSchema = promotionBaseSchema.partial().superRefine((value, ctx) => {
  if (Object.keys(value).length === 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'At least one field is required' });
  }
  validateFixedCurrency(value, ctx);
  validateDiscountWindow(value, ctx);
});

export const growthAdminListQuerySchema = paginationQuerySchema;

export const couponResponseSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  discountType: discountTypeSchema,
  discountValue: z.string(),
  currency: z.string().nullable(),
  minOrderAmount: z.string().nullable(),
  maxDiscountAmount: z.string().nullable(),
  usageLimit: z.number().int().nullable(),
  usageCount: z.number().int().nonnegative(),
  startsAt: z.coerce.date().nullable(),
  endsAt: z.coerce.date().nullable(),
  isActive: z.boolean(),
  createdByUserId: z.string().uuid().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const promotionResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  discountType: discountTypeSchema,
  discountValue: z.string(),
  currency: z.string().nullable(),
  minOrderAmount: z.string().nullable(),
  maxDiscountAmount: z.string().nullable(),
  startsAt: z.coerce.date().nullable(),
  endsAt: z.coerce.date().nullable(),
  isActive: z.boolean(),
  createdByUserId: z.string().uuid().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const growthAdminCouponsListResponseSchema = z.object({
  data: z.array(couponResponseSchema),
  pageInfo: z.object({
    hasNext: z.boolean(),
    nextCursor: z.string().nullable(),
  }),
});

export const growthAdminPromotionsListResponseSchema = z.object({
  data: z.array(promotionResponseSchema),
  pageInfo: z.object({
    hasNext: z.boolean(),
    nextCursor: z.string().nullable(),
  }),
});

export const analyticsEventsQuerySchema = paginationQuerySchema;

export const analyticsEventResponseSchema = z.object({
  id: z.string(),
  event: z.string(),
  payload: z.record(z.string(), z.unknown()),
  timestamp: z.coerce.date(),
});

export const analyticsEventsListResponseSchema = z.object({
  data: z.array(analyticsEventResponseSchema),
  pageInfo: z.object({
    hasNext: z.boolean(),
    nextCursor: z.string().nullable(),
  }),
});

export const checkoutDiscountCandidateSchema = z
  .object({
    couponCode: z.string().min(3).max(64).optional(),
    promotionId: z.string().uuid().optional(),
  })
  .refine((value) => Boolean(value.couponCode) !== Boolean(value.promotionId), {
    message: 'Exactly one discount source is required',
  });

export const checkoutDiscountValidateSchema = z
  .object({
    orderId: z.string().uuid(),
    couponCode: z.string().min(3).max(64).optional(),
    promotionId: z.string().uuid().optional(),
  })
  .refine((value) => Boolean(value.couponCode) !== Boolean(value.promotionId), {
    message: 'Exactly one discount source is required',
  });

export const checkoutDiscountApplySchema = checkoutDiscountValidateSchema;

export const checkoutDiscountValidationResponseSchema = z.object({
  valid: z.boolean(),
  discountAmount: z.string(),
  currency: z.string().length(3),
  source: z.enum(['coupon', 'promotion']),
  sourceId: z.string().uuid(),
  label: z.string(),
  code: z.string().nullable(),
});

export const checkoutDiscountApplyResponseSchema = z.object({
  orderId: z.string().uuid(),
  previousTotalAmount: z.string(),
  newTotalAmount: z.string(),
  discount: z.object({
    id: z.string().uuid(),
    orderId: z.string().uuid(),
    couponId: z.string().uuid().nullable(),
    promotionId: z.string().uuid().nullable(),
    discountType: discountTypeSchema,
    code: z.string().nullable(),
    label: z.string().nullable(),
    amount: z.string(),
    currency: z.string().length(3),
    createdAt: z.coerce.date(),
  }),
});

export const couponIdParamSchema = idParamSchema;
export const promotionIdParamSchema = idParamSchema;

export type ReviewCreateInput = z.infer<typeof reviewCreateSchema>;
export type ProductReviewsQueryInput = z.infer<typeof productReviewsQuerySchema>;
export type ProductReviewsResponse = z.infer<typeof productReviewsResponseSchema>;
export type ReviewVoteInput = z.infer<typeof reviewVoteSchema>;
export type ReviewModerationInput = z.infer<typeof reviewModerationSchema>;
export type WishlistAddItemInput = z.infer<typeof wishlistAddItemSchema>;
export type WishlistResponse = z.infer<typeof wishlistResponseSchema>;
export type CouponCreateInput = z.infer<typeof couponCreateSchema>;
export type CouponUpdateInput = z.infer<typeof couponUpdateSchema>;
export type PromotionCreateInput = z.infer<typeof promotionCreateSchema>;
export type PromotionUpdateInput = z.infer<typeof promotionUpdateSchema>;
export type GrowthAdminListQueryInput = z.infer<typeof growthAdminListQuerySchema>;
export type AnalyticsEventsQueryInput = z.infer<typeof analyticsEventsQuerySchema>;
export type CheckoutDiscountValidateInput = z.infer<typeof checkoutDiscountValidateSchema>;
export type CheckoutDiscountApplyInput = z.infer<typeof checkoutDiscountApplySchema>;
export type CheckoutDiscountValidationResponse = z.infer<typeof checkoutDiscountValidationResponseSchema>;
export type CheckoutDiscountApplyResponse = z.infer<typeof checkoutDiscountApplyResponseSchema>;
