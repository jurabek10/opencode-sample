import { BadRequestException, Injectable } from '@nestjs/common';
import { inventoryItems, orders, productVariants, products, roles, shipments, userRoles, users, warehouses } from '@repo/db';
import type {
  AdminOrdersListQueryInput,
  AdminProductsListQueryInput,
  AdminSummaryQueryInput,
  AdminUsersListQueryInput,
  InventoryItemListQueryInput,
} from '@repo/validation';
import { and, desc, eq, ilike, inArray, lt, or, sql } from 'drizzle-orm';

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
export class AdminOperationsService {
  constructor(private readonly databaseService: DatabaseService) {}

  async getSummary(query: AdminSummaryQueryInput) {
    const [usersCount] = await this.databaseService.db.select({ value: sql<number>`count(*)::int` }).from(users);
    const [productsCount] = await this.databaseService.db.select({ value: sql<number>`count(*)::int` }).from(products);
    const [ordersCount] = await this.databaseService.db.select({ value: sql<number>`count(*)::int` }).from(orders);
    const [shipmentsCount] = await this.databaseService.db.select({ value: sql<number>`count(*)::int` }).from(shipments);
    const [inventoryItemsCount] = await this.databaseService.db.select({ value: sql<number>`count(*)::int` }).from(inventoryItems);
    const [lowStockCount] = await this.databaseService.db
      .select({ value: sql<number>`count(*)::int` })
      .from(inventoryItems)
      .where(sql`${inventoryItems.availableQuantity} <= ${query.lowStockThreshold}`);

    return {
      usersCount: usersCount?.value ?? 0,
      productsCount: productsCount?.value ?? 0,
      ordersCount: ordersCount?.value ?? 0,
      shipmentsCount: shipmentsCount?.value ?? 0,
      inventoryItemsCount: inventoryItemsCount?.value ?? 0,
      lowStockCount: lowStockCount?.value ?? 0,
    };
  }

  async listCatalogProducts(query: AdminProductsListQueryInput) {
    let whereClause = undefined;

    if (query.q) {
      whereClause = or(ilike(products.name, `%${query.q}%`), ilike(products.slug, `%${query.q}%`));
    }

    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      const cursorFilter = or(
        lt(products.createdAt, decoded.createdAt),
        and(eq(products.createdAt, decoded.createdAt), lt(products.id, decoded.id)),
      );
      whereClause = whereClause ? and(whereClause, cursorFilter) : cursorFilter;
    }

