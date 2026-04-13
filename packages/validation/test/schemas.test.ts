import { describe, expect, it } from 'vitest';
import {
  analyticsEventsListResponseSchema,
  adminSummaryQuerySchema,
  adminUsersListResponseSchema,
  authResponseSchema,
  cartAddItemSchema,
  checkoutDiscountApplySchema,
  checkoutDiscountValidationResponseSchema,
  couponCreateSchema,
  idempotencyKeyHeaderSchema,
  inventoryAdjustStockSchema,
  loginSchema,
  paymentConfirmSchema,
  paymentCreateAttemptSchema,
  productListQuerySchema,
  reviewCreateSchema,
  reviewModerationSchema,
  reviewVoteSchema,
  wishlistResponseSchema,
  shipmentDetailResponseSchema,
} from '../src';

describe('shared zod schemas', () => {
  it('validates login payload', () => {
    const result = loginSchema.safeParse({ email: 'a@b.com', password: 'password123' });
    expect(result.success).toBe(true);
  });

  it('applies default pagination limit', () => {
    const parsed = productListQuerySchema.parse({});
    expect(parsed.limit).toBe(20);
  });

  it('validates cart add item payload', () => {
    const parsed = cartAddItemSchema.parse({ variantId: '2506b8f1-9d6d-4f9e-a482-e3ccd2dbec95', quantity: '2' });
    expect(parsed.quantity).toBe(2);
  });

  it('uses default payment provider', () => {
    const parsed = paymentCreateAttemptSchema.parse({ orderId: '2506b8f1-9d6d-4f9e-a482-e3ccd2dbec95' });
    expect(parsed.provider).toBe('mock');
  });

  it('parses idempotency header', () => {
    const parsed = idempotencyKeyHeaderSchema.parse({ 'idempotency-key': 'order-checkout-12345' });
    expect(parsed['idempotency-key']).toContain('order-checkout');
  });

  it('defaults payment confirmation success to true', () => {
    const parsed = paymentConfirmSchema.parse({});
    expect(parsed.success).toBe(true);
  });

  it('validates non-zero inventory adjustment', () => {
    const result = inventoryAdjustStockSchema.safeParse({
      warehouseId: '2506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
      variantId: '3506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
      quantityDelta: 0,
      reason: 'cycle_count',
    });
    expect(result.success).toBe(false);
  });

  it('applies default admin low stock threshold', () => {
    const parsed = adminSummaryQuerySchema.parse({});
    expect(parsed.lowStockThreshold).toBe(5);
  });

  it('parses admin users response payload', () => {
    const parsed = adminUsersListResponseSchema.parse({
      data: [
        {
          id: '2506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
          email: 'admin@example.com',
          firstName: 'Admin',
          lastName: 'User',
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          roles: ['admin'],
        },
      ],
      pageInfo: { hasNext: false, nextCursor: null },
    });

    expect(parsed.data[0]?.roles).toContain('admin');
  });

  it('requires shipment detail to include tracking events array', () => {
    const result = shipmentDetailResponseSchema.safeParse({
      id: '2506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
      orderId: '3506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
      status: 'pending',
      carrier: null,
      trackingNumber: null,
      shippedAt: null,
      deliveredAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      items: [],
      trackingEvents: [],
    });

    expect(result.success).toBe(true);
  });

  it('requires review rating to be between 1 and 5', () => {
    const result = reviewCreateSchema.safeParse({
      productId: '2506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
      rating: 7,
      title: 'Too high',
    });
    expect(result.success).toBe(false);
  });

  it('accepts only +1/-1 review votes', () => {
    expect(reviewVoteSchema.safeParse({ vote: 1 }).success).toBe(true);
    expect(reviewVoteSchema.safeParse({ vote: 0 }).success).toBe(false);
  });

  it('accepts review moderation statuses', () => {
    expect(reviewModerationSchema.safeParse({ status: 'approved' }).success).toBe(true);
    expect(reviewModerationSchema.safeParse({ status: 'pending' }).success).toBe(false);
  });

  it('requires coupon currency for fixed discount', () => {
    const result = couponCreateSchema.safeParse({
      code: 'WELCOME10',
      discountType: 'fixed',
      discountValue: 10,
    });
    expect(result.success).toBe(false);
  });

  it('accepts one checkout discount source only', () => {
    const result = checkoutDiscountApplySchema.safeParse({
      orderId: '2506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
      couponCode: 'WELCOME10',
    });
    expect(result.success).toBe(true);
  });

  it('parses wishlist response payload', () => {
    const parsed = wishlistResponseSchema.parse({
      id: '2506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
      userId: '3506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
      name: 'My Wishlist',
      isDefault: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      items: [
        {
          id: '4506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
          wishlistId: '2506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
          productId: '5506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
          createdAt: new Date().toISOString(),
        },
      ],
    });

    expect(parsed.items).toHaveLength(1);
  });

  it('parses checkout discount validation response', () => {
    const parsed = checkoutDiscountValidationResponseSchema.parse({
      valid: true,
      discountAmount: '10.00',
      currency: 'USD',
      source: 'coupon',
      sourceId: '2506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
      label: 'WELCOME10',
      code: 'WELCOME10',
    });

    expect(parsed.valid).toBe(true);
  });

  it('parses auth response without exposing refresh token', () => {
    const parsed = authResponseSchema.parse({
      accessToken: 'access-token',
      user: {
        id: '2506b8f1-9d6d-4f9e-a482-e3ccd2dbec95',
        email: 'user@example.com',
        roles: ['customer'],
      },
    });

    expect(parsed.accessToken).toBe('access-token');
  });

  it('parses analytics events feed', () => {
    const parsed = analyticsEventsListResponseSchema.parse({
      data: [
        {
          id: '1',
          event: 'review.created',
          payload: { reviewId: '2506b8f1-9d6d-4f9e-a482-e3ccd2dbec95' },
          timestamp: new Date().toISOString(),
        },
      ],
      pageInfo: { hasNext: false, nextCursor: null },
    });

    expect(parsed.data[0]?.event).toBe('review.created');
  });
});
