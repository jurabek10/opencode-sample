import { BadRequestException, Injectable } from '@nestjs/common';
import { inventoryItems, stockMovements, warehouses } from '@repo/db';
import type {
  InventoryAdjustStockInput,
  InventoryItemListQueryInput,
  InventorySetStockInput,
  StockMovementListQueryInput,
  WarehouseCreateInput,
  WarehouseListQueryInput,
} from '@repo/validation';
import { and, desc, eq, lt, or } from 'drizzle-orm';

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
export class InventoryService {
  constructor(private readonly databaseService: DatabaseService) {}

  async createWarehouse(input: WarehouseCreateInput) {
    try {
      const [created] = await this.databaseService.db.insert(warehouses).values(input).returning();
      return created;
    } catch (error) {
      const mapped = mapDatabaseConstraintError(error, {
        unique: {
          warehouses_code_unique: { code: 'WAREHOUSE_CODE_TAKEN', message: 'Warehouse code already exists' },
        },
      });
      if (mapped) {
        throw mapped;
      }
      throw error;
    }
  }

  async listWarehouses(query: WarehouseListQueryInput) {
    let whereClause = query.isActive === undefined ? undefined : eq(warehouses.isActive, query.isActive);

    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      const cursorFilter = or(
        lt(warehouses.createdAt, decoded.createdAt),
        and(eq(warehouses.createdAt, decoded.createdAt), lt(warehouses.id, decoded.id)),
      );
      whereClause = whereClause ? and(whereClause, cursorFilter) : cursorFilter;
    }

    const rows = whereClause
      ? await this.databaseService.db
          .select()
          .from(warehouses)
          .where(whereClause)
          .orderBy(desc(warehouses.createdAt), desc(warehouses.id))
          .limit(query.limit + 1)
      : await this.databaseService.db.select().from(warehouses).orderBy(desc(warehouses.createdAt), desc(warehouses.id)).limit(query.limit + 1);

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

  async setStock(userId: string, input: InventorySetStockInput) {
    try {
      return await this.databaseService.db.transaction(async (tx) => {
        const lockedItem = await this.lockInventoryItem(tx, input.warehouseId, input.variantId);
        const previousAvailable = lockedItem.availableQuantity;
        const [item] = await tx
          .update(inventoryItems)
          .set({
            availableQuantity: input.availableQuantity,
            reservedQuantity: input.reservedQuantity,
            updatedAt: new Date(),
          })
          .where(eq(inventoryItems.id, lockedItem.id))
          .returning();

        if (!item) {
          throw new BadRequestException({ code: 'INVENTORY_WRITE_FAILED', message: 'Unable to persist inventory item' });
        }

        await tx.insert(stockMovements).values({
          inventoryItemId: item.id,
          warehouseId: input.warehouseId,
          variantId: input.variantId,
          movementType: 'set',
          quantityDelta: input.availableQuantity - previousAvailable,
          previousAvailableQuantity: previousAvailable,
          newAvailableQuantity: input.availableQuantity,
          reason: input.reason,
          note: input.note,
          createdByUserId: userId,
        });

        return item;
      });
    } catch (error) {
      this.throwInventoryConstraintError(error);
      throw error;
    }
  }

  async adjustStock(userId: string, input: InventoryAdjustStockInput) {
    try {
      return await this.databaseService.db.transaction(async (tx) => {
        const lockedItem = await this.lockInventoryItem(tx, input.warehouseId, input.variantId);
        const previousAvailable = lockedItem.availableQuantity;
        const nextAvailable = previousAvailable + input.quantityDelta;
        if (nextAvailable < 0) {
          throw new BadRequestException({ code: 'NEGATIVE_STOCK_NOT_ALLOWED', message: 'Stock adjustment would result in negative stock' });
        }

        const [item] = await tx
          .update(inventoryItems)
          .set({
            availableQuantity: nextAvailable,
            updatedAt: new Date(),
          })
          .where(eq(inventoryItems.id, lockedItem.id))
          .returning();

        if (!item) {
          throw new BadRequestException({ code: 'INVENTORY_WRITE_FAILED', message: 'Unable to persist inventory item' });
        }

        await tx.insert(stockMovements).values({
          inventoryItemId: item.id,
          warehouseId: input.warehouseId,
          variantId: input.variantId,
          movementType: 'adjustment',
          quantityDelta: input.quantityDelta,
          previousAvailableQuantity: previousAvailable,
          newAvailableQuantity: nextAvailable,
          reason: input.reason,
          note: input.note,
          createdByUserId: userId,
        });

        return item;
      });
    } catch (error) {
      this.throwInventoryConstraintError(error);
      throw error;
    }
  }

