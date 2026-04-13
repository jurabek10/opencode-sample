import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { cartItems, carts, orderDiscounts, orderItems, orderStatusHistory, orders, productVariants } from '@repo/db';
import type { OrdersListQueryInput } from '@repo/validation';
import { and, desc, eq, inArray, lt, or } from 'drizzle-orm';

import { mapDatabaseConstraintError } from '../common/database-error.util';
import { IdempotencyService } from '../common/idempotency.service';
import { minorUnitsToMoneyString, multiplyMoneyByQuantity } from '../common/money.util';
import { DatabaseService } from '../database/database.service';

const encodeCursor = (createdAt: Date, id: string) => Buffer.from(`${createdAt.toISOString()}|${id}`, 'utf8').toString('base64url');

const decodeCursor = (cursor: string): { createdAt: Date; id: string } => {
  const decoded = Buffer.from(cursor, 'base64url').toString('utf8');
  const [timestamp, id] = decoded.split('|');
  if (!timestamp || !id) {
    throw new BadRequestException({ code: 'INVALID_CURSOR', message: 'Invalid cursor format' });
  }

  const createdAt = new Date(timestamp);
  if (Number.isNaN(createdAt.getTime())) {
    throw new BadRequestException({ code: 'INVALID_CURSOR', message: 'Invalid cursor timestamp' });
  }

  return { createdAt, id };
};

const canViewAllOrders = (roles: string[]) => roles.includes('admin') || roles.includes('manager');

const generateOrderNumber = () => `ORD-${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${Math.floor(Math.random() * 1_000_000)}`;

