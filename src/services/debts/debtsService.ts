import { apiFetchData } from "@/services/api/apiClient";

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

export const fetchDebts = (offset: number, token: string | null, limit = 50, signal?: AbortSignal) =>
  apiFetchData<DebtPage>(`/v1/debts?limit=${limit}&offset=${offset}`, {
    accessToken: token,
    signal,
  });
export const fetchDebt = (debtId: string, token: string | null, limit = 50, signal?: AbortSignal) =>
  apiFetchData<DebtDetail>(`/v1/debts/${debtId}?limit=${limit}&offset=0`, {
    accessToken: token,
    signal,
  });
export const fetchRepayments = (
  debtId: string,
  offset: number,
  token: string | null,
  limit = 50,
  signal?: AbortSignal,
) =>
  apiFetchData<RepaymentPage>(
    `/v1/debts/${debtId}/repayments?limit=${limit}&offset=${offset}`,
    {
      accessToken: token,
      signal,
    },
  );
export const createDebt = (input: DebtInput, token: string | null) =>
  apiFetchData<Debt>("/v1/debts", {
    method: "POST",
    body: input,
    accessToken: token,
  });
export const updateDebt = (
  debtId: string,
  input: Partial<DebtInput>,
  token: string | null,
) =>
  apiFetchData<Debt>(`/v1/debts/${debtId}`, {
    method: "PATCH",
    body: input,
    accessToken: token,
  });
export const deleteDebt = (debtId: string, token: string | null) =>
  apiFetchData<{ deletedId: string }>(`/v1/debts/${debtId}`, {
    method: "DELETE",
    accessToken: token,
  });
export const createRepayment = (
  debtId: string,
  amountPence: number,
  repaymentDate: string,
  description: string | null,
  token: string | null,
) =>
  apiFetchData<Repayment>(`/v1/debts/${debtId}/repayments`, {
    method: "POST",
    body: { amountPence, repaymentDate, description },
    accessToken: token,
  });
export const deleteRepayment = (
  debtId: string,
  repaymentId: string,
  token: string | null,
) =>
  apiFetchData<{ deletedId: string }>(
    `/v1/debts/${debtId}/repayments/${repaymentId}`,
    {
      method: "DELETE",
      accessToken: token,
    },
  );