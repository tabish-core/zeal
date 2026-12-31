import { useState } from "react";

import { toInputStrings } from '@/utils/budget/budgetFormInputs';
import type { IncomeFormState, SubPotFormState } from "@/types/budgetManagement.types";
import { exceedsMaxIncome } from "@/utils/moneyFormat";
import type { BudgetBucket, BudgetPercentages } from "@/types/budget.types";

export function useBudgetDrafts(percentages: BudgetPercentages) {
  const [incomeForm, setIncomeForm] = useState<IncomeFormState | null>(null);
  const [isEditingSplit, setIsEditingSplit] = useState(false);
  const [percentageInputs, setPercentageInputs] = useState<
    Record<BudgetBucket, string>
  >(() => toInputStrings(percentages));
  const [subPotForm, setSubPotForm] = useState<SubPotFormState | null>(null);


  const handleUpdateIncomeForm = (patch: Partial<IncomeFormState>) => {
    setIncomeForm((prev) => {
      if (!prev) return null;
      if (
        patch.amountInput !== undefined &&
        exceedsMaxIncome(patch.amountInput)
      ) {
        return prev;
      }
      return { ...prev, ...patch };
    });
  };

  const handleUpdateSubPotForm = (patch: Partial<SubPotFormState>) => {
    setSubPotForm((prev) => {
      if (!prev) return null;
      if (
        patch.amountInput !== undefined &&
        exceedsMaxIncome(patch.amountInput)
      ) {
        return prev;
      }
      return { ...prev, ...patch };
    });
  };
  return { incomeForm, setIncomeForm, isEditingSplit, setIsEditingSplit, percentageInputs, setPercentageInputs, subPotForm, setSubPotForm, handleUpdateIncomeForm, handleUpdateSubPotForm };
}
