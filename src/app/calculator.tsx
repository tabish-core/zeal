import { useMemo, useState } from 'react';

import { BudgetCalculatorView } from '@/components/BudgetCalculatorView';
import { DEFAULT_BUDGET_PERCENTAGES } from '@/constants/budget';
import { BUCKET_ORDER, validatePercentages } from '@/services/budgetService';
import { resolveBudgetSplit } from '@/services/budgetSplitResolver';
import { exceedsMaxIncome, formatGbp, parseGbpToPence } from '@/services/moneyFormat';
import type { BudgetBucket } from '@/types';

function getDefaultPercentageInputs(): Record<BudgetBucket, string> {
  return {
    needs: String(DEFAULT_BUDGET_PERCENTAGES.needs),
    wants: String(DEFAULT_BUDGET_PERCENTAGES.wants),
    savings: String(DEFAULT_BUDGET_PERCENTAGES.savings),
    debt: String(DEFAULT_BUDGET_PERCENTAGES.debt),
  };
}

export default function CalculatorScreen() {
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

  return (
    <BudgetCalculatorView
      incomeInput={incomeInput}
      onChangeIncome={handleChangeIncome}
      incomeError={incomeError}
      percentageInputs={percentageInputs}
      onChangePercentage={(bucket, value) =>
        setPercentageInputs((prev) => ({ ...prev, [bucket]: value }))
      }
      percentageErrors={validation.fieldErrors}
      percentageTotal={validation.total}
      totalError={validation.totalError}
      isDefaultSplit={isDefaultSplit}
      onResetDefaults={() => setPercentageInputs(getDefaultPercentageInputs())}
      result={result}
      formatGbp={formatGbp}
    />
  );
}

