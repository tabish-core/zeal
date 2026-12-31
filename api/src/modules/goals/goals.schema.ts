import { z } from "zod";

import { isValidCalendarDate } from "../../lib/date.js";

export const goalIdSchema = z.string().uuid();

export const goalFields = {
  name: z.string().trim().min(1).max(80),
  targetAmountPence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  targetDate: z
    .string()
    .refine(
      isValidCalendarDate,
      "Target date must be a valid YYYY-MM-DD date.",
    ),
};

export const createGoalSchema = z.object(goalFields);

export const updateGoalSchema = z
  .object(goalFields)
  .partial()
  .refine(
    (value) => Object.keys(value).length > 0,
    "Provide at least one goal field to update.",
  );

export const contributionSchema = z.object({
  amountPence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});
