import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { coupons, orderDiscounts, orders, promotions } from '@repo/db';
import type {
  CheckoutDiscountApplyInput,
  CheckoutDiscountValidateInput,
  CouponCreateInput,
  CouponUpdateInput,
  GrowthAdminListQueryInput,
  PromotionCreateInput,
  PromotionUpdateInput,
} from '@repo/validation';
import { and, desc, eq, gte, isNull, lt, lte, ne, or, sql } from 'drizzle-orm';

import { AnalyticsService } from '../analytics/analytics.service';
import { mapDatabaseConstraintError } from '../common/database-error.util';
import { minorUnitsToMoneyString, moneyToMinorUnits } from '../common/money.util';
import { DatabaseService } from '../database/database.service';

type DiscountCandidate = {
  source: 'coupon' | 'promotion';
  id: string;
  code: string | null;
  label: string;
  discountType: 'percent' | 'fixed';
  discountValue: string;
  currency: string | null;
  minOrderAmount: string | null;
  maxDiscountAmount: string | null;
  usageLimit?: number | null;
  usageCount?: number;
};

type DiscountQueryContext = Pick<DatabaseService['db'], 'query'>;

const canManageOrder = (roles: string[]) => roles.includes('admin') || roles.includes('manager');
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

@Injectable()
export class PromotionsService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly analyticsService: AnalyticsService,
  ) {}

  async createCoupon(createdByUserId: string, input: CouponCreateInput) {
    try {
      const [created] = await this.databaseService.db
        .insert(coupons)
        .values({
          ...input,
          code: input.code.toUpperCase(),
          currency: input.currency?.toUpperCase(),
          createdByUserId,
          discountValue: String(input.discountValue),
          minOrderAmount: input.minOrderAmount === undefined ? null : String(input.minOrderAmount),
          maxDiscountAmount: input.maxDiscountAmount === undefined ? null : String(input.maxDiscountAmount),
        })
        .returning();

      if (!created) {
        throw new BadRequestException({ code: 'COUPON_CREATE_FAILED', message: 'Unable to create coupon' });
      }

      return created;
    } catch (error) {
      const mapped = mapDatabaseConstraintError(error, {
        unique: {
          coupons_code_unique: {
            code: 'COUPON_CODE_EXISTS',
            message: 'Coupon code already exists',
          },
        },
      });
      if (mapped) {
        throw mapped;
      }
      throw error;
    }
  }

  async listCoupons(query: GrowthAdminListQueryInput) {
    const decoded = query.cursor ? decodeCursor(query.cursor) : null;
    const whereClause = decoded
      ? or(lt(coupons.createdAt, decoded.createdAt), and(eq(coupons.createdAt, decoded.createdAt), lt(coupons.id, decoded.id)))
      : undefined;
    const rows = whereClause
      ? await this.databaseService.db
          .select()
          .from(coupons)
          .where(whereClause)
          .orderBy(desc(coupons.createdAt), desc(coupons.id))
          .limit(query.limit + 1)
      : await this.databaseService.db.select().from(coupons).orderBy(desc(coupons.createdAt), desc(coupons.id)).limit(query.limit + 1);

    const hasNext = rows.length > query.limit;
    const data = hasNext ? rows.slice(0, query.limit) : rows;
    const last = data[data.length - 1];
    return {
      data,
      pageInfo: {
        hasNext,
        nextCursor: hasNext && last ? encodeCursor(last.createdAt, last.id) : null,
      },
    };
  }

  async updateCoupon(couponId: string, input: CouponUpdateInput) {
    const [updated] = await this.databaseService.db
      .update(coupons)
      .set({
        ...input,
        code: input.code?.toUpperCase(),
        currency: input.currency?.toUpperCase(),
        discountValue: input.discountValue === undefined ? undefined : String(input.discountValue),
        minOrderAmount: input.minOrderAmount === undefined ? undefined : String(input.minOrderAmount),
        maxDiscountAmount: input.maxDiscountAmount === undefined ? undefined : String(input.maxDiscountAmount),
        updatedAt: new Date(),
      })
      .where(eq(coupons.id, couponId))
      .returning();

    if (!updated) {
      throw new NotFoundException({ code: 'COUPON_NOT_FOUND', message: 'Coupon not found' });
    }
    return updated;
  }

  async createPromotion(createdByUserId: string, input: PromotionCreateInput) {
    const [created] = await this.databaseService.db
      .insert(promotions)
      .values({
        ...input,
        currency: input.currency?.toUpperCase(),
        createdByUserId,
        discountValue: String(input.discountValue),
        minOrderAmount: input.minOrderAmount === undefined ? null : String(input.minOrderAmount),
        maxDiscountAmount: input.maxDiscountAmount === undefined ? null : String(input.maxDiscountAmount),
      })
      .returning();

    if (!created) {
      throw new BadRequestException({ code: 'PROMOTION_CREATE_FAILED', message: 'Unable to create promotion' });
    }

    return created;
  }

  async listPromotions(query: GrowthAdminListQueryInput) {
    const decoded = query.cursor ? decodeCursor(query.cursor) : null;
    const whereClause = decoded
      ? or(lt(promotions.createdAt, decoded.createdAt), and(eq(promotions.createdAt, decoded.createdAt), lt(promotions.id, decoded.id)))
      : undefined;
    const rows = whereClause
      ? await this.databaseService.db
          .select()
          .from(promotions)
          .where(whereClause)
          .orderBy(desc(promotions.createdAt), desc(promotions.id))
          .limit(query.limit + 1)
      : await this.databaseService.db
          .select()
          .from(promotions)
          .orderBy(desc(promotions.createdAt), desc(promotions.id))
          .limit(query.limit + 1);

    const hasNext = rows.length > query.limit;
    const data = hasNext ? rows.slice(0, query.limit) : rows;
    const last = data[data.length - 1];
    return {
      data,
      pageInfo: {
        hasNext,
        nextCursor: hasNext && last ? encodeCursor(last.createdAt, last.id) : null,
      },
    };
  }

  async updatePromotion(promotionId: string, input: PromotionUpdateInput) {
    const [updated] = await this.databaseService.db
      .update(promotions)
      .set({
        ...input,
        currency: input.currency?.toUpperCase(),
        discountValue: input.discountValue === undefined ? undefined : String(input.discountValue),
        minOrderAmount: input.minOrderAmount === undefined ? undefined : String(input.minOrderAmount),
        maxDiscountAmount: input.maxDiscountAmount === undefined ? undefined : String(input.maxDiscountAmount),
        updatedAt: new Date(),
      })
      .where(eq(promotions.id, promotionId))
      .returning();

    if (!updated) {
      throw new NotFoundException({ code: 'PROMOTION_NOT_FOUND', message: 'Promotion not found' });
    }
    return updated;
  }

  async validateForCheckout(userId: string, roles: string[], input: CheckoutDiscountValidateInput) {
    const order = await this.getOrderForDiscount(this.databaseService.db, userId, roles, input.orderId);
    const candidate = await this.resolveActiveDiscount(this.databaseService.db, input);
    this.assertFixedDiscountCurrency(order.currency, candidate);
    const amount = this.computeDiscountAmount(order.totalAmount, candidate);

    return {
      valid: amount > 0n,
      discountAmount: minorUnitsToMoneyString(amount),
      currency: order.currency,
      source: candidate.source,
      sourceId: candidate.id,
      label: candidate.label,
      code: candidate.code,
    };
  }

  async applyForCheckout(userId: string, roles: string[], input: CheckoutDiscountApplyInput) {
    try {
      return await this.databaseService.db.transaction(async (tx) => {
        const order = await this.getOrderForDiscount(tx, userId, roles, input.orderId);
        const existing = await tx.select({ id: orderDiscounts.id }).from(orderDiscounts).where(eq(orderDiscounts.orderId, order.id)).limit(1);
        if (existing.length > 0) {
          throw new BadRequestException({ code: 'ORDER_DISCOUNT_ALREADY_APPLIED', message: 'A discount already exists for this order' });
        }

        const candidate = await this.resolveActiveDiscount(tx, input);
        this.assertFixedDiscountCurrency(order.currency, candidate);
        const discountAmountMinor = this.computeDiscountAmount(order.totalAmount, candidate);
        if (discountAmountMinor <= 0n) {
          throw new BadRequestException({ code: 'DISCOUNT_NOT_APPLICABLE', message: 'Discount does not apply to this order' });
        }

        const orderTotalMinor = moneyToMinorUnits(order.totalAmount);
        const discountedTotal = orderTotalMinor - discountAmountMinor;
        if (discountedTotal < 0n) {
          throw new BadRequestException({ code: 'DISCOUNT_INVALID', message: 'Discount exceeds order total' });
        }

        if (candidate.source === 'coupon') {
          const [updatedCoupon] = await tx
            .update(coupons)
            .set({ usageCount: sql`${coupons.usageCount} + 1`, updatedAt: new Date() })
            .where(and(eq(coupons.id, candidate.id), sql`(${coupons.usageLimit} is null or ${coupons.usageCount} < ${coupons.usageLimit})`))
            .returning({ id: coupons.id });

          if (!updatedCoupon) {
            throw new BadRequestException({ code: 'COUPON_USAGE_LIMIT_REACHED', message: 'Coupon usage limit reached' });
          }
        }

        const [createdDiscount] = await tx
          .insert(orderDiscounts)
          .values({
            orderId: order.id,
            couponId: candidate.source === 'coupon' ? candidate.id : null,
            promotionId: candidate.source === 'promotion' ? candidate.id : null,
            discountType: candidate.discountType,
            code: candidate.code,
            label: candidate.label,
            amount: minorUnitsToMoneyString(discountAmountMinor),
            currency: order.currency,
          })
          .returning();

        if (!createdDiscount) {
          throw new BadRequestException({ code: 'ORDER_DISCOUNT_CREATE_FAILED', message: 'Unable to save order discount' });
        }

        const [updatedOrder] = await tx
          .update(orders)
          .set({ totalAmount: minorUnitsToMoneyString(discountedTotal), updatedAt: new Date() })
          .where(and(eq(orders.id, order.id), ne(orders.paymentStatus, 'paid')))
          .returning({ id: orders.id });

        if (!updatedOrder) {
          throw new BadRequestException({ code: 'ORDER_ALREADY_PAID', message: 'Cannot modify paid order discounts' });
        }

        this.analyticsService.track('coupon.applied', {
          userId,
          orderId: order.id,
          source: candidate.source,
          sourceId: candidate.id,
          amount: minorUnitsToMoneyString(discountAmountMinor),
          currency: order.currency,
        });

        return {
          orderId: order.id,
          previousTotalAmount: String(order.totalAmount),
          newTotalAmount: minorUnitsToMoneyString(discountedTotal),
          discount: createdDiscount,
        };
      });
    } catch (error) {
      const mapped = mapDatabaseConstraintError(error, {
        unique: {
          order_discounts_order_id_unique_idx: {
            code: 'ORDER_DISCOUNT_ALREADY_APPLIED',
            message: 'A discount already exists for this order',
          },
        },
        check: {
          order_discounts_source_xor_chk: {
            code: 'ORDER_DISCOUNT_SOURCE_INVALID',
            message: 'Exactly one discount source is required',
          },
        },
      });

      if (mapped) {
        throw mapped;
      }

      throw error;
    }
  }

  private async getOrderForDiscount(context: DiscountQueryContext, userId: string, roles: string[], orderId: string) {
    const order = await context.query.orders.findFirst({ where: eq(orders.id, orderId) });
    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: 'Order not found' });
    }
    if (!canManageOrder(roles) && order.userId !== userId) {
      throw new ForbiddenException({ code: 'ORDER_FORBIDDEN', message: 'You do not have access to this order' });
    }
    if (order.paymentStatus === 'paid') {
      throw new BadRequestException({ code: 'ORDER_ALREADY_PAID', message: 'Cannot modify paid order discounts' });
    }

    return order;
  }

  private async resolveActiveDiscount(
    context: DiscountQueryContext,
    input: CheckoutDiscountApplyInput | CheckoutDiscountValidateInput,
  ): Promise<DiscountCandidate> {
    const now = new Date();

    if (input.couponCode) {
      const normalized = input.couponCode.trim().toUpperCase();
      const coupon = await context.query.coupons.findFirst({
        where: and(
          eq(coupons.code, normalized),
          eq(coupons.isActive, true),
          or(isNull(coupons.startsAt), lte(coupons.startsAt, now)),
          or(isNull(coupons.endsAt), gte(coupons.endsAt, now)),
        ),
      });

      if (!coupon) {
        throw new NotFoundException({ code: 'COUPON_NOT_FOUND', message: 'Coupon not found or inactive' });
      }

      if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) {
        throw new BadRequestException({ code: 'COUPON_USAGE_LIMIT_REACHED', message: 'Coupon usage limit reached' });
      }

      return {
        source: 'coupon',
        id: coupon.id,
        code: coupon.code,
        label: coupon.code,
        discountType: coupon.discountType as 'percent' | 'fixed',
        discountValue: String(coupon.discountValue),
        currency: coupon.currency,
        minOrderAmount: coupon.minOrderAmount,
        maxDiscountAmount: coupon.maxDiscountAmount,
        usageLimit: coupon.usageLimit,
        usageCount: coupon.usageCount,
      };
    }

    const promotion = await context.query.promotions.findFirst({
      where: and(
        eq(promotions.id, input.promotionId!),
        eq(promotions.isActive, true),
        or(isNull(promotions.startsAt), lte(promotions.startsAt, now)),
        or(isNull(promotions.endsAt), gte(promotions.endsAt, now)),
      ),
    });

    if (!promotion) {
      throw new NotFoundException({ code: 'PROMOTION_NOT_FOUND', message: 'Promotion not found or inactive' });
    }

    return {
      source: 'promotion',
      id: promotion.id,
      code: null,
      label: promotion.name,
      discountType: promotion.discountType as 'percent' | 'fixed',
      discountValue: String(promotion.discountValue),
      currency: promotion.currency,
      minOrderAmount: promotion.minOrderAmount,
      maxDiscountAmount: promotion.maxDiscountAmount,
    };
  }

  private computeDiscountAmount(orderTotalAmount: string, candidate: DiscountCandidate) {
    const totalMinor = moneyToMinorUnits(orderTotalAmount);
    if (candidate.minOrderAmount && totalMinor < moneyToMinorUnits(candidate.minOrderAmount)) {
      return 0n;
    }

    let discountMinor =
      candidate.discountType === 'percent'
        ? (totalMinor * BigInt(Math.round(Number(candidate.discountValue) * 100))) / 10_000n
        : moneyToMinorUnits(candidate.discountValue);

    if (candidate.maxDiscountAmount) {
      const maxMinor = moneyToMinorUnits(candidate.maxDiscountAmount);
      if (discountMinor > maxMinor) {
        discountMinor = maxMinor;
      }
    }

    return discountMinor > totalMinor ? totalMinor : discountMinor;
  }

  private assertFixedDiscountCurrency(orderCurrency: string, candidate: DiscountCandidate) {
    if (candidate.discountType !== 'fixed' || !candidate.currency) {
      return;
    }

    if (candidate.currency.toUpperCase() !== orderCurrency.toUpperCase()) {
      throw new BadRequestException({
        code: 'DISCOUNT_CURRENCY_MISMATCH',
        message: 'Fixed discount currency must match order currency',
      });
    }
  }
}
