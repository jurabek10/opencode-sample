import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import {
  shipmentCreateSchema,
  shipmentIdParamSchema,
  shipmentListQuerySchema,
  trackingEventCreateSchema,
  trackingEventIdParamSchema,
  trackingEventUpdateSchema,
} from '@repo/validation';
import { z } from 'zod';

import { Roles } from '../common/roles.decorator';
import { withZodPipe } from '../common/zod-validation.pipe';
import { ShipmentsService } from './shipments.service';

@Controller('shipments')
@Roles('admin', 'manager')
export class ShipmentsController {
  constructor(private readonly shipmentsService: ShipmentsService) {}

  @Post()
  createShipment(@Req() req: { user: { id: string } }, @Body(withZodPipe(shipmentCreateSchema)) body: z.infer<typeof shipmentCreateSchema>) {
    return this.shipmentsService.createShipment(req.user.id, body);
  }

  @Post(':id/tracking-events')
  addTrackingEvent(
    @Req() req: { user: { id: string } },
    @Param(withZodPipe(shipmentIdParamSchema)) params: z.infer<typeof shipmentIdParamSchema>,
    @Body(withZodPipe(trackingEventCreateSchema)) body: z.infer<typeof trackingEventCreateSchema>,
  ) {
    return this.shipmentsService.addTrackingEvent(req.user.id, params.id, body);
  }

  @Patch(':id/tracking-events/:eventId')
  updateTrackingEvent(
    @Req() req: { user: { id: string } },
    @Param(withZodPipe(trackingEventIdParamSchema)) params: z.infer<typeof trackingEventIdParamSchema>,
    @Body(withZodPipe(trackingEventUpdateSchema)) body: z.infer<typeof trackingEventUpdateSchema>,
  ) {
    return this.shipmentsService.updateTrackingEvent(req.user.id, params.id, params.eventId, body);
  }

  @Get()
  listShipments(@Query(withZodPipe(shipmentListQuerySchema)) query: z.infer<typeof shipmentListQuerySchema>) {
    return this.shipmentsService.listShipments(query);
  }

  @Get(':id')
  getShipment(@Param(withZodPipe(shipmentIdParamSchema)) params: z.infer<typeof shipmentIdParamSchema>) {
    return this.shipmentsService.getShipment(params.id);
  }
}
