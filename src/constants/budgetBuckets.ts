import type { BudgetBucket } from '@/types/budget.types';

export const BUCKET_META: Record<BudgetBucket, { label: string; description: string }> = {
  needs: { label: 'Needs', description: 'Essentials, bills and groceries' },
  wants: { label: 'Wants', description: 'Dining, leisure and extras' },
  savings: { label: 'Savings', description: 'Emergency fund and goals' },
  debt: { label: 'Debt', description: 'Repayments above minimums' },
};
