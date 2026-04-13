import { Body, Controller, Delete, Get, Param, Post, Req } from '@nestjs/common';
import { wishlistAddItemSchema, wishlistItemIdParamSchema } from '@repo/validation';
import { z } from 'zod';

import { Roles } from '../common/roles.decorator';
import { withZodPipe } from '../common/zod-validation.pipe';
import { WishlistService } from './wishlist.service';

type RequestUser = {
  user: {
    id: string;
  };
};

@Controller('wishlist')
@Roles('customer')
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @Get()
  getMyWishlist(@Req() req: RequestUser) {
    return this.wishlistService.getMyWishlist(req.user.id);
  }

  @Post('items')
  addItem(@Req() req: RequestUser, @Body(withZodPipe(wishlistAddItemSchema)) body: z.infer<typeof wishlistAddItemSchema>) {
    return this.wishlistService.addItem(req.user.id, body);
  }

  @Delete('items/:itemId')
  removeItem(@Req() req: RequestUser, @Param(withZodPipe(wishlistItemIdParamSchema)) params: z.infer<typeof wishlistItemIdParamSchema>) {
    return this.wishlistService.removeItem(req.user.id, params.itemId);
  }
}
