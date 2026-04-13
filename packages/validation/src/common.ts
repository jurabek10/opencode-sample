import { z } from 'zod';

export const roleValues = ['customer', 'admin', 'manager'] as const;

export const roleSchema = z.enum(roleValues);

export const idParamSchema = z.object({
  id: z.string().uuid(),
});

export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().optional(),
});

export type Role = z.infer<typeof roleSchema>;
