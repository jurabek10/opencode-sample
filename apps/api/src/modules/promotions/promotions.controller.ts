import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import {
  checkoutDiscountApplySchema,
  checkoutDiscountValidateSchema,
  couponCreateSchema,
  couponIdParamSchema,
  couponUpdateSchema,
  growthAdminListQuerySchema,
  promotionCreateSchema,
  promotionIdParamSchema,
  promotionUpdateSchema,
} from '@repo/validation';
import { z } from 'zod';

import { Roles } from '../common/roles.decorator';
import { withZodPipe } from '../common/zod-validation.pipe';
import { PromotionsService } from './promotions.service';

type RequestUser = {
  user: {
    id: string;
    roles: string[];
  };
};

@Controller('promotions')
export class PromotionsController {
  constructor(private readonly promotionsService: PromotionsService) {}

  @Post('coupons')
  @Roles('admin', 'manager')
  createCoupon(@Req() req: RequestUser, @Body(withZodPipe(couponCreateSchema)) body: z.infer<typeof couponCreateSchema>) {
    return this.promotionsService.createCoupon(req.user.id, body);
  }

  @Get('coupons')
  @Roles('admin', 'manager')
  listCoupons(@Query(withZodPipe(growthAdminListQuerySchema)) query: z.infer<typeof growthAdminListQuerySchema>) {
    return this.promotionsService.listCoupons(query);
  }

  @Patch('coupons/:id')
  @Roles('admin', 'manager')
  updateCoupon(
    @Param(withZodPipe(couponIdParamSchema)) params: z.infer<typeof couponIdParamSchema>,
    @Body(withZodPipe(couponUpdateSchema)) body: z.infer<typeof couponUpdateSchema>,
  ) {
    return this.promotionsService.updateCoupon(params.id, body);
  }

  @Post()
  @Roles('admin', 'manager')
  createPromotion(@Req() req: RequestUser, @Body(withZodPipe(promotionCreateSchema)) body: z.infer<typeof promotionCreateSchema>) {
    return this.promotionsService.createPromotion(req.user.id, body);
  }

  @Get()
  @Roles('admin', 'manager')
  listPromotions(@Query(withZodPipe(growthAdminListQuerySchema)) query: z.infer<typeof growthAdminListQuerySchema>) {
    return this.promotionsService.listPromotions(query);
  }

  @Patch(':id')
  @Roles('admin', 'manager')
  updatePromotion(
    @Param(withZodPipe(promotionIdParamSchema)) params: z.infer<typeof promotionIdParamSchema>,
    @Body(withZodPipe(promotionUpdateSchema)) body: z.infer<typeof promotionUpdateSchema>,
  ) {
    return this.promotionsService.updatePromotion(params.id, body);
  }

  @Post('checkout/discounts/validate')
  @Roles('customer', 'admin', 'manager')
  validateForCheckout(@Req() req: RequestUser, @Body(withZodPipe(checkoutDiscountValidateSchema)) body: z.infer<typeof checkoutDiscountValidateSchema>) {
    return this.promotionsService.validateForCheckout(req.user.id, req.user.roles, body);
  }

  @Post('checkout/discounts/apply')
  @Roles('customer', 'admin', 'manager')
  applyForCheckout(@Req() req: RequestUser, @Body(withZodPipe(checkoutDiscountApplySchema)) body: z.infer<typeof checkoutDiscountApplySchema>) {
    return this.promotionsService.applyForCheckout(req.user.id, req.user.roles, body);
  }
}
