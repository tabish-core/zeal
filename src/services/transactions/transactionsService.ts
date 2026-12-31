import { ApiError, apiFetch } from '@/services/api/apiClient';
import { getPublicConfig } from '@/services/config/env';
import { runFinancialRequest } from '@/services/auth/sessionService';
import type { AccountSession } from '@/store/authSlice';
import type { BudgetBucket, ISODate, ISOTimestamp, Pence, YearMonth } from '@/types/budget.types';

export interface TransactionItem {
  readonly id: string;
  readonly description: string;
  readonly amountPence: Pence;
  readonly transactionDate: ISODate;
  readonly month: YearMonth;
  readonly bucket: BudgetBucket | null;
  readonly subPotId: string | null;
  readonly createdAt: ISOTimestamp;
  readonly updatedAt: ISOTimestamp;
}

export interface TransactionPage {
  readonly items: readonly TransactionItem[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
}

export interface TransactionFilters {
  readonly month?: YearMonth;
  readonly search?: string;
  readonly bucket?: BudgetBucket | 'none';
  readonly limit?: number;
  readonly offset?: number;
}

export interface CreateTransactionInput {
  readonly description: string;
  readonly amountPence: Pence;
  readonly transactionDate: ISODate;
  readonly bucket?: BudgetBucket | null;
  readonly subPotId?: string | null;
}

export function writeTransaction<T>(session: AccountSession | null, request: (token: string | null) => Promise<T>) {
  if (getPublicConfig().useMocks) {
    throw new ApiError('Transaction changes are unavailable in mock mode.', 0);
  }
  return runFinancialRequest(session, false, request);
}

export async function fetchTransactions(
  filters: TransactionFilters,
  accessToken: string | null,
  signal?: AbortSignal,
): Promise<TransactionPage> {
  const { useMocks } = getPublicConfig();
  if (useMocks) {
    return { items: [], total: 0, limit: filters.limit ?? 20, offset: filters.offset ?? 0 };
  }
  const params = new URLSearchParams();
  if (filters.month) params.set('month', filters.month);
  if (filters.search) params.set('search', filters.search);
  if (filters.bucket) params.set('bucket', filters.bucket);
  if (filters.limit !== undefined) params.set('limit', String(filters.limit));
  if (filters.offset !== undefined) params.set('offset', String(filters.offset));

  const envelope = await apiFetch<{ ok: true; data: TransactionPage }>(
    `/v1/transactions?${params.toString()}`,
    { method: 'GET', accessToken, signal },
  );
  
  return envelope.data;
}

export async function createTransaction(
  input: CreateTransactionInput,
  accessToken: string | null,
): Promise<TransactionItem> {
  const envelope = await apiFetch<{ ok: true; data: TransactionItem }>('/v1/transactions', {
    method: 'POST',
    body: input,
    accessToken,
  });
  return envelope.data;
}

export async function updateTransaction(
  id: string,
  input: CreateTransactionInput,
  accessToken: string | null,
): Promise<TransactionItem> {
  const envelope = await apiFetch<{ ok: true; data: TransactionItem }>(`/v1/transactions/${id}`, {
    method: 'PATCH',
    body: input,
    accessToken,
  });
  return envelope.data;
}
export async function deleteTransaction(
  id: string,
  accessToken: string | null,
): Promise<void> {
  await apiFetch<{ ok: true; data: { deletedId: string } }>(`/v1/transactions/${id}`, {
    method: 'DELETE',
    accessToken,
  });
}