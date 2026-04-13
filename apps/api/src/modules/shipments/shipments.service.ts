import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { orderItems, orders, shipmentItems, shipments, trackingEvents } from '@repo/db';
import type {
  ShipmentCreateInput,
  ShipmentListQueryInput,
  TrackingEventCreateInput,
  TrackingEventUpdateInput,
} from '@repo/validation';
import { and, desc, eq, inArray, lt, or, sql } from 'drizzle-orm';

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
export class ShipmentsService {
  constructor(private readonly databaseService: DatabaseService) {}

  async createShipment(userId: string, input: ShipmentCreateInput) {
    try {
      return await this.databaseService.db.transaction(async (tx) => {
        const order = await tx.query.orders.findFirst({ where: eq(orders.id, input.orderId) });
        if (!order) {
          throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: 'Order not found' });
        }

        const aggregatedItems = new Map<string, { orderItemId: string; quantity: number }>();
        for (const item of input.items) {
          const current = aggregatedItems.get(item.orderItemId);
          if (current) {
            current.quantity += item.quantity;
          } else {
            aggregatedItems.set(item.orderItemId, { orderItemId: item.orderItemId, quantity: item.quantity });
          }
        }

        const requestedItems = Array.from(aggregatedItems.values());
        const requestedItemIds = requestedItems.map((item) => item.orderItemId);

        const dbOrderItems = await tx
          .select()
          .from(orderItems)
          .where(inArray(orderItems.id, requestedItemIds))
          .for('update');
        const orderItemsById = new Map(dbOrderItems.map((item) => [item.id, item]));

        const alreadyShippedRows = await tx
          .select({
            orderItemId: shipmentItems.orderItemId,
            shippedQuantity: sql<number>`coalesce(sum(${shipmentItems.quantity}), 0)`.mapWith(Number),
          })
          .from(shipmentItems)
          .where(inArray(shipmentItems.orderItemId, requestedItemIds))
          .groupBy(shipmentItems.orderItemId);
        const alreadyShippedByOrderItemId = new Map<string, number>();
        for (const row of alreadyShippedRows) {
          if (row.orderItemId) {
            alreadyShippedByOrderItemId.set(row.orderItemId, row.shippedQuantity);
          }
        }

        for (const item of requestedItems) {
          const row = orderItemsById.get(item.orderItemId);
          if (!row || row.orderId !== input.orderId) {
            throw new BadRequestException({ code: 'ORDER_ITEM_MISMATCH', message: 'Order item does not belong to the order' });
          }
          const shippedSoFar = alreadyShippedByOrderItemId.get(item.orderItemId) ?? 0;
          if (shippedSoFar + item.quantity > row.quantity) {
            throw new BadRequestException({
              code: 'SHIPMENT_QUANTITY_EXCEEDS_ORDER',
              message: 'Shipment quantity exceeds ordered quantity for this order item',
            });
          }
        }

        const [createdShipment] = await tx
          .insert(shipments)
          .values({
            orderId: input.orderId,
            status: 'pending',
            carrier: input.carrier,
            trackingNumber: input.trackingNumber,
          })
          .returning();

        if (!createdShipment) {
          throw new BadRequestException({ code: 'SHIPMENT_CREATE_FAILED', message: 'Unable to create shipment' });
        }

        await tx.insert(shipmentItems).values(
          requestedItems.map((item) => {
            const row = orderItemsById.get(item.orderItemId);
            return {
              shipmentId: createdShipment.id,
              orderItemId: item.orderItemId,
              variantId: row?.variantId ?? null,
              quantity: item.quantity,
            };
          }),
        );

        await tx.insert(trackingEvents).values({
          shipmentId: createdShipment.id,
          status: 'pending',
          note: 'Shipment created',
          createdByUserId: userId,
        });

        return this.getShipment(createdShipment.id);
      });
    } catch (error) {
      this.throwShipmentConstraintError(error);
      throw error;
    }
  }

  async addTrackingEvent(userId: string, shipmentId: string, input: TrackingEventCreateInput) {
    const shipment = await this.databaseService.db.query.shipments.findFirst({ where: eq(shipments.id, shipmentId) });
    if (!shipment) {
      throw new NotFoundException({ code: 'SHIPMENT_NOT_FOUND', message: 'Shipment not found' });
    }

    const [event] = await this.databaseService.db
      .insert(trackingEvents)
      .values({
        shipmentId,
        status: input.status,
        location: input.location,
        note: input.note,
        eventTime: input.eventTime ?? new Date(),
        createdByUserId: userId,
      })
      .returning();

    await this.touchShipmentStatus(shipmentId, input.status);

    return event;
  }

  async updateTrackingEvent(userId: string, shipmentId: string, eventId: string, input: TrackingEventUpdateInput) {
    const existing = await this.databaseService.db.query.trackingEvents.findFirst({ where: eq(trackingEvents.id, eventId) });
    if (!existing || existing.shipmentId !== shipmentId) {
      throw new NotFoundException({ code: 'TRACKING_EVENT_NOT_FOUND', message: 'Tracking event not found' });
    }

    const [updated] = await this.databaseService.db
      .update(trackingEvents)
      .set({
        status: input.status,
        location: input.location,
        note: input.note,
        eventTime: input.eventTime,
        createdByUserId: userId,
      })
      .where(eq(trackingEvents.id, eventId))
      .returning();

    if (!updated) {
      throw new NotFoundException({ code: 'TRACKING_EVENT_NOT_FOUND', message: 'Tracking event not found' });
    }

    if (updated.status) {
      await this.touchShipmentStatus(shipmentId, updated.status);
    }

    return updated;
  }

  async listShipments(query: ShipmentListQueryInput) {
    let whereClause = undefined;

    if (query.orderId) {
      whereClause = eq(shipments.orderId, query.orderId);
    }
    if (query.status) {
      const statusFilter = eq(shipments.status, query.status);
      whereClause = whereClause ? and(whereClause, statusFilter) : statusFilter;
    }
    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      const cursorFilter = or(
        lt(shipments.createdAt, decoded.createdAt),
        and(eq(shipments.createdAt, decoded.createdAt), lt(shipments.id, decoded.id)),
      );
      whereClause = whereClause ? and(whereClause, cursorFilter) : cursorFilter;
    }

    const rows = whereClause
      ? await this.databaseService.db
          .select()
          .from(shipments)
          .where(whereClause)
          .orderBy(desc(shipments.createdAt), desc(shipments.id))
          .limit(query.limit + 1)
      : await this.databaseService.db.select().from(shipments).orderBy(desc(shipments.createdAt), desc(shipments.id)).limit(query.limit + 1);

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

  async getShipment(id: string) {
    const shipment = await this.databaseService.db.query.shipments.findFirst({ where: eq(shipments.id, id) });
    if (!shipment) {
      throw new NotFoundException({ code: 'SHIPMENT_NOT_FOUND', message: 'Shipment not found' });
    }

    const [items, events] = await Promise.all([
      this.databaseService.db.select().from(shipmentItems).where(eq(shipmentItems.shipmentId, id)),
      this.databaseService.db
        .select()
        .from(trackingEvents)
        .where(eq(trackingEvents.shipmentId, id))
        .orderBy(desc(trackingEvents.eventTime), desc(trackingEvents.id)),
    ]);

    return {
      ...shipment,
      items,
      trackingEvents: events,
    };
  }

  private async touchShipmentStatus(shipmentId: string, status: string) {
    await this.databaseService.db
      .update(shipments)
      .set({
        status,
        shippedAt: status === 'in_transit' ? new Date() : undefined,
        deliveredAt: status === 'delivered' ? new Date() : undefined,
        updatedAt: new Date(),
      })
      .where(eq(shipments.id, shipmentId));
  }

  private throwShipmentConstraintError(error: unknown) {
    const mapped = mapDatabaseConstraintError(error, {
      unique: {
        shipments_tracking_number_unique_idx: { code: 'TRACKING_NUMBER_TAKEN', message: 'Tracking number already exists' },
      },
      foreignKey: {
        shipments_order_id_orders_id_fk: { code: 'ORDER_NOT_FOUND', message: 'Order does not exist' },
        shipment_items_shipment_id_shipments_id_fk: { code: 'SHIPMENT_NOT_FOUND', message: 'Shipment does not exist' },
        shipment_items_order_item_id_order_items_id_fk: { code: 'ORDER_ITEM_NOT_FOUND', message: 'Order item does not exist' },
        tracking_events_shipment_id_shipments_id_fk: { code: 'SHIPMENT_NOT_FOUND', message: 'Shipment does not exist' },
      },
    });
    if (mapped) {
      throw mapped;
    }
  }
}
