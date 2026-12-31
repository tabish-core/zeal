import { z } from 'zod';

import { isValidCalendarDate } from '../../lib/date.js';

export const bucketSchema = z.enum(['needs', 'wants', 'savings', 'debt']);

export const createTransactionSchema = z.object({
  description: z.string().trim().min(1).max(200),
  amountPence: z
    .number()
    .int()
    .min(-Number.MAX_SAFE_INTEGER)
    .max(Number.MAX_SAFE_INTEGER)
    .refine((value) => value !== 0, {
      message: 'Amount cannot be zero.',
    }),
  transactionDate: z.string().refine(isValidCalendarDate, {
    message: 'Invalid transaction date.',
  }),
  bucket: bucketSchema.nullable().optional(),
  subPotId: z.string().uuid().nullable().optional(),
});

export const updateTransactionSchema = createTransactionSchema.partial();
