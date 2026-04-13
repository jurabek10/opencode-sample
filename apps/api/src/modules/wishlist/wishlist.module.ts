import { Module } from '@nestjs/common';

import { AnalyticsModule } from '../analytics/analytics.module';
import { WishlistController } from './wishlist.controller';
import { WishlistService } from './wishlist.service';

@Module({
  imports: [AnalyticsModule],
  controllers: [WishlistController],
  providers: [WishlistService],
})
export class WishlistModule {}
