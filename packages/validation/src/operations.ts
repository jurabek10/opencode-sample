import { z } from 'zod';

import { idParamSchema, paginationQuerySchema } from './common';

export const warehouseCreateSchema = z.object({
  name: z.string().min(1).max(160),
  code: z.string().min(2).max(64).regex(/^[A-Z0-9_-]+$/),
  address: z.record(z.unknown()).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const warehouseListQuerySchema = paginationQuerySchema.extend({
  isActive: z.coerce.boolean().optional(),
});

export const inventoryMovementTypeSchema = z.enum(['set', 'adjustment']);

export const inventorySetStockSchema = z.object({
  warehouseId: z.string().uuid(),
  variantId: z.string().uuid(),
  availableQuantity: z.coerce.number().int().min(0),
  reservedQuantity: z.coerce.number().int().min(0).default(0),
  reason: z.string().min(1).max(80).default('manual_set'),
  note: z.string().max(1000).optional(),
});

export const inventoryAdjustStockSchema = z.object({
  warehouseId: z.string().uuid(),
  variantId: z.string().uuid(),
  quantityDelta: z.coerce.number().int().refine((value) => value !== 0, { message: 'quantityDelta must not be zero' }),
  reason: z.string().min(1).max(80),
  note: z.string().max(1000).optional(),
});

export const inventoryItemListQuerySchema = paginationQuerySchema.extend({
  warehouseId: z.string().uuid().optional(),
  variantId: z.string().uuid().optional(),
});

export const stockMovementListQuerySchema = paginationQuerySchema.extend({
  warehouseId: z.string().uuid().optional(),
  variantId: z.string().uuid().optional(),
  inventoryItemId: z.string().uuid().optional(),
  movementType: inventoryMovementTypeSchema.optional(),
});

export const shipmentStatusSchema = z.enum(['pending', 'label_created', 'in_transit', 'delivered', 'failed']);

export const shipmentCreateSchema = z.object({
  orderId: z.string().uuid(),
  carrier: z.string().min(1).max(80).optional(),
  trackingNumber: z.string().min(1).max(120).optional(),
  items: z.array(z.object({ orderItemId: z.string().uuid(), quantity: z.coerce.number().int().positive() })).min(1),
});

export const shipmentIdParamSchema = idParamSchema;

export const shipmentListQuerySchema = paginationQuerySchema.extend({
  orderId: z.string().uuid().optional(),
  status: shipmentStatusSchema.optional(),
});

export const trackingEventCreateSchema = z.object({
  status: shipmentStatusSchema,
  location: z.string().min(1).max(160).optional(),
  note: z.string().max(1000).optional(),
  eventTime: z.coerce.date().optional(),
});

export const trackingEventUpdateSchema = trackingEventCreateSchema.partial().refine((value) => Object.keys(value).length > 0, {
  message: 'At least one field is required',
});

export const trackingEventIdParamSchema = z.object({
  id: z.string().uuid(),
  eventId: z.string().uuid(),
});

export const adminSummaryQuerySchema = z.object({
  lowStockThreshold: z.coerce.number().int().min(0).max(10_000).default(5),
});

export const adminProductsListQuerySchema = paginationQuerySchema.extend({
  q: z.string().max(120).optional(),
});

export const adminOrdersListQuerySchema = paginationQuerySchema.extend({
  status: z.string().max(24).optional(),
  paymentStatus: z.string().max(24).optional(),
});

export const adminUsersListQuerySchema = paginationQuerySchema.extend({
  isActive: z.coerce.boolean().optional(),
  role: z.enum(['customer', 'admin', 'manager']).optional(),
});

export const cursorPageInfoSchema = z.object({
  hasNext: z.boolean(),
  nextCursor: z.string().nullable(),
});

export const adminSummaryResponseSchema = z.object({
  usersCount: z.number().int().nonnegative(),
  productsCount: z.number().int().nonnegative(),
  ordersCount: z.number().int().nonnegative(),
  shipmentsCount: z.number().int().nonnegative(),
  inventoryItemsCount: z.number().int().nonnegative(),
  lowStockCount: z.number().int().nonnegative(),
});

export const adminProductSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  brandId: z.string().uuid().nullable(),
  status: z.string(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const adminProductsListResponseSchema = z.object({
  data: z.array(adminProductSummarySchema),
  pageInfo: cursorPageInfoSchema,
});

export const adminOrderSummarySchema = z.object({
  id: z.string().uuid(),
  orderNumber: z.string(),
  userId: z.string().uuid(),
  cartId: z.string().uuid().nullable(),
  status: z.string(),
  paymentStatus: z.string(),
  subtotalAmount: z.string(),
  totalAmount: z.string(),
  currency: z.string().length(3),
  placedAt: z.coerce.date(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const adminOrdersListResponseSchema = z.object({
  data: z.array(adminOrderSummarySchema),
  pageInfo: cursorPageInfoSchema,
});

export const adminInventoryItemSummarySchema = z.object({
  id: z.string().uuid(),
  warehouseId: z.string().uuid(),
  warehouseCode: z.string(),
  variantId: z.string().uuid(),
  variantSku: z.string(),
  availableQuantity: z.number().int(),
  reservedQuantity: z.number().int(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const adminInventoryItemsListResponseSchema = z.object({
  data: z.array(adminInventoryItemSummarySchema),
  pageInfo: cursorPageInfoSchema,
});

export const adminUserSummarySchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  roles: z.array(z.string()),
});

export const adminUsersListResponseSchema = z.object({
  data: z.array(adminUserSummarySchema),
  pageInfo: cursorPageInfoSchema,
});

export const warehouseResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  code: z.string(),
  address: z.record(z.unknown()).nullable(),
  isActive: z.boolean(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const warehouseListResponseSchema = z.object({
  data: z.array(warehouseResponseSchema),
  pageInfo: cursorPageInfoSchema,
});

export const inventoryItemResponseSchema = z.object({
  id: z.string().uuid(),
  warehouseId: z.string().uuid(),
  variantId: z.string().uuid(),
  availableQuantity: z.number().int(),
  reservedQuantity: z.number().int(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const inventoryItemsListResponseSchema = z.object({
  data: z.array(inventoryItemResponseSchema),
  pageInfo: cursorPageInfoSchema,
});

export const stockMovementResponseSchema = z.object({
  id: z.string().uuid(),
  inventoryItemId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  variantId: z.string().uuid(),
  movementType: inventoryMovementTypeSchema,
  quantityDelta: z.number().int(),
  previousAvailableQuantity: z.number().int(),
  newAvailableQuantity: z.number().int(),
  reason: z.string(),
  note: z.string().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  createdAt: z.coerce.date(),
});

export const stockMovementsListResponseSchema = z.object({
  data: z.array(stockMovementResponseSchema),
  pageInfo: cursorPageInfoSchema,
});

export const shipmentResponseSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string().uuid(),
  status: shipmentStatusSchema,
  carrier: z.string().nullable(),
  trackingNumber: z.string().nullable(),
  shippedAt: z.coerce.date().nullable(),
  deliveredAt: z.coerce.date().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const shipmentListResponseSchema = z.object({
  data: z.array(shipmentResponseSchema),
  pageInfo: cursorPageInfoSchema,
});

export const shipmentItemResponseSchema = z.object({
  id: z.string().uuid(),
  shipmentId: z.string().uuid(),
  orderItemId: z.string().uuid().nullable(),
  variantId: z.string().uuid().nullable(),
  quantity: z.number().int().positive(),
  createdAt: z.coerce.date(),
});

export const trackingEventResponseSchema = z.object({
  id: z.string().uuid(),
  shipmentId: z.string().uuid(),
  status: shipmentStatusSchema,
  location: z.string().nullable(),
  note: z.string().nullable(),
  eventTime: z.coerce.date(),
  createdByUserId: z.string().uuid().nullable(),
  createdAt: z.coerce.date(),
});

export const shipmentDetailResponseSchema = shipmentResponseSchema.extend({
  items: z.array(shipmentItemResponseSchema),
  trackingEvents: z.array(trackingEventResponseSchema),
});

export const meResponseSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  roles: z.array(z.string()),
  createdAt: z.coerce.date(),
});

export type WarehouseCreateInput = z.infer<typeof warehouseCreateSchema>;
export type WarehouseListQueryInput = z.infer<typeof warehouseListQuerySchema>;
export type InventorySetStockInput = z.infer<typeof inventorySetStockSchema>;
export type InventoryAdjustStockInput = z.infer<typeof inventoryAdjustStockSchema>;
export type InventoryItemListQueryInput = z.infer<typeof inventoryItemListQuerySchema>;
export type StockMovementListQueryInput = z.infer<typeof stockMovementListQuerySchema>;
export type ShipmentCreateInput = z.infer<typeof shipmentCreateSchema>;
export type ShipmentListQueryInput = z.infer<typeof shipmentListQuerySchema>;
export type TrackingEventCreateInput = z.infer<typeof trackingEventCreateSchema>;
export type TrackingEventUpdateInput = z.infer<typeof trackingEventUpdateSchema>;
export type AdminSummaryQueryInput = z.infer<typeof adminSummaryQuerySchema>;
export type AdminProductsListQueryInput = z.infer<typeof adminProductsListQuerySchema>;
export type AdminOrdersListQueryInput = z.infer<typeof adminOrdersListQuerySchema>;
export type AdminUsersListQueryInput = z.infer<typeof adminUsersListQuerySchema>;
