import { z } from 'zod';

import { paginationQuerySchema } from './common';

const moneySchema = z.object({
  amount: z.coerce.number().nonnegative(),
  currency: z.string().length(3),
});

export const cartStatusSchema = z.enum(['active', 'checked_out', 'abandoned']);
export const orderStatusSchema = z.enum(['pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled']);
export const paymentStatusSchema = z.enum(['requires_confirmation', 'processing', 'succeeded', 'failed']);
export const paymentProviderSchema = z.enum(['mock']);

export const cartAddItemSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(99),
});

export const cartUpdateItemSchema = z.object({
  quantity: z.coerce.number().int().min(1).max(99),
});

export const placeOrderSchema = z.object({}).strict();

export const cartItemIdParamSchema = z.object({
  itemId: z.string().uuid(),
});

export const orderIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const paymentIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const ordersListQuerySchema = paginationQuerySchema.extend({
  userId: z.string().uuid().optional(),
});

export const paymentCreateAttemptSchema = z.object({
  orderId: z.string().uuid(),
  provider: paymentProviderSchema.default('mock'),
});

export const paymentConfirmSchema = z.object({
  providerReference: z.string().min(1).max(120).optional(),
  success: z.boolean().default(true),
});

export const idempotencyKeyHeaderSchema = z.object({
  'idempotency-key': z.string().min(8).max(128),
});

export const idempotencyKeyValueSchema = z.string().min(8).max(128);

export const cartItemResponseSchema = z.object({
  id: z.string().uuid(),
  cartId: z.string().uuid(),
  variantId: z.string().uuid(),
  quantity: z.number().int().positive(),
  unitPrice: z.string(),
  currency: z.string().length(3),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const cartResponseSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  status: cartStatusSchema,
  currency: z.string().length(3).nullable(),
  checkedOutAt: z.coerce.date().nullable(),
  totals: z.object({
    itemCount: z.number().int().nonnegative(),
    subtotalAmount: z.number().nonnegative(),
  }),
  items: z.array(cartItemResponseSchema),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const orderItemResponseSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string().uuid(),
  variantId: z.string().uuid().nullable(),
  sku: z.string(),
  title: z.string(),
  quantity: z.number().int().positive(),
  unitPrice: z.string(),
  lineTotal: z.string(),
  currency: z.string().length(3),
  createdAt: z.coerce.date(),
});

export const orderStatusHistoryResponseSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string().uuid(),
  status: orderStatusSchema,
  note: z.string().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  createdAt: z.coerce.date(),
});

export const orderDiscountResponseSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string().uuid(),
  couponId: z.string().uuid().nullable(),
  promotionId: z.string().uuid().nullable(),
  discountType: z.enum(['percent', 'fixed']),
  code: z.string().nullable(),
  label: z.string().nullable(),
  amount: z.string(),
  currency: z.string().length(3),
  createdAt: z.coerce.date(),
});

export const orderSummaryResponseSchema = z.object({
  id: z.string().uuid(),
  orderNumber: z.string(),
  userId: z.string().uuid(),
  status: orderStatusSchema,
  paymentStatus: z.enum(['pending', 'authorized', 'paid', 'failed', 'refunded']),
  subtotalAmount: z.string(),
  totalAmount: z.string(),
  currency: z.string().length(3),
  placedAt: z.coerce.date(),
  discounts: z.array(orderDiscountResponseSchema),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const ordersListResponseSchema = z.object({
  data: z.array(orderSummaryResponseSchema),
  pageInfo: z.object({
    hasNext: z.boolean(),
    nextCursor: z.string().nullable(),
  }),
});

export const orderDetailResponseSchema = orderSummaryResponseSchema.extend({
  cartId: z.string().uuid().nullable(),
  items: z.array(orderItemResponseSchema),
  statusHistory: z.array(orderStatusHistoryResponseSchema),
});

export const paymentResponseSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string().uuid(),
  provider: paymentProviderSchema,
  status: paymentStatusSchema,
  amount: z.string(),
  currency: z.string().length(3),
  providerReference: z.string().nullable(),
  confirmedAt: z.coerce.date().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const paymentTransactionResponseSchema = z.object({
  id: z.string().uuid(),
  paymentId: z.string().uuid(),
  type: z.enum(['attempt', 'confirmation']),
  status: z.enum(['pending', 'succeeded', 'failed']),
  payload: z.record(z.unknown()).nullable(),
  createdAt: z.coerce.date(),
}).merge(moneySchema);

export const paymentCreateAttemptResponseSchema = z.object({
  payment: paymentResponseSchema,
  transaction: paymentTransactionResponseSchema,
});

export const paymentConfirmResponseSchema = paymentCreateAttemptResponseSchema;

export type CartAddItemInput = z.infer<typeof cartAddItemSchema>;
export type CartUpdateItemInput = z.infer<typeof cartUpdateItemSchema>;
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
export type OrdersListQueryInput = z.infer<typeof ordersListQuerySchema>;
export type PaymentCreateAttemptInput = z.infer<typeof paymentCreateAttemptSchema>;
export type PaymentConfirmInput = z.infer<typeof paymentConfirmSchema>;
