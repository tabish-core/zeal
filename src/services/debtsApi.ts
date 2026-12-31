import { apiFetch } from '@/services/apiClient';

export interface Debt {
  readonly id: string;
  readonly name: string;
  readonly originalAmountPence: number;
  readonly repaidAmountPence: number;
  readonly outstandingBalancePence: number;
  readonly percentageRepaid: number;
  readonly dueDate: string | null;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface Repayment {
  readonly id: string;
  readonly amountPence: number;
  readonly repaymentDate: string;
  readonly description: string | null;
  readonly createdAt: string;
}

export interface DebtDetail extends Debt {
  readonly repayments: readonly Repayment[];
  readonly repaymentCount: number;
  readonly repaymentLimit: number;
  readonly repaymentOffset: number;
}

export interface DebtInput {
  readonly name: string;
  readonly originalAmountPence: number;
  readonly dueDate?: string | null;
  readonly notes?: string | null;
}

export interface DebtPage {
  readonly items: readonly Debt[];
  readonly total: number;
  readonly totalOutstandingBalancePence: number;
  readonly limit: number;
  readonly offset: number;
}

export interface RepaymentPage {
  readonly items: readonly Repayment[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
}

interface Envelope<T> { readonly ok: true; readonly data: T }

async function request<T>(path: string, token: string | null, method?: 'POST' | 'PATCH' | 'DELETE', body?: unknown): Promise<T> {
  const response = await apiFetch<Envelope<T>>(path, { method, body, accessToken: token });
  return response.data;
}

export const fetchDebts = (offset: number, token: string | null, limit = 50) => request<DebtPage>(`/v1/debts?limit=${limit}&offset=${offset}`, token);
export const fetchDebt = (debtId: string, token: string | null, limit = 50) => request<DebtDetail>(`/v1/debts/${debtId}?limit=${limit}&offset=0`, token);
export const fetchRepayments = (debtId: string, offset: number, token: string | null, limit = 50) => request<RepaymentPage>(`/v1/debts/${debtId}/repayments?limit=${limit}&offset=${offset}`, token);
export const createDebt = (input: DebtInput, token: string | null) => request<Debt>('/v1/debts', token, 'POST', input);
export const updateDebt = (debtId: string, input: Partial<DebtInput>, token: string | null) => request<Debt>(`/v1/debts/${debtId}`, token, 'PATCH', input);
export const deleteDebt = (debtId: string, token: string | null) => request<{ deletedId: string }>(`/v1/debts/${debtId}`, token, 'DELETE');
export const createRepayment = (debtId: string, amountPence: number, repaymentDate: string, description: string | null, token: string | null) => request<Repayment>(`/v1/debts/${debtId}/repayments`, token, 'POST', { amountPence, repaymentDate, description });
export const deleteRepayment = (debtId: string, repaymentId: string, token: string | null) => request<{ deletedId: string }>(`/v1/debts/${debtId}/repayments/${repaymentId}`, token, 'DELETE');
