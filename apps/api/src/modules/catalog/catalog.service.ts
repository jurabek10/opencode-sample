import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  categories,
  productCategories,
  productVariants,
  products,
} from '@repo/db';
import {
  type CategoryCreateInput,
  type CategoryUpdateInput,
  type ProductCreateInput,
  type ProductListQueryInput,
  type ProductUpdateInput,
  type ProductVariantCreateInput,
  type ProductVariantUpdateInput,
} from '@repo/validation';
import { and, desc, eq, ilike, lt, or } from 'drizzle-orm';

import { mapDatabaseConstraintError } from '../common/database-error.util';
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

@Injectable()
export class CatalogService {
  constructor(private readonly databaseService: DatabaseService) {}

  listCategories() {
    return this.databaseService.db.select().from(categories);
  }

  async createCategory(input: CategoryCreateInput) {
    try {
      return await this.databaseService.db.insert(categories).values(input).returning();
    } catch (error) {
      this.throwCatalogConstraintError(error);
      throw error;
    }
  }

  async updateCategory(id: string, input: CategoryUpdateInput) {
    try {
      const [updated] = await this.databaseService.db
        .update(categories)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(categories.id, id))
        .returning();
      if (!updated) {
        throw new NotFoundException({ code: 'CATEGORY_NOT_FOUND', message: 'Category not found' });
      }
      return updated;
    } catch (error) {
      this.throwCatalogConstraintError(error);
      throw error;
    }
  }

  async deleteCategory(id: string) {
    const [deleted] = await this.databaseService.db.delete(categories).where(eq(categories.id, id)).returning({ id: categories.id });
    if (!deleted) {
      throw new NotFoundException({ code: 'CATEGORY_NOT_FOUND', message: 'Category not found' });
    }
    return { success: true };
  }

  async listProducts(query: ProductListQueryInput) {
    let whereClause = undefined;

    if (query.q) {
      whereClause = or(ilike(products.name, `%${query.q}%`), ilike(products.slug, `%${query.q}%`), ilike(products.description, `%${query.q}%`));
    }

    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      const cursorFilter = or(
        lt(products.createdAt, decoded.createdAt),
        and(eq(products.createdAt, decoded.createdAt), lt(products.id, decoded.id)),
      );
      whereClause = whereClause ? and(whereClause, cursorFilter) : cursorFilter;
    }

    const rows = whereClause
      ? await this.databaseService.db
          .select()
          .from(products)
          .where(whereClause)
          .orderBy(desc(products.createdAt), desc(products.id))
          .limit(query.limit + 1)
      : await this.databaseService.db
          .select()
          .from(products)
          .orderBy(desc(products.createdAt), desc(products.id))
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

  async getProductById(id: string) {
    const product = await this.databaseService.db.query.products.findFirst({ where: eq(products.id, id) });
    if (!product) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'Product not found' });
    }

    const variants = await this.databaseService.db.select().from(productVariants).where(eq(productVariants.productId, id));
    const categoryLinks = await this.databaseService.db
      .select({ categoryId: productCategories.categoryId })
      .from(productCategories)
      .where(eq(productCategories.productId, id));

    return {
      ...product,
      variants,
      categoryIds: categoryLinks.map((link) => link.categoryId),
    };
  }

  async createProduct(payload: ProductCreateInput) {
    try {
      const [created] = await this.databaseService.db
        .insert(products)
        .values({
          name: payload.name,
          slug: payload.slug,
          description: payload.description,
          brandId: payload.brandId,
          status: payload.status,
        })
        .returning();

      if (!created) {
        throw new BadRequestException({ code: 'PRODUCT_CREATE_FAILED', message: 'Unable to create product' });
      }

      if (payload.categoryIds.length > 0) {
        await this.databaseService.db.insert(productCategories).values(
          payload.categoryIds.map((categoryId) => ({
            productId: created.id,
            categoryId,
          })),
        );
      }

      return this.getProductById(created.id);
    } catch (error) {
      this.throwCatalogConstraintError(error);
      throw error;
    }
  }

  async updateProduct(id: string, payload: ProductUpdateInput) {
    try {
      const [updated] = await this.databaseService.db
        .update(products)
        .set({
          name: payload.name,
          slug: payload.slug,
          description: payload.description,
          brandId: payload.brandId,
          status: payload.status,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id))
        .returning({ id: products.id });

      if (!updated) {
        throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'Product not found' });
      }

      if (payload.categoryIds) {
        await this.databaseService.db.delete(productCategories).where(eq(productCategories.productId, id));
        if (payload.categoryIds.length > 0) {
          await this.databaseService.db.insert(productCategories).values(
            payload.categoryIds.map((categoryId) => ({
              productId: id,
              categoryId,
            })),
          );
        }
      }

      return this.getProductById(id);
    } catch (error) {
      this.throwCatalogConstraintError(error);
      throw error;
    }
  }

  async deleteProduct(id: string) {
    const [deleted] = await this.databaseService.db.delete(products).where(eq(products.id, id)).returning({ id: products.id });
    if (!deleted) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'Product not found' });
    }
    return { success: true };
  }

  listVariants(productId: string) {
    return this.databaseService.db.select().from(productVariants).where(eq(productVariants.productId, productId));
  }

  async createVariant(productId: string, payload: ProductVariantCreateInput) {
    try {
      const [created] = await this.databaseService.db
        .insert(productVariants)
        .values({
          productId,
          sku: payload.sku,
          title: payload.title,
          price: payload.price.toFixed(2),
          compareAtPrice: payload.compareAtPrice ? payload.compareAtPrice.toFixed(2) : null,
          currency: payload.currency,
          isActive: payload.isActive,
        })
        .returning();
      return created;
    } catch (error) {
      this.throwCatalogConstraintError(error);
      throw error;
    }
  }

  async updateVariant(id: string, payload: ProductVariantUpdateInput) {
    try {
      const [updated] = await this.databaseService.db
        .update(productVariants)
        .set({
          sku: payload.sku,
          title: payload.title,
          price: payload.price ? payload.price.toFixed(2) : undefined,
          compareAtPrice: payload.compareAtPrice !== undefined ? (payload.compareAtPrice ? payload.compareAtPrice.toFixed(2) : null) : undefined,
          currency: payload.currency,
          isActive: payload.isActive,
          updatedAt: new Date(),
        })
        .where(eq(productVariants.id, id))
        .returning();
      if (!updated) {
        throw new NotFoundException({ code: 'VARIANT_NOT_FOUND', message: 'Variant not found' });
      }
      return updated;
    } catch (error) {
      this.throwCatalogConstraintError(error);
      throw error;
    }
  }

  async deleteVariant(id: string) {
    const [deleted] = await this.databaseService.db
      .delete(productVariants)
      .where(eq(productVariants.id, id))
      .returning({ id: productVariants.id });
    if (!deleted) {
      throw new NotFoundException({ code: 'VARIANT_NOT_FOUND', message: 'Variant not found' });
    }
    return { success: true };
  }

  private throwCatalogConstraintError(error: unknown) {
    const mapped = mapDatabaseConstraintError(error, {
      unique: {
        categories_slug_unique: { code: 'CATEGORY_SLUG_TAKEN', message: 'Category slug already exists' },
        products_slug_unique: { code: 'PRODUCT_SLUG_TAKEN', message: 'Product slug already exists' },
        product_variants_sku_unique: { code: 'VARIANT_SKU_TAKEN', message: 'Variant SKU already exists' },
      },
      foreignKey: {
        categories_parent_id_categories_id_fk: { code: 'PARENT_CATEGORY_NOT_FOUND', message: 'Parent category does not exist' },
        products_brand_id_brands_id_fk: { code: 'BRAND_NOT_FOUND', message: 'Brand does not exist' },
        product_categories_product_id_products_id_fk: { code: 'PRODUCT_NOT_FOUND', message: 'Product does not exist' },
        product_categories_category_id_categories_id_fk: { code: 'CATEGORY_NOT_FOUND', message: 'Category does not exist' },
        product_variants_product_id_products_id_fk: { code: 'PRODUCT_NOT_FOUND', message: 'Product does not exist' },
      },
    });

    if (mapped) {
      throw mapped;
    }
  }
}
