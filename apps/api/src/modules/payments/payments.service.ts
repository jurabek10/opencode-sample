import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { orderStatusHistory, orders, paymentTransactions, payments } from '@repo/db';
import type { PaymentConfirmInput, PaymentCreateAttemptInput } from '@repo/validation';
import { and, desc, eq, ne } from 'drizzle-orm';

import { mapDatabaseConstraintError } from '../common/database-error.util';
import { IdempotencyService } from '../common/idempotency.service';
import { DatabaseService } from '../database/database.service';

const canManageOrders = (roles: string[]) => roles.includes('admin') || roles.includes('manager');

@Injectable()
export class PaymentsService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  async createAttempt(userId: string, roles: string[], input: PaymentCreateAttemptInput) {
    const order = await this.databaseService.db.query.orders.findFirst({ where: eq(orders.id, input.orderId) });
    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: 'Order not found' });
    }

    if (!canManageOrders(roles) && order.userId !== userId) {
      throw new ForbiddenException({ code: 'ORDER_FORBIDDEN', message: 'You do not have access to this order' });
    }

    if (order.paymentStatus === 'paid') {
      throw new BadRequestException({ code: 'ORDER_ALREADY_PAID', message: 'Order is already paid' });
    }

    const existingSucceededPayment = await this.databaseService.db.query.payments.findFirst({
      where: and(eq(payments.orderId, order.id), eq(payments.status, 'succeeded')),
    });

    if (existingSucceededPayment) {
      throw new BadRequestException({ code: 'ORDER_ALREADY_PAID', message: 'Order is already paid' });
    }

    try {
      return await this.databaseService.db.transaction(async (tx) => {
        const [payment] = await tx
          .insert(payments)
          .values({
            orderId: order.id,
            provider: input.provider,
            status: 'requires_confirmation',
            amount: String(order.totalAmount),
            currency: order.currency,
          })
          .returning();

        if (!payment) {
          throw new BadRequestException({ code: 'PAYMENT_CREATE_FAILED', message: 'Unable to create payment attempt' });
        }

        const [transaction] = await tx
          .insert(paymentTransactions)
          .values({
            paymentId: payment.id,
            type: 'attempt',
            status: 'pending',
            amount: String(order.totalAmount),
            currency: order.currency,
            payload: { provider: input.provider },
          })
          .returning();

        if (!transaction) {
          throw new BadRequestException({ code: 'PAYMENT_TRANSACTION_CREATE_FAILED', message: 'Unable to record payment attempt transaction' });
        }

        return { payment, transaction };
      });
    } catch (error) {
      const mapped = mapDatabaseConstraintError(error, {
        foreignKey: {
          payments_order_id_orders_id_fk: { code: 'ORDER_NOT_FOUND', message: 'Order does not exist' },
        },
      });
      if (mapped) {
        throw mapped;
      }
      throw error;
    }
  }

  async confirm(userId: string, roles: string[], paymentId: string, idempotencyKey: string, input: PaymentConfirmInput) {
    const { response } = await this.idempotencyService.execute<{
      payment: typeof payments.$inferSelect;
      transaction: typeof paymentTransactions.$inferSelect;
    }>({
      userId,
      scope: 'payments.confirm',
      key: idempotencyKey,
      request: { paymentId, ...input },
      successStatus: 201,
      execute: async () => {
        try {
          return await this.databaseService.db.transaction(async (tx) => {
            const payment = await tx.query.payments.findFirst({ where: eq(payments.id, paymentId) });
            if (!payment) {
              throw new NotFoundException({ code: 'PAYMENT_NOT_FOUND', message: 'Payment not found' });
            }

            const order = await tx.query.orders.findFirst({ where: eq(orders.id, payment.orderId) });
            if (!order) {
              throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: 'Order not found' });
            }

            if (!canManageOrders(roles) && order.userId !== userId) {
              throw new ForbiddenException({ code: 'PAYMENT_FORBIDDEN', message: 'You do not have access to this payment' });
            }

            if (payment.status === 'succeeded') {
              const [existingSuccessTransaction] = await tx
                .select()
                .from(paymentTransactions)
                .where(and(eq(paymentTransactions.paymentId, payment.id), eq(paymentTransactions.type, 'confirmation')))
                .orderBy(desc(paymentTransactions.createdAt))
                .limit(1);

              if (!existingSuccessTransaction) {
                throw new NotFoundException({
                  code: 'PAYMENT_TRANSACTION_NOT_FOUND',
                  message: 'Payment confirmation transaction not found',
                });
              }

              return { payment, transaction: existingSuccessTransaction };
            }

            const isSuccess = input.success;
            if (isSuccess && order.paymentStatus === 'paid') {
              throw new BadRequestException({ code: 'ORDER_ALREADY_PAID', message: 'Order is already paid' });
            }

            const paymentStatus = isSuccess ? 'succeeded' : 'failed';
            const [updatedPayment] = await tx
              .update(payments)
              .set({
                status: paymentStatus,
                providerReference: input.providerReference,
                confirmedAt: isSuccess ? new Date() : null,
                updatedAt: new Date(),
              })
              .where(and(eq(payments.id, payment.id), ne(payments.status, 'succeeded')))
              .returning();

            if (!updatedPayment) {
              const refreshedPayment = await tx.query.payments.findFirst({ where: eq(payments.id, payment.id) });
              if (!refreshedPayment) {
                throw new NotFoundException({ code: 'PAYMENT_NOT_FOUND', message: 'Payment not found' });
              }

              const [latestTransaction] = await tx
                .select()
                .from(paymentTransactions)
                .where(and(eq(paymentTransactions.paymentId, payment.id), eq(paymentTransactions.type, 'confirmation')))
                .orderBy(desc(paymentTransactions.createdAt))
                .limit(1);

              if (!latestTransaction) {
                throw new NotFoundException({
                  code: 'PAYMENT_TRANSACTION_NOT_FOUND',
                  message: 'Payment confirmation transaction not found',
                });
              }

              return { payment: refreshedPayment, transaction: latestTransaction };
            }

            const [createdTransaction] = await tx.insert(paymentTransactions).values({
              paymentId: payment.id,
              type: 'confirmation',
              status: isSuccess ? 'succeeded' : 'failed',
              amount: String(payment.amount),
              currency: payment.currency,
              providerReference: input.providerReference,
              payload: { success: isSuccess },
            }).returning();

            if (!createdTransaction) {
              throw new NotFoundException({
                code: 'PAYMENT_TRANSACTION_NOT_FOUND',
                message: 'Payment confirmation transaction not found',
              });
            }

            if (isSuccess) {
              const [updatedOrder] = await tx
                .update(orders)
                .set({
                  paymentStatus: 'paid',
                  status: 'paid',
                  updatedAt: new Date(),
                })
                .where(and(eq(orders.id, order.id), ne(orders.paymentStatus, 'paid')))
                .returning({ id: orders.id });

              if (!updatedOrder) {
                throw new BadRequestException({ code: 'ORDER_ALREADY_PAID', message: 'Order is already paid' });
              }
            } else {
              await tx
                .update(orders)
                .set({
                  paymentStatus: 'failed',
                  updatedAt: new Date(),
                })
                .where(and(eq(orders.id, order.id), ne(orders.paymentStatus, 'paid')));
            }

            await tx.insert(orderStatusHistory).values({
              orderId: order.id,
              status: isSuccess ? 'paid' : order.status,
              note: isSuccess ? 'Payment confirmed' : 'Payment failed',
              createdByUserId: userId,
            });

            return { payment: updatedPayment, transaction: createdTransaction };
          });
        } catch (error) {
          const mapped = mapDatabaseConstraintError(error, {
            unique: {
              payments_order_succeeded_unique_idx: {
                code: 'ORDER_ALREADY_PAID',
                message: 'Order is already paid',
              },
            },
          });

          if (mapped) {
            throw mapped;
          }

          throw error;
        }
      },
    });

    return response;
  }
}
