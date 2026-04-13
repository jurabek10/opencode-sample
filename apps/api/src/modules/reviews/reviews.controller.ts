import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import {
  productIdParamSchema,
  productReviewsQuerySchema,
  reviewCreateSchema,
  reviewIdParamSchema,
  reviewModerationSchema,
  reviewVoteSchema,
} from '@repo/validation';
import { z } from 'zod';

import { Public } from '../common/public.decorator';
import { Roles } from '../common/roles.decorator';
import { withZodPipe } from '../common/zod-validation.pipe';
import { ReviewsService } from './reviews.service';

type RequestUser = {
  user?: {
    id: string;
    roles: string[];
  };
};

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  @Roles('customer')
  createReview(@Req() req: RequestUser, @Body(withZodPipe(reviewCreateSchema)) body: z.infer<typeof reviewCreateSchema>) {
    return this.reviewsService.createReview(req.user!.id, body);
  }

  @Get('products/:id')
  @Public()
  listProductReviews(
    @Req() req: RequestUser,
    @Param(withZodPipe(productIdParamSchema)) params: z.infer<typeof productIdParamSchema>,
    @Query(withZodPipe(productReviewsQuerySchema)) query: z.infer<typeof productReviewsQuerySchema>,
  ) {
    return this.reviewsService.listProductReviews(params.id, req.user?.roles ?? [], query);
  }

  @Post(':id/vote')
  @Roles('customer', 'admin', 'manager')
  voteOnReview(
    @Req() req: RequestUser,
    @Param(withZodPipe(reviewIdParamSchema)) params: z.infer<typeof reviewIdParamSchema>,
    @Body(withZodPipe(reviewVoteSchema)) body: z.infer<typeof reviewVoteSchema>,
  ) {
    return this.reviewsService.voteOnReview(req.user!.id, params.id, body);
  }

  @Patch(':id/moderation')
  @Roles('admin', 'manager')
  moderateReview(
    @Req() req: RequestUser,
    @Param(withZodPipe(reviewIdParamSchema)) params: z.infer<typeof reviewIdParamSchema>,
    @Body(withZodPipe(reviewModerationSchema)) body: z.infer<typeof reviewModerationSchema>,
  ) {
    return this.reviewsService.moderateReview(req.user!.id, params.id, body);
  }
}
