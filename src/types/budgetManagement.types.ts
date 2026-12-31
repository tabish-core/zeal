import type { PercentageValidation, SubPotSummary } from '@/utils/budget/budgetCalculations';
import type { BudgetSplitResult } from '@/utils/budget/budgetSplitResolver';

import type { BudgetBucket, IncomeEntry, IncomeType, Pence, SubPot } from './budget.types';

export interface IncomeFormState {
  editingId: string | null;
  requestId: string | null;
  label: string;
  type: IncomeType;
  amountInput: string;
  error: string | null;
}

export interface SubPotFormState {
  bucket: BudgetBucket;
  editingId: string | null;
  name: string;
  amountInput: string;
  error: string | null;
}

export interface BudgetManagementViewProps {
  saving: boolean;
  monthLabel?: string;
  onPreviousMonth?: () => void;
  onNextMonth?: () => void;
  totalIncome: Pence;
  incomeExceedsMax: boolean;
  incomeEntries: readonly IncomeEntry[];
  incomeForm: IncomeFormState | null;
  onStartAddIncome: () => void;
  onStartEditIncome: (entry: IncomeEntry) => void;
  onUpdateIncomeForm: (patch: Partial<IncomeFormState>) => void;
  onSaveIncomeForm: () => void;
  onCancelIncomeForm: () => void;
  onDeleteIncome: (entry: IncomeEntry) => void;

  splitResult: BudgetSplitResult;
  isEditingSplit: boolean;
  percentageInputs: Record<BudgetBucket, string>;
  percentageValidation: PercentageValidation;
  onStartEditSplit: () => void;
  onChangePercentage: (bucket: BudgetBucket, value: string) => void;
  onSaveSplit: () => void;
  onCancelSplit: () => void;
  onResetSplitDefaults: () => void;

  subPotsByBucket: Record<BudgetBucket, readonly SubPot[]>;
  subPotSummaries: Record<BudgetBucket, SubPotSummary>;
  subPotForm: SubPotFormState | null;
  onStartAddSubPot: (bucket: BudgetBucket) => void;
  onStartEditSubPot: (pot: SubPot) => void;
  onUpdateSubPotForm: (patch: Partial<SubPotFormState>) => void;
  onSaveSubPotForm: () => void;
  onCancelSubPotForm: () => void;
  onDeleteSubPot: (pot: SubPot) => void;

  formatGbp: (pence: Pence) => string;
}
