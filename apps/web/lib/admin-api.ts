'use client';

import {
  categoryListResponseSchema,
  analyticsEventsListResponseSchema,
  analyticsEventsQuerySchema,
  adminInventoryItemsListResponseSchema,
  adminOrdersListQuerySchema,
  adminOrdersListResponseSchema,
  adminProductsListQuerySchema,
  adminProductsListResponseSchema,
  adminSummaryQuerySchema,
  adminSummaryResponseSchema,
  adminUsersListQuerySchema,
  adminUsersListResponseSchema,
  couponCreateSchema,
  couponResponseSchema,
  couponUpdateSchema,
  growthAdminCouponsListResponseSchema,
  inventoryAdjustStockSchema,
  inventoryItemListQuerySchema,
  inventoryItemResponseSchema,
  inventorySetStockSchema,
  meResponseSchema,
  productCreateSchema,
  productResponseSchema,
  productVariantCreateSchema,
  productVariantResponseSchema,
  growthAdminListQuerySchema,
  growthAdminPromotionsListResponseSchema,
  orderDetailResponseSchema,
  promotionCreateSchema,
  promotionResponseSchema,
  promotionUpdateSchema,
  shipmentCreateSchema,
  shipmentDetailResponseSchema,
  shipmentIdParamSchema,
  shipmentListQuerySchema,
  shipmentListResponseSchema,
  trackingEventCreateSchema,
  trackingEventIdParamSchema,
  trackingEventResponseSchema,
  trackingEventUpdateSchema,
  idParamSchema,
  warehouseListQuerySchema,
  warehouseListResponseSchema,
} from '@repo/validation';

import { authedApiFetch } from './api';

const toSearchParams = (payload: Record<string, string | number | boolean | undefined>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined) continue;
    params.set(key, String(value));
  }
  return params;
};

export const fetchMe = async (token: string) => {
  const response = await authedApiFetch<unknown>('/api/v1/users/me', token);
  return meResponseSchema.parse(response);
};

export const fetchAdminSummary = async (token: string, query: unknown) => {
  const parsed = adminSummaryQuerySchema.parse(query);
  const params = toSearchParams({ lowStockThreshold: parsed.lowStockThreshold });
  const response = await authedApiFetch<unknown>(`/api/v1/admin/operations/summary?${params.toString()}`, token);
  return adminSummaryResponseSchema.parse(response);
};

export const fetchAdminProducts = async (token: string, query: unknown) => {
  const parsed = adminProductsListQuerySchema.parse(query);
  const params = toSearchParams({ limit: parsed.limit, cursor: parsed.cursor, q: parsed.q });
  const response = await authedApiFetch<unknown>(`/api/v1/admin/operations/catalog/products?${params.toString()}`, token);
  return adminProductsListResponseSchema.parse(response);
};

export const fetchCatalogCategories = async (token: string) => {
  const response = await authedApiFetch<unknown>('/api/v1/catalog/categories', token);
  return categoryListResponseSchema.parse(response);
};

export const createCatalogProduct = async (token: string, payload: unknown) => {
  const parsed = productCreateSchema.parse(payload);
  const response = await authedApiFetch<unknown>('/api/v1/catalog/products', token, {
    method: 'POST',
    body: JSON.stringify(parsed),
  });
  return productResponseSchema.parse(response);
};

export const createCatalogProductVariant = async (token: string, productId: string, payload: unknown) => {
  const params = idParamSchema.parse({ id: productId });
  const parsed = productVariantCreateSchema.parse(payload);
  const response = await authedApiFetch<unknown>(`/api/v1/catalog/products/${params.id}/variants`, token, {
    method: 'POST',
    body: JSON.stringify(parsed),
  });
  return productVariantResponseSchema.parse(response);
};

export const fetchAdminOrders = async (token: string, query: unknown) => {
  const parsed = adminOrdersListQuerySchema.parse(query);
  const params = toSearchParams({
    limit: parsed.limit,
    cursor: parsed.cursor,
    status: parsed.status,
    paymentStatus: parsed.paymentStatus,
  });
  const response = await authedApiFetch<unknown>(`/api/v1/admin/operations/orders?${params.toString()}`, token);
  return adminOrdersListResponseSchema.parse(response);
};

export const fetchAdminInventoryItems = async (token: string, query: unknown) => {
  const parsed = inventoryItemListQuerySchema.parse(query);
  const params = toSearchParams({
    limit: parsed.limit,
    cursor: parsed.cursor,
    warehouseId: parsed.warehouseId,
    variantId: parsed.variantId,
  });
  const response = await authedApiFetch<unknown>(`/api/v1/admin/operations/inventory/items?${params.toString()}`, token);
  return adminInventoryItemsListResponseSchema.parse(response);
};

export const fetchAdminUsers = async (token: string, query: unknown) => {
  const parsed = adminUsersListQuerySchema.parse(query);
  const params = toSearchParams({
    limit: parsed.limit,
    cursor: parsed.cursor,
    isActive: parsed.isActive,
    role: parsed.role,
  });
  const response = await authedApiFetch<unknown>(`/api/v1/admin/operations/users?${params.toString()}`, token);
  return adminUsersListResponseSchema.parse(response);
};

export const fetchWarehouses = async (token: string) => {
  const parsed = warehouseListQuerySchema.parse({ limit: 50, isActive: true });
  const params = toSearchParams({ limit: parsed.limit, isActive: parsed.isActive, cursor: parsed.cursor });
  const response = await authedApiFetch<unknown>(`/api/v1/inventory/warehouses?${params.toString()}`, token);
  return warehouseListResponseSchema.parse(response);
};

