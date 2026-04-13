import { Controller, Get, Query } from '@nestjs/common';
import {
  adminOrdersListQuerySchema,
  adminProductsListQuerySchema,
  adminSummaryQuerySchema,
  adminUsersListQuerySchema,
  inventoryItemListQuerySchema,
} from '@repo/validation';
import { z } from 'zod';

import { Roles } from '../common/roles.decorator';
import { withZodPipe } from '../common/zod-validation.pipe';
import { AdminOperationsService } from './admin-operations.service';

@Controller('admin/operations')
@Roles('admin', 'manager')
export class AdminOperationsController {
  constructor(private readonly adminOperationsService: AdminOperationsService) {}

  @Get('summary')
  getSummary(@Query(withZodPipe(adminSummaryQuerySchema)) query: z.infer<typeof adminSummaryQuerySchema>) {
    return this.adminOperationsService.getSummary(query);
  }

  @Get('catalog/products')
  listCatalogProducts(@Query(withZodPipe(adminProductsListQuerySchema)) query: z.infer<typeof adminProductsListQuerySchema>) {
    return this.adminOperationsService.listCatalogProducts(query);
  }

  @Get('orders')
  listOrders(@Query(withZodPipe(adminOrdersListQuerySchema)) query: z.infer<typeof adminOrdersListQuerySchema>) {
    return this.adminOperationsService.listOrders(query);
  }

  @Get('inventory/items')
  listInventoryItems(@Query(withZodPipe(inventoryItemListQuerySchema)) query: z.infer<typeof inventoryItemListQuerySchema>) {
    return this.adminOperationsService.listInventoryItems(query);
  }

  @Get('users')
  listUsers(@Query(withZodPipe(adminUsersListQuerySchema)) query: z.infer<typeof adminUsersListQuerySchema>) {
    return this.adminOperationsService.listUsers(query);
  }
}