@Injectable()
export class OrdersService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  async placeOrderFromActiveCart(userId: string, idempotencyKey: string) {
    const { response } = await this.idempotencyService.execute<Awaited<ReturnType<OrdersService['getOrderDetail']>>>({
      userId,
      scope: 'orders.checkout',
      key: idempotencyKey,
      request: {},
      successStatus: 201,
      execute: async () => {
        try {
          const orderId = await this.databaseService.db.transaction(async (tx) => {
            const activeCart = await tx.query.carts.findFirst({ where: and(eq(carts.userId, userId), eq(carts.status, 'active')) });
            if (!activeCart) {
              throw new BadRequestException({ code: 'CART_EMPTY', message: 'Cart is empty' });
            }

            const currentCartItems = await tx.select().from(cartItems).where(eq(cartItems.cartId, activeCart.id));
            if (currentCartItems.length === 0) {
              throw new BadRequestException({ code: 'CART_EMPTY', message: 'Cart is empty' });
            }

            const cartCurrencies = [...new Set(currentCartItems.map((item) => item.currency))];
            if (cartCurrencies.length !== 1) {
              throw new BadRequestException({ code: 'CART_MIXED_CURRENCY', message: 'Cart contains multiple currencies' });
            }

            const cartCurrency = cartCurrencies[0]!;
            if (activeCart.currency && activeCart.currency !== cartCurrency) {
              throw new BadRequestException({
                code: 'CART_MIXED_CURRENCY',
                message: 'Cart currency does not match cart item currencies',
              });
            }

            const variantIds = [...new Set(currentCartItems.map((item) => item.variantId))];
            const variants = await tx.select().from(productVariants).where(inArray(productVariants.id, variantIds));
            const variantsMap = new Map(variants.map((variant) => [variant.id, variant]));

            for (const item of currentCartItems) {
              const variant = variantsMap.get(item.variantId);
              if (!variant || !variant.isActive) {
                throw new BadRequestException({ code: 'VARIANT_NOT_AVAILABLE', message: 'One or more items are unavailable' });
              }
            }

            const [checkedOutCart] = await tx
              .update(carts)
              .set({
                status: 'checked_out',
                currency: cartCurrency,
                checkedOutAt: new Date(),
                updatedAt: new Date(),
              })
              .where(and(eq(carts.id, activeCart.id), eq(carts.status, 'active')))
              .returning({ id: carts.id });

            if (!checkedOutCart) {
              throw new ConflictException({
                code: 'CART_ALREADY_CHECKED_OUT',
                message: 'Cart is already being checked out or has already been checked out',
              });
            }

            const orderCurrency = cartCurrency;
            const subtotalCents = currentCartItems.reduce((sum, item) => sum + multiplyMoneyByQuantity(item.unitPrice, item.quantity), 0n);
            const subtotalAmount = minorUnitsToMoneyString(subtotalCents);

            const [createdOrder] = await tx
              .insert(orders)
              .values({
                orderNumber: generateOrderNumber(),
                userId,
                cartId: activeCart.id,
                status: 'pending_payment',
                paymentStatus: 'pending',
                subtotalAmount,
                totalAmount: subtotalAmount,
                currency: orderCurrency,
              })
              .returning({ id: orders.id });

            if (!createdOrder) {
              throw new BadRequestException({ code: 'ORDER_CREATE_FAILED', message: 'Unable to create order' });
            }

            await tx.insert(orderItems).values(
              currentCartItems.map((item) => {
                const variant = variantsMap.get(item.variantId);
                return {
                  orderId: createdOrder.id,
                  variantId: item.variantId,
                  sku: variant?.sku ?? 'unknown',
                  title: variant?.title ?? 'Unknown item',
                  quantity: item.quantity,
                  unitPrice: String(item.unitPrice),
                  lineTotal: minorUnitsToMoneyString(multiplyMoneyByQuantity(item.unitPrice, item.quantity)),
                  currency: item.currency,
                };
              }),
            );

            await tx.insert(orderStatusHistory).values({
              orderId: createdOrder.id,
              status: 'pending_payment',
              note: 'Order placed from cart checkout',
              createdByUserId: userId,
            });

            return createdOrder.id;
          });

          return this.getOrderDetail(userId, ['customer'], orderId);
        } catch (error) {
          const mapped = mapDatabaseConstraintError(error, {
            unique: {
              orders_cart_id_unique_idx: {
                code: 'CART_ALREADY_CHECKED_OUT',
                message: 'An order has already been created for this cart',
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

  async listOrders(userId: string, roles: string[], query: OrdersListQueryInput) {
    const privileged = canViewAllOrders(roles);
    if (!privileged && query.userId && query.userId !== userId) {
      throw new ForbiddenException({ code: 'ORDERS_SCOPE_FORBIDDEN', message: 'Cannot query orders for another user' });
    }

    const filterUserId = privileged ? query.userId : userId;
    let whereClause = filterUserId ? eq(orders.userId, filterUserId) : undefined;

    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      const cursorFilter = or(lt(orders.createdAt, decoded.createdAt), and(eq(orders.createdAt, decoded.createdAt), lt(orders.id, decoded.id)));
      whereClause = whereClause ? and(whereClause, cursorFilter) : cursorFilter;
    }

    const rows = whereClause
      ? await this.databaseService.db
          .select()
          .from(orders)
          .where(whereClause)
          .orderBy(desc(orders.createdAt), desc(orders.id))
          .limit(query.limit + 1)
      : await this.databaseService.db.select().from(orders).orderBy(desc(orders.createdAt), desc(orders.id)).limit(query.limit + 1);

    const hasNext = rows.length > query.limit;
    const data = hasNext ? rows.slice(0, query.limit) : rows;
    const discountsByOrderId = await this.getDiscountsByOrderIds(data.map((order) => order.id));
    const last = data[data.length - 1];

    return {
      data: data.map((order) => ({
        ...order,
        discounts: discountsByOrderId.get(order.id) ?? [],
      })),
      pageInfo: {
        hasNext,
        nextCursor: hasNext && last ? encodeCursor(last.createdAt, last.id) : null,
      },
    };
  }

  async getOrderDetail(userId: string, roles: string[], orderId: string) {
    const order = await this.databaseService.db.query.orders.findFirst({ where: eq(orders.id, orderId) });
    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: 'Order not found' });
    }

    if (!canViewAllOrders(roles) && order.userId !== userId) {
      throw new ForbiddenException({ code: 'ORDER_FORBIDDEN', message: 'You do not have access to this order' });
    }

    const [items, statusHistory, discounts] = await Promise.all([
      this.databaseService.db.select().from(orderItems).where(eq(orderItems.orderId, orderId)),
      this.databaseService.db
        .select()
        .from(orderStatusHistory)
        .where(eq(orderStatusHistory.orderId, orderId))
        .orderBy(desc(orderStatusHistory.createdAt)),
      this.databaseService.db
        .select()
        .from(orderDiscounts)
        .where(eq(orderDiscounts.orderId, orderId))
        .orderBy(desc(orderDiscounts.createdAt)),
    ]);

    return {
      ...order,
      items,
      statusHistory,
      discounts,
    };
  }

  private async getDiscountsByOrderIds(orderIds: string[]) {
    if (orderIds.length === 0) {
      return new Map<string, Array<(typeof orderDiscounts.$inferSelect)>>();
    }

    const discounts = await this.databaseService.db
      .select()
      .from(orderDiscounts)
      .where(inArray(orderDiscounts.orderId, orderIds))
      .orderBy(desc(orderDiscounts.createdAt));

    return discounts.reduce((map, discount) => {
      const existing = map.get(discount.orderId);
      if (existing) {
        existing.push(discount);
      } else {
        map.set(discount.orderId, [discount]);
      }
      return map;
    }, new Map<string, Array<(typeof orderDiscounts.$inferSelect)>>());
  }
}
