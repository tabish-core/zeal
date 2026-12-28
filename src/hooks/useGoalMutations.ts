import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/services/apiClient';
import { getPublicConfig } from '@/services/env';
import { getAccessToken } from '@/services/session';
import {
  createContribution,
  createGoal,
  deleteContribution,
  deleteGoal,
  updateGoal,
  type GoalInput,
} from '@/services/goalsApi';
import {
  addMockContribution,
  createMockGoal,
  deleteMockGoal,
  removeMockContribution,
  updateMockGoal,
} from '@/mocks/goals';

async function tokenForRequest(): Promise<string | null> {
  const { useMocks, apiBaseUrl } = getPublicConfig();
  if (!useMocks && !apiBaseUrl) throw new ApiError('API base URL is not configured.', 0);
  return useMocks ? null : getAccessToken();
}

export function useGoalMutations() {
  const client = useQueryClient();
  const invalidate = async (goalId?: string) => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['goals'] }),
      ...(goalId ? [client.invalidateQueries({ queryKey: ['goals', goalId] })] : []),
    ]);
  };
  const create = useMutation({
    mutationFn: async (input: GoalInput) => getPublicConfig().useMocks
      ? createMockGoal(input)
      : createGoal(input, await tokenForRequest()),
    onSuccess: () => invalidate(),
  });
  const update = useMutation({
    mutationFn: async ({ goalId, input }: { goalId: string; input: Partial<GoalInput> }) => getPublicConfig().useMocks
      ? updateMockGoal(goalId, input)
      : updateGoal(goalId, input, await tokenForRequest()),
    onSuccess: (_data, variables) => invalidate(variables.goalId),
  });
  const remove = useMutation({
    mutationFn: async (goalId: string) => {
      if (getPublicConfig().useMocks) deleteMockGoal(goalId);
      else await deleteGoal(goalId, await tokenForRequest());
      return goalId;
    },
    onSuccess: (_data, goalId) => invalidate(goalId),
  });
  const contribute = useMutation({
    mutationFn: async ({ goalId, amountPence }: { goalId: string; amountPence: number }) => getPublicConfig().useMocks
      ? addMockContribution(goalId, amountPence)
      : createContribution(goalId, amountPence, await tokenForRequest()),
    onSuccess: (_data, variables) => invalidate(variables.goalId),
  });
  const removeContribution = useMutation({
    mutationFn: async ({ goalId, contributionId }: { goalId: string; contributionId: string }) => {
      if (getPublicConfig().useMocks) removeMockContribution(goalId, contributionId);
      else await deleteContribution(goalId, contributionId, await tokenForRequest());
      return goalId;
    },
    onSuccess: (_data, variables) => invalidate(variables.goalId),
  });

  return { create, update, remove, contribute, removeContribution };
}