    return this.fetchCursorPage({
      queryLimit: query.limit,
      rows: whereClause
        ? await this.databaseService.db.select().from(products).where(whereClause).orderBy(desc(products.createdAt), desc(products.id)).limit(query.limit + 1)
        : await this.databaseService.db.select().from(products).orderBy(desc(products.createdAt), desc(products.id)).limit(query.limit + 1),
    });
  }

  async listOrders(query: AdminOrdersListQueryInput) {
    let whereClause = undefined;

    if (query.status) {
      whereClause = eq(orders.status, query.status);
    }
    if (query.paymentStatus) {
      const paymentFilter = eq(orders.paymentStatus, query.paymentStatus);
      whereClause = whereClause ? and(whereClause, paymentFilter) : paymentFilter;
    }
    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      const cursorFilter = or(
        lt(orders.createdAt, decoded.createdAt),
        and(eq(orders.createdAt, decoded.createdAt), lt(orders.id, decoded.id)),
      );
      whereClause = whereClause ? and(whereClause, cursorFilter) : cursorFilter;
    }

    return this.fetchCursorPage({
      queryLimit: query.limit,
      rows: whereClause
        ? await this.databaseService.db.select().from(orders).where(whereClause).orderBy(desc(orders.createdAt), desc(orders.id)).limit(query.limit + 1)
        : await this.databaseService.db.select().from(orders).orderBy(desc(orders.createdAt), desc(orders.id)).limit(query.limit + 1),
    });
  }

  async listInventoryItems(query: InventoryItemListQueryInput) {
    let whereClause = undefined;

    if (query.warehouseId) {
      whereClause = eq(inventoryItems.warehouseId, query.warehouseId);
    }
    if (query.variantId) {
      const variantFilter = eq(inventoryItems.variantId, query.variantId);
      whereClause = whereClause ? and(whereClause, variantFilter) : variantFilter;
    }
    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      const cursorFilter = or(
        lt(inventoryItems.createdAt, decoded.createdAt),
        and(eq(inventoryItems.createdAt, decoded.createdAt), lt(inventoryItems.id, decoded.id)),
      );
      whereClause = whereClause ? and(whereClause, cursorFilter) : cursorFilter;
    }

    const rows = whereClause
      ? await this.databaseService.db
          .select({
            id: inventoryItems.id,
            warehouseId: inventoryItems.warehouseId,
            warehouseCode: warehouses.code,
            variantId: inventoryItems.variantId,
            variantSku: productVariants.sku,
            availableQuantity: inventoryItems.availableQuantity,
            reservedQuantity: inventoryItems.reservedQuantity,
            createdAt: inventoryItems.createdAt,
            updatedAt: inventoryItems.updatedAt,
          })
          .from(inventoryItems)
          .innerJoin(warehouses, eq(inventoryItems.warehouseId, warehouses.id))
          .innerJoin(productVariants, eq(inventoryItems.variantId, productVariants.id))
          .where(whereClause)
          .orderBy(desc(inventoryItems.createdAt), desc(inventoryItems.id))
          .limit(query.limit + 1)
      : await this.databaseService.db
          .select({
            id: inventoryItems.id,
            warehouseId: inventoryItems.warehouseId,
            warehouseCode: warehouses.code,
            variantId: inventoryItems.variantId,
            variantSku: productVariants.sku,
            availableQuantity: inventoryItems.availableQuantity,
            reservedQuantity: inventoryItems.reservedQuantity,
            createdAt: inventoryItems.createdAt,
            updatedAt: inventoryItems.updatedAt,
          })
          .from(inventoryItems)
          .innerJoin(warehouses, eq(inventoryItems.warehouseId, warehouses.id))
          .innerJoin(productVariants, eq(inventoryItems.variantId, productVariants.id))
          .orderBy(desc(inventoryItems.createdAt), desc(inventoryItems.id))
          .limit(query.limit + 1);

    return this.fetchCursorPage({ queryLimit: query.limit, rows });
  }

  async listUsers(query: AdminUsersListQueryInput) {
    let whereClause = query.isActive === undefined ? undefined : eq(users.isActive, query.isActive);

    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      const cursorFilter = or(lt(users.createdAt, decoded.createdAt), and(eq(users.createdAt, decoded.createdAt), lt(users.id, decoded.id)));
      whereClause = whereClause ? and(whereClause, cursorFilter) : cursorFilter;
    }

    const rows = whereClause
      ? await this.databaseService.db.select().from(users).where(whereClause).orderBy(desc(users.createdAt), desc(users.id)).limit(query.limit + 1)
      : await this.databaseService.db.select().from(users).orderBy(desc(users.createdAt), desc(users.id)).limit(query.limit + 1);

    const sliced = rows.slice(0, query.limit);
    const userIds = sliced.map((row) => row.id);
    const roleRows = userIds.length
      ? await this.databaseService.db
          .select({ userId: userRoles.userId, role: roles.name })
          .from(userRoles)
          .innerJoin(roles, eq(userRoles.roleId, roles.id))
          .where(inArray(userRoles.userId, userIds))
      : [];

    const rolesByUser = new Map<string, string[]>();
    for (const row of roleRows) {
      const current = rolesByUser.get(row.userId) ?? [];
      current.push(row.role);
      rolesByUser.set(row.userId, current);
    }

    const roleFilter = query.role;
    const data = roleFilter ? sliced.filter((row) => (rolesByUser.get(row.id) ?? []).includes(roleFilter)) : sliced;
    const hasNext = rows.length > query.limit;
    const last = data[data.length - 1];

    return {
      data: data.map((row) => ({
        ...row,
        roles: rolesByUser.get(row.id) ?? [],
      })),
      pageInfo: {
        hasNext,
        nextCursor: hasNext && last ? encodeCursor(last.createdAt, last.id) : null,
      },
    };
  }

  private fetchCursorPage<T extends { id: string; createdAt: Date }>({ queryLimit, rows }: { queryLimit: number; rows: T[] }) {
    const hasNext = rows.length > queryLimit;
    const data = hasNext ? rows.slice(0, queryLimit) : rows;
    const last = data[data.length - 1];

    return {
      data,
      pageInfo: {
        hasNext,
        nextCursor: hasNext && last ? encodeCursor(last.createdAt, last.id) : null,
      },
    };
  }
}
