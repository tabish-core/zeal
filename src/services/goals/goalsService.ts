import { apiFetchData } from '@/services/api/apiClient';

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

export const fetchGoals = (token: string | null, signal?: AbortSignal) =>
  apiFetchData<Goal[]>('/v1/goals', { accessToken: token, signal });
export const fetchGoal = (goalId: string, token: string | null, signal?: AbortSignal) =>
  apiFetchData<GoalDetail>(`/v1/goals/${goalId}`, { accessToken: token, signal });
export const createGoal = (input: GoalInput, token: string | null) =>
  apiFetchData<Goal>('/v1/goals', { method: 'POST', body: input, accessToken: token });
export const updateGoal = (goalId: string, input: Partial<GoalInput>, token: string | null) =>
  apiFetchData<Goal>(`/v1/goals/${goalId}`, { method: 'PATCH', body: input, accessToken: token });
export const deleteGoal = (goalId: string, token: string | null) =>
  apiFetchData<{ deletedId: string }>(`/v1/goals/${goalId}`, { method: 'DELETE', accessToken: token });
export const createContribution = (goalId: string, amountPence: number, token: string | null) =>
  apiFetchData<GoalContribution>(`/v1/goals/${goalId}/contributions`, {
    method: 'POST',
    body: { amountPence },
    accessToken: token,
  });
export const deleteContribution = (goalId: string, contributionId: string, token: string | null) =>
  apiFetchData<{ deletedId: string }>(`/v1/goals/${goalId}/contributions/${contributionId}`, {
    method: 'DELETE',
    accessToken: token,
  });