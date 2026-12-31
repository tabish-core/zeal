import type { Debt, DebtDetail, DebtInput, Repayment } from '@/services/debts/debtsService';

const records = new Map<string, DebtDetail>();
export function resetMockDebts() {
  records.clear();
}
let sequence = 0;
const id = () => `mock-debt-${Date.now()}-${++sequence}`;

function progress(originalAmountPence: number, repayments: readonly Repayment[]) {
  const amount = repayments.reduce((sum, item) => sum + item.amountPence, 0);
  const repaidAmountPence = Math.min(originalAmountPence, amount);
  return {
    repaidAmountPence,
    outstandingBalancePence: Math.max(0, originalAmountPence - repaidAmountPence),
    percentageRepaid: Math.floor((repaidAmountPence * 100) / originalAmountPence),
  };
}

function summary(debt: DebtDetail): Debt {
  const { repayments: _repayments, repaymentCount: _count, repaymentLimit: _limit, repaymentOffset: _offset, ...fields } = debt;
  return fields;
}

export function listMockDebts(offset: number, limit: number) {
  const all = [...records.values()].map(summary);
  return {
    items: all.slice(offset, offset + limit),
    total: all.length,
    totalOutstandingBalancePence: all.reduce((sum, debt) => sum + debt.outstandingBalancePence, 0),
    limit,
    offset,
  };
}

export function getMockDebt(debtId: string, limit = 50): DebtDetail {
  const debt = records.get(debtId);
  if (!debt) throw new Error('Debt not found.');
  return { ...debt, repayments: debt.repayments.slice(0, limit), repaymentLimit: limit, repaymentOffset: 0 };
}

export function listMockRepayments(debtId: string, offset: number, limit: number) {
  const debt = records.get(debtId);
  if (!debt) throw new Error('Debt not found.');
  return { items: debt.repayments.slice(offset, offset + limit), total: debt.repaymentCount, limit, offset };
}

export function createMockDebt(input: DebtInput): Debt {
  const now = new Date().toISOString();
  const debt: DebtDetail = {
    id: id(), ...input, dueDate: input.dueDate ?? null, notes: input.notes ?? null,
    repaidAmountPence: 0, outstandingBalancePence: input.originalAmountPence,
    percentageRepaid: 0, createdAt: now, updatedAt: now,
    repayments: [], repaymentCount: 0, repaymentLimit: 50, repaymentOffset: 0,
  };
  records.set(debt.id, debt);
  return summary(debt);
}

export function updateMockDebt(debtId: string, input: Partial<DebtInput>): Debt {
  const current = records.get(debtId);
  if (!current) throw new Error('Debt not found.');
  const originalAmountPence = input.originalAmountPence ?? current.originalAmountPence;
  const next: DebtDetail = {
    ...current, ...input, originalAmountPence,
    ...progress(originalAmountPence, current.repayments), updatedAt: new Date().toISOString(),
  };
  records.set(debtId, next);
  return summary(next);
}

export function deleteMockDebt(debtId: string): void { records.delete(debtId); }

export function addMockRepayment(debtId: string, amountPence: number, repaymentDate: string, description: string | null): Repayment {
  const current = records.get(debtId);
  if (!current) throw new Error('Debt not found.');
  const repayment: Repayment = { id: id(), amountPence, repaymentDate, description, createdAt: new Date().toISOString() };
  const repayments = [repayment, ...current.repayments];
  records.set(debtId, { ...current, ...progress(current.originalAmountPence, repayments), repayments, repaymentCount: repayments.length, updatedAt: new Date().toISOString() });
  return repayment;
}

export function removeMockRepayment(debtId: string, repaymentId: string): void {
  const current = records.get(debtId);
  if (!current) throw new Error('Debt not found.');
  const repayments = current.repayments.filter((item) => item.id !== repaymentId);
  records.set(debtId, { ...current, ...progress(current.originalAmountPence, repayments), repayments, repaymentCount: repayments.length, updatedAt: new Date().toISOString() });
}