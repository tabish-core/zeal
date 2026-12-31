import BudgetScreen from '@/components/budget/BudgetScreen';
import { useBudgetManagement } from '@/hooks/budget/useBudgetManagement';

export default function BudgetRoute() {
  const screen = useBudgetManagement();
  return <BudgetScreen {...screen} />;
}
