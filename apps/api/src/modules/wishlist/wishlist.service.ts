import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { products, wishlistItems, wishlists } from '@repo/db';
import type { WishlistAddItemInput } from '@repo/validation';
import { and, desc, eq } from 'drizzle-orm';

import { AnalyticsService } from '../analytics/analytics.service';
import { mapDatabaseConstraintError } from '../common/database-error.util';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class WishlistService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly analyticsService: AnalyticsService,
  ) {}

  async getMyWishlist(userId: string) {
    const wishlist = await this.ensureDefaultWishlist(userId);
    return this.serialize(wishlist.id);
  }

  async addItem(userId: string, input: WishlistAddItemInput) {
    const wishlist = await this.ensureDefaultWishlist(userId);
    const product = await this.databaseService.db.query.products.findFirst({ where: eq(products.id, input.productId) });
    if (!product) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'Product not found' });
    }

    try {
      await this.databaseService.db.insert(wishlistItems).values({ wishlistId: wishlist.id, productId: input.productId });
    } catch (error) {
      const mapped = mapDatabaseConstraintError(error, {
        unique: {
          wishlist_items_wishlist_product_unique_idx: {
            code: 'WISHLIST_ITEM_EXISTS',
            message: 'Product is already in wishlist',
          },
        },
        foreignKey: {
          wishlist_items_product_id_products_id_fk: {
            code: 'PRODUCT_NOT_FOUND',
            message: 'Product not found',
          },
        },
      });
      if (mapped) {
        throw mapped;
      }
      throw error;
    }

    this.analyticsService.track('wishlist.item_added', {
      userId,
      wishlistId: wishlist.id,
      productId: input.productId,
    });

    return this.serialize(wishlist.id);
  }

  async removeItem(userId: string, itemId: string) {
    const wishlist = await this.databaseService.db.query.wishlists.findFirst({
      where: and(eq(wishlists.userId, userId), eq(wishlists.isDefault, true)),
    });
    if (!wishlist) {
      throw new NotFoundException({ code: 'WISHLIST_NOT_FOUND', message: 'Wishlist not found' });
    }

    const [deleted] = await this.databaseService.db
      .delete(wishlistItems)
      .where(and(eq(wishlistItems.id, itemId), eq(wishlistItems.wishlistId, wishlist.id)))
      .returning({ id: wishlistItems.id, productId: wishlistItems.productId });

    if (!deleted) {
      throw new NotFoundException({ code: 'WISHLIST_ITEM_NOT_FOUND', message: 'Wishlist item not found' });
    }

    this.analyticsService.track('wishlist.item_removed', {
      userId,
      wishlistId: wishlist.id,
      productId: deleted.productId,
      wishlistItemId: deleted.id,
    });

    return this.serialize(wishlist.id);
  }

  private async ensureDefaultWishlist(userId: string) {
    const existing = await this.databaseService.db.query.wishlists.findFirst({
      where: and(eq(wishlists.userId, userId), eq(wishlists.isDefault, true)),
    });

    if (existing) {
      return existing;
    }

    try {
      const [created] = await this.databaseService.db
        .insert(wishlists)
        .values({
          userId,
          name: 'My Wishlist',
          isDefault: true,
        })
        .returning();

      if (!created) {
        throw new BadRequestException({ code: 'WISHLIST_CREATE_FAILED', message: 'Unable to create wishlist' });
      }

      return created;
    } catch (error) {
      const mapped = mapDatabaseConstraintError(error, {
        unique: {
          wishlists_user_default_unique_idx: {
            code: 'WISHLIST_ALREADY_EXISTS',
            message: 'Default wishlist already exists for user',
          },
        },
      });
      if (mapped) {
        throw mapped;
      }
      throw error;
    }
  }

  private async serialize(wishlistId: string) {
    const wishlist = await this.databaseService.db.query.wishlists.findFirst({ where: eq(wishlists.id, wishlistId) });
    if (!wishlist) {
      throw new NotFoundException({ code: 'WISHLIST_NOT_FOUND', message: 'Wishlist not found' });
    }

    const items = await this.databaseService.db
      .select({
        id: wishlistItems.id,
        wishlistId: wishlistItems.wishlistId,
        productId: wishlistItems.productId,
        createdAt: wishlistItems.createdAt,
      })
      .from(wishlistItems)
      .where(eq(wishlistItems.wishlistId, wishlistId))
      .orderBy(desc(wishlistItems.createdAt));

    return {
      ...wishlist,
      items,
    };
  }
}
