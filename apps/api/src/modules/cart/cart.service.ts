import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { cartItems, carts, productVariants } from '@repo/db';
import type { CartAddItemInput, CartUpdateItemInput } from '@repo/validation';
import { and, eq } from 'drizzle-orm';

import { minorUnitsToMoneyString, multiplyMoneyByQuantity } from '../common/money.util';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class CartService {
  constructor(private readonly databaseService: DatabaseService) {}

  async getActiveCart(userId: string) {
    const cart = await this.ensureActiveCart(userId);
    return this.serializeCart(cart.id);
  }

  async addItem(userId: string, input: CartAddItemInput) {
    const cart = await this.ensureActiveCart(userId);
    const variant = await this.databaseService.db.query.productVariants.findFirst({
      where: and(eq(productVariants.id, input.variantId), eq(productVariants.isActive, true)),
    });

    if (!variant) {
      throw new BadRequestException({ code: 'VARIANT_NOT_AVAILABLE', message: 'Variant is unavailable' });
    }

    const cartCurrency = await this.getSingleCartCurrency(cart.id, cart.currency);
    this.assertCartCurrencyCompatible(cartCurrency, variant.currency);

    const existing = await this.databaseService.db.query.cartItems.findFirst({
      where: and(eq(cartItems.cartId, cart.id), eq(cartItems.variantId, input.variantId)),
    });

    if (existing) {
      await this.databaseService.db
        .update(cartItems)
        .set({ quantity: existing.quantity + input.quantity, updatedAt: new Date() })
        .where(eq(cartItems.id, existing.id));
    } else {
      await this.databaseService.db.insert(cartItems).values({
        cartId: cart.id,
        variantId: input.variantId,
        quantity: input.quantity,
        unitPrice: String(variant.price),
        currency: variant.currency,
      });
    }

    await this.setCartCurrency(cart.id, cartCurrency ?? variant.currency);
    return this.serializeCart(cart.id);
  }

  async updateItem(userId: string, itemId: string, input: CartUpdateItemInput) {
    const cart = await this.findActiveCart(userId);
    if (!cart) {
      throw new NotFoundException({ code: 'CART_NOT_FOUND', message: 'Active cart not found' });
    }

    const cartCurrency = await this.getSingleCartCurrency(cart.id, cart.currency);
    if (cartCurrency && cart.currency !== cartCurrency) {
      await this.setCartCurrency(cart.id, cartCurrency);
    }

    const [updated] = await this.databaseService.db
      .update(cartItems)
      .set({ quantity: input.quantity, updatedAt: new Date() })
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)))
      .returning({ id: cartItems.id });

    if (!updated) {
      throw new NotFoundException({ code: 'CART_ITEM_NOT_FOUND', message: 'Cart item not found' });
    }

    return this.serializeCart(cart.id);
  }

  async removeItem(userId: string, itemId: string) {
    const cart = await this.findActiveCart(userId);
    if (!cart) {
      throw new NotFoundException({ code: 'CART_NOT_FOUND', message: 'Active cart not found' });
    }

    const [deleted] = await this.databaseService.db
      .delete(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)))
      .returning({ id: cartItems.id });

    if (!deleted) {
      throw new NotFoundException({ code: 'CART_ITEM_NOT_FOUND', message: 'Cart item not found' });
    }

    const nextCurrency = await this.getSingleCartCurrency(cart.id, cart.currency, { allowMixed: true });
    await this.setCartCurrency(cart.id, nextCurrency);
    return this.serializeCart(cart.id);
  }

  async clear(userId: string) {
    const cart = await this.findActiveCart(userId);
    if (!cart) {
      throw new NotFoundException({ code: 'CART_NOT_FOUND', message: 'Active cart not found' });
    }

    await this.databaseService.db.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    await this.setCartCurrency(cart.id, null);
    return this.serializeCart(cart.id);
  }

  private async ensureActiveCart(userId: string) {
    const existing = await this.findActiveCart(userId);
    if (existing) {
      return existing;
    }

    const [created] = await this.databaseService.db
      .insert(carts)
      .values({
        userId,
        status: 'active',
      })
      .returning();

    if (!created) {
      throw new BadRequestException({ code: 'CART_CREATE_FAILED', message: 'Unable to create cart' });
    }

    return created;
  }

  private findActiveCart(userId: string) {
    return this.databaseService.db.query.carts.findFirst({
      where: and(eq(carts.userId, userId), eq(carts.status, 'active')),
    });
  }

  private async serializeCart(cartId: string) {
    const cart = await this.databaseService.db.query.carts.findFirst({ where: eq(carts.id, cartId) });
    if (!cart) {
      throw new NotFoundException({ code: 'CART_NOT_FOUND', message: 'Cart not found' });
    }

    const items = await this.databaseService.db.select().from(cartItems).where(eq(cartItems.cartId, cartId));

    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotalCents = items.reduce((sum, item) => sum + multiplyMoneyByQuantity(item.unitPrice, item.quantity), 0n);

    return {
      ...cart,
      currency: cart.currency ?? items[0]?.currency ?? null,
      totals: {
        itemCount,
        subtotalAmount: Number(minorUnitsToMoneyString(subtotalCents)),
      },
      items,
    };
  }

  private async getSingleCartCurrency(cartId: string, cartCurrency: string | null, options: { allowMixed?: boolean } = {}) {
    const currencies = await this.databaseService.db
      .select({ currency: cartItems.currency })
      .from(cartItems)
      .where(eq(cartItems.cartId, cartId));

    if (currencies.length === 0) {
      return null;
    }

    const uniqueCurrencies = [...new Set(currencies.map((item) => item.currency))];
    const singleCurrency = uniqueCurrencies.length === 1 ? uniqueCurrencies[0]! : null;

    if (uniqueCurrencies.length > 1 && !options.allowMixed) {
      throw new BadRequestException({
        code: 'CART_MIXED_CURRENCY',
        message: 'Cart contains multiple currencies',
      });
    }

    if (cartCurrency && singleCurrency && singleCurrency !== cartCurrency && !options.allowMixed) {
      throw new BadRequestException({
        code: 'CART_MIXED_CURRENCY',
        message: 'Cart currency does not match cart items',
      });
    }

    return singleCurrency ?? cartCurrency ?? null;
  }

  private assertCartCurrencyCompatible(cartCurrency: string | null, itemCurrency: string) {
    if (cartCurrency && cartCurrency !== itemCurrency) {
      throw new BadRequestException({
        code: 'CART_CURRENCY_MISMATCH',
        message: 'Cart currency does not match item currency',
        details: {
          cartCurrency,
          itemCurrency,
        },
      });
    }
  }

  private async setCartCurrency(cartId: string, currency: string | null) {
    await this.databaseService.db
      .update(carts)
      .set({
        currency,
        updatedAt: new Date(),
      })
      .where(eq(carts.id, cartId));
  }
}
