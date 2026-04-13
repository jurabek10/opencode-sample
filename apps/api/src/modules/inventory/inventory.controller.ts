import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import {
  inventoryAdjustStockSchema,
  inventoryItemListQuerySchema,
  inventorySetStockSchema,
  stockMovementListQuerySchema,
  warehouseCreateSchema,
  warehouseListQuerySchema,
} from '@repo/validation';
import { z } from 'zod';

import { Roles } from '../common/roles.decorator';
import { withZodPipe } from '../common/zod-validation.pipe';
import { InventoryService } from './inventory.service';

@Controller('inventory')
@Roles('admin', 'manager')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post('warehouses')
  createWarehouse(@Body(withZodPipe(warehouseCreateSchema)) body: z.infer<typeof warehouseCreateSchema>) {
    return this.inventoryService.createWarehouse(body);
  }

  @Get('warehouses')
  listWarehouses(@Query(withZodPipe(warehouseListQuerySchema)) query: z.infer<typeof warehouseListQuerySchema>) {
    return this.inventoryService.listWarehouses(query);
  }

  @Post('items/set')
  setStock(
    @Req() req: { user: { id: string } },
    @Body(withZodPipe(inventorySetStockSchema)) body: z.infer<typeof inventorySetStockSchema>,
  ) {
    return this.inventoryService.setStock(req.user.id, body);
  }

  @Post('items/adjust')
  adjustStock(
    @Req() req: { user: { id: string } },
    @Body(withZodPipe(inventoryAdjustStockSchema)) body: z.infer<typeof inventoryAdjustStockSchema>,
  ) {
    return this.inventoryService.adjustStock(req.user.id, body);
  }

  @Get('items')
  listItems(@Query(withZodPipe(inventoryItemListQuerySchema)) query: z.infer<typeof inventoryItemListQuerySchema>) {
    return this.inventoryService.listItems(query);
  }

  @Get('movements')
  listMovements(@Query(withZodPipe(stockMovementListQuerySchema)) query: z.infer<typeof stockMovementListQuerySchema>) {
    return this.inventoryService.listMovements(query);
  }
}
