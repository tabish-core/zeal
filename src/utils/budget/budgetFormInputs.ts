import type { BudgetBucket, BudgetPercentages, Pence } from "@/types/budget.types";

export function toInputStrings(
  percentages: BudgetPercentages,
): Record<BudgetBucket, string> {
  return {
    needs: String(percentages.needs),
    wants: String(percentages.wants),
    savings: String(percentages.savings),
    debt: String(percentages.debt),
  };
}

export function penceToInput(pence: Pence): string {
  const pounds = Math.floor(pence / 100);
  const rem = pence % 100;
  return rem === 0
    ? String(pounds)
    : `${pounds}.${String(rem).padStart(2, "0")}`;
}
