import { BudgetCalculatorView } from '@/components/calculators/BudgetCalculatorView';
import { useBudgetCalculator } from '@/hooks/calculators/useBudgetCalculator';

export default function CalculatorRoute() {
  return <BudgetCalculatorView {...useBudgetCalculator()} />;
}
