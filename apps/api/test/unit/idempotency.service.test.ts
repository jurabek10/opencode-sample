import { ConflictException } from '@nestjs/common';
import assert from 'node:assert/strict';
import test from 'node:test';

import { IdempotencyService } from '../../src/modules/common/idempotency.service';

test('IdempotencyService rejects key reuse with different payload', async () => {
  const databaseService = {
    db: {
      insert: () => ({
        values: async () => {
          throw { code: '23505' };
        },
      }),
      query: {
        idempotencyKeys: {
          findFirst: async () => ({
            userId: 'user-1',
            scope: 'payments.confirm',
            key: 'same-key',
            requestHash: 'old-hash',
            state: 'completed',
            responseStatus: 201,
            responseBody: { ok: true },
            updatedAt: new Date(),
          }),
        },
      },
      update: () => ({
        set: () => ({
          where: async () => undefined,
        }),
      }),
    },
  };

  const service = new IdempotencyService(databaseService as never);

  await assert.rejects(
    () =>
      service.execute({
        userId: 'user-1',
        scope: 'payments.confirm',
        key: 'same-key',
        request: { paymentId: 'pay-1', success: true },
        execute: async () => ({ ok: true }),
      }),
    (error: unknown) => {
      assert.ok(error instanceof ConflictException);
      assert.equal((error.getResponse() as { code: string }).code, 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_PAYLOAD');
      return true;
    },
  );
});
