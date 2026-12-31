import { apiFetch } from '@/services/api/apiClient';
import { BUCKET_ORDER } from '@/constants/budget';
import { mapSnapshot, type ApiSnapshot, type BudgetRemoteSnapshot } from '@/utils/budget/budgetSnapshotMapper';
import { getPublicConfig } from '@/services/config/env';
import { runFinancialRequest } from '@/services/auth/sessionService';
import type { AccountSession } from '@/store/authSlice';
import type { BudgetBucket, BudgetPercentages, IncomeEntry, IncomeType, Pence, SubPot, YearMonth } from '@/types/budget.types';

export function readBudgetSnapshot(month: YearMonth, session: AccountSession | null, signal?: AbortSignal) {
  const { useMocks } = getPublicConfig();
  return runFinancialRequest(session, useMocks, (token) => fetchBudgetSnapshot(month, token, signal), signal);
}

async function fetchBudgetSnapshot(
  month: YearMonth,
  accessToken: string | null,
  signal?: AbortSignal,
): Promise<BudgetRemoteSnapshot> {
  const { useMocks } = getPublicConfig();
  if (useMocks) {
    return {
      budgetId: null,
      month,
      hasBudget: false,
      incomeEntries: [],
      percentages: {
        needs: 50,
        wants: 20,
        savings: 20,
        debt: 10,
      } as BudgetPercentages,
      subPots: [],
      totalIncomePence: 0,
      totalSpentPence: 0,
      remainingPence: 0,
      bucketSummaries: BUCKET_ORDER.map((bucket) => ({
        bucket,
        percentage: bucket === 'needs' ? 50 : bucket === 'wants' ? 20 : bucket === 'savings' ? 20 : 10,
        plannedPence: 0,
        spentPence: 0,
        remainingPence: 0,
      })),
    };
  }
  const envelope = await apiFetch<{ ok: true; data: ApiSnapshot }>(
    `/v1/budgets/${encodeURIComponent(month)}`,
    { method: 'GET', accessToken, signal },
  );
  return mapSnapshot(envelope.data);
}

export async function saveBudgetSplitRemote(
  month: YearMonth,
  percentages: BudgetPercentages,
  accessToken: string | null,
): Promise<void> {
  await apiFetch(`/v1/budgets/${encodeURIComponent(month)}/split`, {
    method: 'PUT',
    body: { percentages },
    accessToken,
  });
}

export async function createIncomeEntryRemote(
  month: YearMonth,
  input: { id?: string; label: string; type: IncomeType; amountPence: number },
  accessToken: string | null,
): Promise<IncomeEntry> {
  const envelope = await apiFetch<{ ok: true; data: { id: string; label: string; type: IncomeType; amount: number } }>(
    `/v1/budgets/${encodeURIComponent(month)}/income`,
    { method: 'POST', body: { id: input.id, label: input.label, type: input.type, amountPence: input.amountPence }, accessToken },
  );
  return { id: envelope.data.id, label: envelope.data.label, type: envelope.data.type, amount: envelope.data.amount as Pence };
}

export async function updateIncomeEntryRemote(
  month: YearMonth,
  id: string,
  input: { label?: string; type?: IncomeType; amountPence?: number },
  accessToken: string | null,
): Promise<IncomeEntry> {
  const envelope = await apiFetch<{ ok: true; data: { id: string; label: string; type: IncomeType; amount: number } }>(
    `/v1/budgets/${encodeURIComponent(month)}/income/${id}`,
    { method: 'PATCH', body: input, accessToken },
  );
  return { id: envelope.data.id, label: envelope.data.label, type: envelope.data.type, amount: envelope.data.amount as Pence };
}

export async function deleteIncomeEntryRemote(
  month: YearMonth,
  id: string,
  accessToken: string | null,
): Promise<void> {
  await apiFetch(`/v1/budgets/${encodeURIComponent(month)}/income/${id}`, { method: 'DELETE', accessToken });
}

export async function createSubPotRemote(
  month: YearMonth,
  input: { bucket: BudgetBucket; name: string; plannedAmountPence: number },
  accessToken: string | null,
): Promise<SubPot> {
  const envelope = await apiFetch<{ ok: true; data: { id: string; name: string; bucket: BudgetBucket; plannedAmountPence: number; transactionCount: number } }>(
    `/v1/budgets/${encodeURIComponent(month)}/subpots`,
    { method: 'POST', body: { bucket: input.bucket, name: input.name, plannedAmountPence: input.plannedAmountPence }, accessToken },
  );
  return {
    id: envelope.data.id,
    bucket: envelope.data.bucket,
    name: envelope.data.name,
    plannedAmount: envelope.data.plannedAmountPence as Pence,
    transactionCount: envelope.data.transactionCount,
  };
}

export async function updateSubPotRemote(
  month: YearMonth,
  id: string,
  input: { bucket?: BudgetBucket; name?: string; plannedAmountPence?: number },
  accessToken: string | null,
): Promise<SubPot> {
  const envelope = await apiFetch<{ ok: true; data: { id: string; name: string; bucket: BudgetBucket; plannedAmountPence: number; transactionCount: number } }>(
    `/v1/budgets/${encodeURIComponent(month)}/subpots/${id}`,
    { method: 'PATCH', body: input, accessToken },
  );
  return {
    id: envelope.data.id,
    bucket: envelope.data.bucket,
    name: envelope.data.name,
    plannedAmount: envelope.data.plannedAmountPence as Pence,
    transactionCount: envelope.data.transactionCount,
  };
}

export async function deleteSubPotRemote(
  month: YearMonth,
  id: string,
  accessToken: string | null,
): Promise<void> {
  await apiFetch(`/v1/budgets/${encodeURIComponent(month)}/subpots/${id}`, { method: 'DELETE', accessToken });
}
