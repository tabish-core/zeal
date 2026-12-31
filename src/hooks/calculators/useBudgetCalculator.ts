import { useMemo, useState } from 'react';

import { DEFAULT_BUDGET_PERCENTAGES , BUCKET_ORDER } from '@/constants/budget';
import { validatePercentages } from '@/utils/budget/budgetCalculations';
import { resolveBudgetSplit } from '@/utils/budget/budgetSplitResolver';
import { exceedsMaxIncome, formatGbp, parseGbpToPence } from '@/utils/moneyFormat';
import type { BudgetBucket } from '@/types/budget.types';

function getDefaultPercentageInputs(): Record<BudgetBucket, string> {
  return {
    needs: String(DEFAULT_BUDGET_PERCENTAGES.needs),
    wants: String(DEFAULT_BUDGET_PERCENTAGES.wants),
    savings: String(DEFAULT_BUDGET_PERCENTAGES.savings),
    debt: String(DEFAULT_BUDGET_PERCENTAGES.debt),
  };
}

export function useBudgetCalculator() {
  const [incomeInput, setIncomeInput] = useState('');
  const [percentageInputs, setPercentageInputs] = useState<Record<BudgetBucket, string>>(
    getDefaultPercentageInputs,
  );

  const handleChangeIncome = (value: string) => {
    if (exceedsMaxIncome(value)) {
      return;
    }
    setIncomeInput(value);
  };

  const { pence: incomePence, error: incomeError } = useMemo(
    () => parseGbpToPence(incomeInput),
    [incomeInput],
  );

  const validation = useMemo(() => validatePercentages(percentageInputs), [percentageInputs]);

  const result = useMemo(() => {
    if (incomePence === null || validation.parsed === null || validation.totalError !== null) {
      return null;
    }
    return resolveBudgetSplit(incomePence, validation.parsed);
  }, [incomePence, validation.parsed, validation.totalError]);

  const isDefaultSplit = BUCKET_ORDER.every(
    (bucket) => percentageInputs[bucket].trim() === String(DEFAULT_BUDGET_PERCENTAGES[bucket]),
  );

  return {
    incomeInput: incomeInput,
    onChangeIncome: handleChangeIncome,
    incomeError: incomeError,
    percentageInputs: percentageInputs,
    onChangePercentage: (bucket: BudgetBucket, value: string) =>
      setPercentageInputs((prev) => ({ ...prev, [bucket]: value })),
    percentageErrors: validation.fieldErrors,
    percentageTotal: validation.total,
    totalError: validation.totalError,
    isDefaultSplit: isDefaultSplit,
    onResetDefaults: () => setPercentageInputs(getDefaultPercentageInputs()),
    result: result,
    formatGbp: formatGbp
  };
}
