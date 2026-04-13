import { Body, Controller, Delete, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { cartAddItemSchema, cartItemIdParamSchema, cartUpdateItemSchema } from '@repo/validation';
import { z } from 'zod';

import { Roles } from '../common/roles.decorator';
import { withZodPipe } from '../common/zod-validation.pipe';
import { CartService } from './cart.service';

type RequestUser = {
  user: {
    id: string;
  };
};

@Controller('cart')
@Roles('customer')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  getActiveCart(@Req() req: RequestUser) {
    return this.cartService.getActiveCart(req.user.id);
  }

  @Post('items')
  addItem(@Req() req: RequestUser, @Body(withZodPipe(cartAddItemSchema)) body: z.infer<typeof cartAddItemSchema>) {
    return this.cartService.addItem(req.user.id, body);
  }

  @Patch('items/:itemId')
  updateItem(
    @Req() req: RequestUser,
    @Param(withZodPipe(cartItemIdParamSchema)) params: z.infer<typeof cartItemIdParamSchema>,
    @Body(withZodPipe(cartUpdateItemSchema)) body: z.infer<typeof cartUpdateItemSchema>,
  ) {
    return this.cartService.updateItem(req.user.id, params.itemId, body);
  }

  @Delete('items/:itemId')
  removeItem(@Req() req: RequestUser, @Param(withZodPipe(cartItemIdParamSchema)) params: z.infer<typeof cartItemIdParamSchema>) {
    return this.cartService.removeItem(req.user.id, params.itemId);
  }

  @Delete('items')
  clear(@Req() req: RequestUser) {
    return this.cartService.clear(req.user.id);
  }
}
