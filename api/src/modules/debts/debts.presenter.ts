import type { DebtRow } from './debts.service.js';
import { calculateDebtProgress } from "./debtProgress.js";
import { toSafePence } from "../../lib/pence.js";

export function presentDebt(debt: DebtRow, repaymentsPence: bigint) {
  const progress = calculateDebtProgress(
    Number(debt.original_amount_pence),
    repaymentsPence,
  );
  return {
    id: debt.id,
    name: debt.name,
    originalAmountPence: progress.originalAmountPence,
    repaidAmountPence: toSafePence(repaymentsPence),
    outstandingBalancePence: progress.outstandingPence,
    percentageRepaid: progress.percentageRepaid,
    dueDate: debt.due_date,
    notes: debt.notes,
    createdAt: debt.created_at,
    updatedAt: debt.updated_at,
  };
}
