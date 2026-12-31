import { ApiError, apiFetch } from '@/services/apiClient';
import { getPublicConfig, type PublicAppConfig } from '@/services/env';
import { getAccessToken } from '@/services/session';
import type { BudgetBucket, ISODate, ISOTimestamp, Pence, YearMonth } from '@/types';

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

export async function readTransactions(
  filters: TransactionFilters,
  { useMocks, apiBaseUrl }: Pick<PublicAppConfig, 'useMocks' | 'apiBaseUrl'>,
): Promise<TransactionPage> {
  if (useMocks) {
    return { items: [], total: 0, limit: filters.limit ?? 20, offset: filters.offset ?? 0 };
  }
  if (!apiBaseUrl) {
    throw new ApiError('API base URL is not configured.', 0);
  }
  const accessToken = await getAccessToken();
  return fetchTransactions(filters, accessToken);
}

export async function fetchTransactions(
  filters: TransactionFilters,
  accessToken: string | null,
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
    { method: 'GET', accessToken },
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

