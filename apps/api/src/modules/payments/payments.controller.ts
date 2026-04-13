import { Body, Controller, Headers, HttpCode, Param, Post, Req } from '@nestjs/common';
import {
  idempotencyKeyValueSchema,
  paymentConfirmSchema,
  paymentCreateAttemptSchema,
  paymentIdParamSchema,
} from '@repo/validation';
import { z } from 'zod';

import { withZodPipe } from '../common/zod-validation.pipe';
import { PaymentsService } from './payments.service';

type RequestUser = {
  user: {
    id: string;
    roles: string[];
  };
};

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('attempts')
  createAttempt(@Req() req: RequestUser, @Body(withZodPipe(paymentCreateAttemptSchema)) body: z.infer<typeof paymentCreateAttemptSchema>) {
    return this.paymentsService.createAttempt(req.user.id, req.user.roles, body);
  }

  @Post(':id/confirm')
  @HttpCode(201)
  confirm(
    @Req() req: RequestUser,
    @Param(withZodPipe(paymentIdParamSchema)) params: z.infer<typeof paymentIdParamSchema>,
    @Headers('idempotency-key') idempotencyKey: string,
    @Body(withZodPipe(paymentConfirmSchema)) body: z.infer<typeof paymentConfirmSchema>,
  ) {
    return this.paymentsService.confirm(req.user.id, req.user.roles, params.id, idempotencyKeyValueSchema.parse(idempotencyKey), body);
  }
}
