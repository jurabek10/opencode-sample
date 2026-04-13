import { Controller, Get, Query } from '@nestjs/common';
import { analyticsEventsQuerySchema } from '@repo/validation';
import { z } from 'zod';

import { Roles } from '../common/roles.decorator';
import { withZodPipe } from '../common/zod-validation.pipe';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('events')
  @Roles('admin', 'manager')
  listEvents(@Query(withZodPipe(analyticsEventsQuerySchema)) query: z.infer<typeof analyticsEventsQuerySchema>) {
    return this.analyticsService.listEvents(query.limit, query.cursor);
  }
}
