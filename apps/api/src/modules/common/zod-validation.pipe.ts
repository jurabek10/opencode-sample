import { Injectable, PipeTransform } from '@nestjs/common';
import { z, ZodSchema } from 'zod';

@Injectable()
export class ZodValidationPipe<T> implements PipeTransform {
  constructor(private readonly schema: ZodSchema<T>) {}

  transform(value: unknown) {
    return this.schema.parse(value);
  }
}

export const withZodPipe = <T>(schema: z.ZodSchema<T>) => new ZodValidationPipe(schema);
