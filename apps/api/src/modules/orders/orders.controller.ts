import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import { idempotencyKeyValueSchema, orderIdParamSchema, ordersListQuerySchema, placeOrderSchema } from '@repo/validation';
import { z } from 'zod';

import { Roles } from '../common/roles.decorator';
import { withZodPipe } from '../common/zod-validation.pipe';
import { OrdersService } from './orders.service';

type RequestUser = {
  user: {
    id: string;
    roles: string[];
  };
};

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('checkout')
  @HttpCode(201)
  @Roles('customer')
  checkout(
    @Req() req: RequestUser,
    @Headers('idempotency-key') idempotencyKey: string,
    @Body(withZodPipe(placeOrderSchema)) _body: z.infer<typeof placeOrderSchema>,
  ) {
    return this.ordersService.placeOrderFromActiveCart(req.user.id, idempotencyKeyValueSchema.parse(idempotencyKey));
  }

  @Get()
  listOrders(@Req() req: RequestUser, @Query(withZodPipe(ordersListQuerySchema)) query: z.infer<typeof ordersListQuerySchema>) {
    return this.ordersService.listOrders(req.user.id, req.user.roles, query);
  }

  @Get(':id')
  getOrder(@Req() req: RequestUser, @Param(withZodPipe(orderIdParamSchema)) params: z.infer<typeof orderIdParamSchema>) {
    return this.ordersService.getOrderDetail(req.user.id, req.user.roles, params.id);
  }
}
