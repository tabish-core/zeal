import { z } from 'zod';

export const householdIdSchema = z.string().uuid();

export const memberIdSchema = z.string().uuid();

export const nameSchema = z.object({ name: z.string().trim().min(1).max(60) });
