import { BadRequestException } from '@nestjs/common';
import assert from 'node:assert/strict';
import test from 'node:test';

import { OrdersService } from '../../src/modules/orders/orders.service';

test('OrdersService rejects checkout for mixed-currency cart items', async () => {
  const tx = {
    query: {
      carts: {
        findFirst: async () => ({
          id: 'cart-1',
          userId: 'user-1',
          status: 'active',
          currency: null,
        }),
      },
    },
    select: () => ({
      from: (_table: unknown) => ({
        where: async () => [
          { variantId: 'variant-1', quantity: 1, unitPrice: '10.00', currency: 'USD' },
          { variantId: 'variant-2', quantity: 1, unitPrice: '15.00', currency: 'EUR' },
        ],
      }),
    }),
  };

  const databaseService = {
    db: {
      transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    },
  };

  const idempotencyService = {
    execute: async <TResponse>(input: { execute: () => Promise<TResponse> }) => ({
      cached: false,
      statusCode: 201,
      response: await input.execute(),
    }),
  };

  const service = new OrdersService(databaseService as never, idempotencyService as never);

  await assert.rejects(
    () => service.placeOrderFromActiveCart('user-1', 'idem-order-1'),
    (error: unknown) => {
      assert.ok(error instanceof BadRequestException);
      assert.equal((error.getResponse() as { code: string }).code, 'CART_MIXED_CURRENCY');
      return true;
    },
  );
});