export const setInventoryStock = async (token: string, payload: unknown) => {
  const parsed = inventorySetStockSchema.parse(payload);
  const response = await authedApiFetch<unknown>('/api/v1/inventory/items/set', token, {
    method: 'POST',
    body: JSON.stringify(parsed),
  });
  return inventoryItemResponseSchema.parse(response);
};

export const adjustInventoryStock = async (token: string, payload: unknown) => {
  const parsed = inventoryAdjustStockSchema.parse(payload);
  const response = await authedApiFetch<unknown>('/api/v1/inventory/items/adjust', token, {
    method: 'POST',
    body: JSON.stringify(parsed),
  });
  return inventoryItemResponseSchema.parse(response);
};

export const fetchShipmentList = async (token: string, query: unknown) => {
  const parsed = shipmentListQuerySchema.parse(query);
  const params = toSearchParams({ limit: parsed.limit, cursor: parsed.cursor, orderId: parsed.orderId, status: parsed.status });
  const response = await authedApiFetch<unknown>(`/api/v1/shipments?${params.toString()}`, token);
  return shipmentListResponseSchema.parse(response);
};

export const fetchShipmentDetail = async (token: string, shipmentId: string) => {
  const params = shipmentIdParamSchema.parse({ id: shipmentId });
  const response = await authedApiFetch<unknown>(`/api/v1/shipments/${params.id}`, token);
  return shipmentDetailResponseSchema.parse(response);
};

export const createShipment = async (token: string, payload: unknown) => {
  const parsed = shipmentCreateSchema.parse(payload);
  const response = await authedApiFetch<unknown>('/api/v1/shipments', token, {
    method: 'POST',
    body: JSON.stringify(parsed),
  });
  return shipmentDetailResponseSchema.parse(response);
};

export const fetchOrderDetail = async (token: string, orderId: string) => {
  const response = await authedApiFetch<unknown>(`/api/v1/orders/${orderId}`, token);
  return orderDetailResponseSchema.parse(response);
};

export const createTrackingEvent = async (token: string, shipmentId: string, payload: unknown) => {
  const params = shipmentIdParamSchema.parse({ id: shipmentId });
  const parsed = trackingEventCreateSchema.parse(payload);
  const response = await authedApiFetch<unknown>(`/api/v1/shipments/${params.id}/tracking-events`, token, {
    method: 'POST',
    body: JSON.stringify(parsed),
  });
  return trackingEventResponseSchema.parse(response);
};

export const updateTrackingEvent = async (token: string, shipmentId: string, eventId: string, payload: unknown) => {
  const params = trackingEventIdParamSchema.parse({ id: shipmentId, eventId });
  const parsed = trackingEventUpdateSchema.parse(payload);
  const response = await authedApiFetch<unknown>(`/api/v1/shipments/${params.id}/tracking-events/${params.eventId}`, token, {
    method: 'PATCH',
    body: JSON.stringify(parsed),
  });
  return trackingEventResponseSchema.parse(response);
};

export const fetchAdminCoupons = async (token: string, query: unknown) => {
  const parsed = growthAdminListQuerySchema.parse(query);
  const params = toSearchParams({ limit: parsed.limit, cursor: parsed.cursor });
  const response = await authedApiFetch<unknown>(`/api/v1/promotions/coupons?${params.toString()}`, token);
  return growthAdminCouponsListResponseSchema.parse(response);
};

export const createAdminCoupon = async (token: string, payload: unknown) => {
  const parsed = couponCreateSchema.parse(payload);
  const response = await authedApiFetch<unknown>('/api/v1/promotions/coupons', token, {
    method: 'POST',
    body: JSON.stringify(parsed),
  });
  return couponResponseSchema.parse(response);
};

export const updateAdminCoupon = async (token: string, couponId: string, payload: unknown) => {
  const parsed = couponUpdateSchema.parse(payload);
  const response = await authedApiFetch<unknown>(`/api/v1/promotions/coupons/${couponId}`, token, {
    method: 'PATCH',
    body: JSON.stringify(parsed),
  });
  return couponResponseSchema.parse(response);
};

export const fetchAdminPromotions = async (token: string, query: unknown) => {
  const parsed = growthAdminListQuerySchema.parse(query);
  const params = toSearchParams({ limit: parsed.limit, cursor: parsed.cursor });
  const response = await authedApiFetch<unknown>(`/api/v1/promotions?${params.toString()}`, token);
  return growthAdminPromotionsListResponseSchema.parse(response);
};

export const createAdminPromotion = async (token: string, payload: unknown) => {
  const parsed = promotionCreateSchema.parse(payload);
  const response = await authedApiFetch<unknown>('/api/v1/promotions', token, {
    method: 'POST',
    body: JSON.stringify(parsed),
  });
  return promotionResponseSchema.parse(response);
};

export const updateAdminPromotion = async (token: string, promotionId: string, payload: unknown) => {
  const parsed = promotionUpdateSchema.parse(payload);
  const response = await authedApiFetch<unknown>(`/api/v1/promotions/${promotionId}`, token, {
    method: 'PATCH',
    body: JSON.stringify(parsed),
  });
  return promotionResponseSchema.parse(response);
};

export const fetchAnalyticsEvents = async (token: string, query: unknown) => {
  const parsed = analyticsEventsQuerySchema.parse(query);
  const params = toSearchParams({ limit: parsed.limit, cursor: parsed.cursor });
  const response = await authedApiFetch<unknown>(`/api/v1/analytics/events?${params.toString()}`, token);
  return analyticsEventsListResponseSchema.parse(response);
};
