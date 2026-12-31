import { z } from 'zod';

export const bucketSchema = z.enum(['needs', 'wants', 'savings', 'debt']);

export const monthParamSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const splitSchema = z
  .object({
    percentages: z.object({
      needs: z.number().int().min(0).max(100),
      wants: z.number().int().min(0).max(100),
      savings: z.number().int().min(0).max(100),
      debt: z.number().int().min(0).max(100),
    }),
  })
  .refine(
    (data) => {
      const p = data.percentages;
      return p.needs + p.wants + p.savings + p.debt === 100;
    },
    { message: 'Budget percentages must total 100%.' },
  );

export const incomeSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().trim().min(1).max(120),
  type: z.enum(['salary', 'one_off']),
  amountPence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});

export const incomeUpdateSchema = incomeSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one income field to update.',
  });

export const subPotSchema = z.object({
  bucket: bucketSchema,
  name: z.string().trim().min(1).max(120),
  plannedAmountPence: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
});

export const subPotUpdateSchema = subPotSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one sub-pot field to update.',
  });
