import { z } from "zod";

import { isValidCalendarDate } from "../../lib/date.js";

export const idSchema = z.string().uuid();

export const moneySchema = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);

export const dateSchema = z
  .string()
  .refine(isValidCalendarDate, "Date must be a valid YYYY-MM-DD date.");

export const createDebtSchema = z.object({
  name: z.string().trim().min(1).max(120),
  originalAmountPence: moneySchema,
  dueDate: dateSchema.nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const updateDebtSchema = createDebtSchema
  .partial()
  .refine(
    (value) => Object.keys(value).length > 0,
    "Provide at least one debt field to update.",
  );

export const repaymentSchema = z.object({
  amountPence: moneySchema,
  repaymentDate: dateSchema,
  description: z.string().trim().max(160).optional(),
});

export const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