  async listItems(query: InventoryItemListQueryInput) {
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
          .select()
          .from(inventoryItems)
          .where(whereClause)
          .orderBy(desc(inventoryItems.createdAt), desc(inventoryItems.id))
          .limit(query.limit + 1)
      : await this.databaseService.db
          .select()
          .from(inventoryItems)
          .orderBy(desc(inventoryItems.createdAt), desc(inventoryItems.id))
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

  async listMovements(query: StockMovementListQueryInput) {
    let whereClause = undefined;

    if (query.inventoryItemId) {
      whereClause = eq(stockMovements.inventoryItemId, query.inventoryItemId);
    }
    if (query.warehouseId) {
      const warehouseFilter = eq(stockMovements.warehouseId, query.warehouseId);
      whereClause = whereClause ? and(whereClause, warehouseFilter) : warehouseFilter;
    }
    if (query.variantId) {
      const variantFilter = eq(stockMovements.variantId, query.variantId);
      whereClause = whereClause ? and(whereClause, variantFilter) : variantFilter;
    }
    if (query.movementType) {
      const movementTypeFilter = eq(stockMovements.movementType, query.movementType);
      whereClause = whereClause ? and(whereClause, movementTypeFilter) : movementTypeFilter;
    }

    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      const cursorFilter = or(
        lt(stockMovements.createdAt, decoded.createdAt),
        and(eq(stockMovements.createdAt, decoded.createdAt), lt(stockMovements.id, decoded.id)),
      );
      whereClause = whereClause ? and(whereClause, cursorFilter) : cursorFilter;
    }

    const rows = whereClause
      ? await this.databaseService.db
          .select()
          .from(stockMovements)
          .where(whereClause)
          .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
          .limit(query.limit + 1)
      : await this.databaseService.db
          .select()
          .from(stockMovements)
          .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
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

  private throwInventoryConstraintError(error: unknown) {
    const mapped = mapDatabaseConstraintError(error, {
      unique: {
        inventory_items_warehouse_variant_unique_idx: {
          code: 'INVENTORY_ITEM_ALREADY_EXISTS',
          message: 'Inventory item already exists for this variant and warehouse',
        },
      },
      foreignKey: {
        inventory_items_warehouse_id_warehouses_id_fk: { code: 'WAREHOUSE_NOT_FOUND', message: 'Warehouse does not exist' },
        inventory_items_variant_id_product_variants_id_fk: { code: 'VARIANT_NOT_FOUND', message: 'Variant does not exist' },
        stock_movements_warehouse_id_warehouses_id_fk: { code: 'WAREHOUSE_NOT_FOUND', message: 'Warehouse does not exist' },
        stock_movements_variant_id_product_variants_id_fk: { code: 'VARIANT_NOT_FOUND', message: 'Variant does not exist' },
        stock_movements_created_by_user_id_users_id_fk: { code: 'USER_NOT_FOUND', message: 'User does not exist' },
      },
    });
    if (mapped) {
      throw mapped;
    }
  }

  private async lockInventoryItem(tx: any, warehouseId: string, variantId: string) {
    await tx
      .insert(inventoryItems)
      .values({
        warehouseId,
        variantId,
        availableQuantity: 0,
        reservedQuantity: 0,
      })
      .onConflictDoNothing();

    const [item] = await tx
      .select()
      .from(inventoryItems)
      .where(and(eq(inventoryItems.warehouseId, warehouseId), eq(inventoryItems.variantId, variantId)))
      .for('update')
      .limit(1);

    if (!item) {
      throw new BadRequestException({ code: 'INVENTORY_WRITE_FAILED', message: 'Unable to lock inventory item' });
    }

    return item;
  }
}
