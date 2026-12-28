import { apiFetch } from '@/services/apiClient';

export interface Goal {
  readonly id: string;
  readonly name: string;
  readonly targetAmountPence: number;
  readonly targetDate: string;
  readonly savedAmountPence: number;
  readonly percentageComplete: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface GoalDetail extends Goal {
  readonly contributions: readonly GoalContribution[];
}

export interface GoalContribution {
  readonly id: string;
  readonly amountPence: number;
  readonly createdAt: string;
}

export interface GoalInput {
  readonly name: string;
  readonly targetAmountPence: number;
  readonly targetDate: string;
}

interface Envelope<T> {
  readonly ok: true;
  readonly data: T;
}

async function request<T>(path: string, token: string | null, method?: 'POST' | 'PATCH' | 'DELETE', body?: unknown): Promise<T> {
  const response = await apiFetch<Envelope<T>>(path, { method, body, accessToken: token });
  return response.data;
}

export const fetchGoals = (token: string | null) => request<Goal[]>('/v1/goals', token);
export const fetchGoal = (goalId: string, token: string | null) => request<GoalDetail>(`/v1/goals/${goalId}`, token);
export const createGoal = (input: GoalInput, token: string | null) => request<Goal>('/v1/goals', token, 'POST', input);
export const updateGoal = (goalId: string, input: Partial<GoalInput>, token: string | null) => request<Goal>(`/v1/goals/${goalId}`, token, 'PATCH', input);
export const deleteGoal = (goalId: string, token: string | null) => request<{ deletedId: string }>(`/v1/goals/${goalId}`, token, 'DELETE');
export const createContribution = (goalId: string, amountPence: number, token: string | null) => request<GoalContribution>(`/v1/goals/${goalId}/contributions`, token, 'POST', { amountPence });
export const deleteContribution = (goalId: string, contributionId: string, token: string | null) => request<{ deletedId: string }>(`/v1/goals/${goalId}/contributions/${contributionId}`, token, 'DELETE');
