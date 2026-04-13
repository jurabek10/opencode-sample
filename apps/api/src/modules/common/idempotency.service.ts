import { ConflictException, HttpException, Injectable } from '@nestjs/common';
import { idempotencyKeys } from '@repo/db';
import { and, eq, lt } from 'drizzle-orm';
import { createHash } from 'node:crypto';

import { DatabaseService } from '../database/database.service';

type ExecuteIdempotentInput<TResponse> = {
  userId: string;
  scope: string;
  key: string;
  request: unknown;
  successStatus?: number;
  execute: () => Promise<TResponse>;
};

type IdempotentResult<TResponse> = {
  cached: boolean;
  statusCode: number;
  response: TResponse;
};

const UNIQUE_VIOLATION = '23505';
const DEFAULT_SUCCESS_STATUS = 200;
const DEFAULT_PROCESSING_TTL_MS = 15 * 60 * 1000;

@Injectable()
export class IdempotencyService {
  constructor(private readonly databaseService: DatabaseService) {}

  async execute<TResponse>(input: ExecuteIdempotentInput<TResponse>): Promise<IdempotentResult<TResponse>> {
    const requestHash = createHash('sha256').update(JSON.stringify(input.request ?? null)).digest('hex');
    const successStatus = input.successStatus ?? DEFAULT_SUCCESS_STATUS;
    const staleBefore = new Date(Date.now() - DEFAULT_PROCESSING_TTL_MS);

    const inserted = await this.tryInsertProcessingRecord(input.userId, input.scope, input.key, requestHash);

    if (!inserted) {
      const existing = await this.databaseService.db.query.idempotencyKeys.findFirst({
        where: and(
          eq(idempotencyKeys.userId, input.userId),
          eq(idempotencyKeys.scope, input.scope),
          eq(idempotencyKeys.key, input.key),
        ),
      });

      if (!existing) {
        throw new ConflictException({ code: 'IDEMPOTENCY_KEY_CONFLICT', message: 'Idempotency key conflict' });
      }

      if (existing.requestHash !== requestHash) {
        throw new ConflictException({
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_PAYLOAD',
          message: 'Idempotency key cannot be reused with a different payload',
        });
      }

      if (existing.state === 'processing') {
        const recovered = existing.updatedAt <= staleBefore
          ? await this.tryRecoverStaleProcessingRecord(input.userId, input.scope, input.key, staleBefore)
          : false;

        if (recovered) {
          return this.executeAndStoreResult(input.userId, input.scope, input.key, successStatus, input.execute);
        }

        throw new ConflictException({
          code: 'IDEMPOTENCY_REQUEST_IN_PROGRESS',
          message: 'A request with this idempotency key is already processing',
        });
      }

      if (existing.state === 'failed') {
        this.throwStoredFailure(existing.responseStatus, existing.responseBody);
      }

      return {
        cached: true,
        statusCode: existing.responseStatus ?? successStatus,
        response: this.fromRecord<TResponse>(existing.responseBody),
      };
    }

    return this.executeAndStoreResult(input.userId, input.scope, input.key, successStatus, input.execute);
  }

  private async executeAndStoreResult<TResponse>(
    userId: string,
    scope: string,
    key: string,
    successStatus: number,
    execute: () => Promise<TResponse>,
  ): Promise<IdempotentResult<TResponse>> {
    try {
      const response = await execute();

      await this.databaseService.db
        .update(idempotencyKeys)
        .set({
          state: 'completed',
          responseStatus: successStatus,
          responseBody: this.toRecord(response),
          updatedAt: new Date(),
        })
        .where(and(eq(idempotencyKeys.userId, userId), eq(idempotencyKeys.scope, scope), eq(idempotencyKeys.key, key)));

      return { cached: false, statusCode: successStatus, response };
    } catch (error) {
      await this.databaseService.db
        .update(idempotencyKeys)
        .set({
          state: 'failed',
          responseStatus: this.statusFromError(error),
          responseBody: this.errorBody(error),
          updatedAt: new Date(),
        })
        .where(and(eq(idempotencyKeys.userId, userId), eq(idempotencyKeys.scope, scope), eq(idempotencyKeys.key, key)));

      throw error;
    }
  }

  private async tryRecoverStaleProcessingRecord(userId: string, scope: string, key: string, staleBefore: Date) {
    const [row] = await this.databaseService.db
      .update(idempotencyKeys)
      .set({ updatedAt: new Date() })
      .where(
        and(
          eq(idempotencyKeys.userId, userId),
          eq(idempotencyKeys.scope, scope),
          eq(idempotencyKeys.key, key),
          eq(idempotencyKeys.state, 'processing'),
          lt(idempotencyKeys.updatedAt, staleBefore),
        ),
      )
      .returning({ id: idempotencyKeys.id });

    return Boolean(row);
  }

  private async tryInsertProcessingRecord(userId: string, scope: string, key: string, requestHash: string) {
    try {
      await this.databaseService.db.insert(idempotencyKeys).values({
        userId,
        scope,
        key,
        requestHash,
        state: 'processing',
      });
      return true;
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === UNIQUE_VIOLATION) {
        return false;
      }
      throw error;
    }
  }

  private statusFromError(error: unknown): number {
    if (error instanceof HttpException) {
      return error.getStatus();
    }
    return 500;
  }

  private throwStoredFailure(responseStatus: number | null, responseBody: unknown): never {
    throw new HttpException(
      this.errorRecord(responseBody) ?? {
        code: 'IDEMPOTENCY_KEY_PREVIOUSLY_FAILED',
        message: 'This idempotency request previously failed',
      },
      responseStatus ?? 409,
    );
  }

  private errorBody(error: unknown): Record<string, unknown> {
    if (error instanceof HttpException) {
      const body = error.getResponse();
      if (typeof body === 'object' && body !== null) {
        return body as Record<string, unknown>;
      }
      return { message: String(body) };
    }

    if (error instanceof Error) {
      return { code: 'INTERNAL_SERVER_ERROR', message: error.message };
    }

    return { code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' };
  }

  private toRecord<TResponse>(response: TResponse): unknown {
    if (response === undefined) {
      return null;
    }

    return JSON.parse(JSON.stringify(response)) as unknown;
  }

  private fromRecord<TResponse>(record: unknown): TResponse {
    return (record ?? null) as TResponse;
  }

  private errorRecord(value: unknown): Record<string, unknown> | null {
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }

    if (typeof value === 'string') {
      return { message: value };
    }

    return null;
  }
}
