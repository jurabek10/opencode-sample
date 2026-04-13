import { BadRequestException } from '@nestjs/common';
import assert from 'node:assert/strict';
import test from 'node:test';

import { PromotionsService } from '../../src/modules/promotions/promotions.service';

const baseOrder = {
  id: 'order-1',
  userId: 'user-1',
  currency: 'USD',
  totalAmount: '100.00',
  paymentStatus: 'pending',
};

const basePromotion = {
  id: 'promo-1',
  name: 'Spring Promo',
  discountType: 'fixed',
  discountValue: '10.00',
  currency: 'USD',
  minOrderAmount: null,
  maxDiscountAmount: null,
  isActive: true,
  startsAt: null,
  endsAt: null,
};

test('PromotionsService applyForCheckout uses transaction-scoped reads/writes', async () => {
  const outOfTransactionReads = {
    orders: 0,
    promotions: 0,
  };

  const tx = {
    query: {
      orders: {
        findFirst: async () => baseOrder,
      },
      promotions: {
        findFirst: async () => basePromotion,
      },
    },
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [],
        }),
      }),
    }),
    insert: () => ({
      values: () => ({
        returning: async () => [
          {
            id: 'discount-1',
            orderId: 'order-1',
            couponId: null,
            promotionId: 'promo-1',
            discountType: 'fixed',
            code: null,
            label: 'Spring Promo',
            amount: '10.00',
            currency: 'USD',
          },
        ],
      }),
    }),
    update: () => ({
      set: () => ({
        where: () => ({
          returning: async () => [{ id: 'order-1' }],
        }),
      }),
    }),
  };

  const databaseService = {
    db: {
      query: {
        orders: {
          findFirst: async () => {
            outOfTransactionReads.orders += 1;
            return baseOrder;
          },
        },
        promotions: {
          findFirst: async () => {
            outOfTransactionReads.promotions += 1;
            return basePromotion;
          },
        },
      },
      transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    },
  };

  const analyticsService = {
    events: [] as Array<Record<string, unknown>>,
    track: function (_event: string, payload: Record<string, unknown>) {
      this.events.push(payload);
    },
  };

  const service = new PromotionsService(databaseService as never, analyticsService as never);
  const response = await service.applyForCheckout('user-1', ['customer'], {
    orderId: 'order-1',
    promotionId: 'promo-1',
  });

  assert.equal(response.previousTotalAmount, '100.00');
  assert.equal(response.newTotalAmount, '90.00');
  assert.equal(outOfTransactionReads.orders, 0);
  assert.equal(outOfTransactionReads.promotions, 0);
  assert.equal(analyticsService.events.length, 1);
});

test('PromotionsService applyForCheckout rejects when order becomes paid before total update', async () => {
  const tx = {
    query: {
      orders: {
        findFirst: async () => baseOrder,
      },
      promotions: {
        findFirst: async () => basePromotion,
      },
    },
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [],
        }),
      }),
    }),
    insert: () => ({
      values: () => ({
        returning: async () => [
          {
            id: 'discount-2',
            orderId: 'order-1',
            couponId: null,
            promotionId: 'promo-1',
            discountType: 'fixed',
            code: null,
            label: 'Spring Promo',
            amount: '10.00',
            currency: 'USD',
          },
        ],
      }),
    }),
    update: () => ({
      set: () => ({
        where: () => ({
          returning: async () => [],
        }),
      }),
    }),
  };

  const databaseService = {
    db: {
      query: {
        orders: {
          findFirst: async () => baseOrder,
        },
        promotions: {
          findFirst: async () => basePromotion,
        },
      },
      transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    },
  };

  const analyticsService = {
    events: [] as Array<Record<string, unknown>>,
    track: function (_event: string, payload: Record<string, unknown>) {
      this.events.push(payload);
    },
  };

  const service = new PromotionsService(databaseService as never, analyticsService as never);

  await assert.rejects(
    () =>
      service.applyForCheckout('user-1', ['customer'], {
        orderId: 'order-1',
        promotionId: 'promo-1',
      }),
    (error: unknown) => {
      assert.ok(error instanceof BadRequestException);
      assert.equal((error.getResponse() as { code: string }).code, 'ORDER_ALREADY_PAID');
      return true;
    },
  );

  assert.equal(analyticsService.events.length, 0);
});
