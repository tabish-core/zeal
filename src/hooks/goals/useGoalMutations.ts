import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getPublicConfig } from '@/services/config/env';
import { financialQueryKey } from '@/services/query/financialQueryKey';
import { isFinancialSessionCurrent, runFinancialRequest } from '@/services/auth/sessionService';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import {
  createContribution,
  createGoal,
  deleteContribution,
  deleteGoal,
  updateGoal,
  type GoalInput,
} from '@/services/goals/goalsService';
import {
  addMockContribution,
  createMockGoal,
  deleteMockGoal,
  removeMockContribution,
  updateMockGoal,
} from '@/mocks/goals';

export function useGoalMutations() {
  const client = useQueryClient();
  const session = useAppSelector(selectFinancialSession);
  const { useMocks } = getPublicConfig();
  const queryKey = financialQueryKey(session, useMocks, 'goals');
  const invalidate = () => {
    if (!isFinancialSessionCurrent(session)) return;
    return client.invalidateQueries({ queryKey });
  };

  const create = useMutation({
    mutationKey: [...queryKey, 'create'],
    networkMode: 'always',
    retry: false,
    mutationFn: (input: GoalInput) => runFinancialRequest(session, useMocks, (token) =>
      useMocks ? createMockGoal(input) : createGoal(input, token)),
    onSuccess: () => invalidate(),
  });
  const update = useMutation({
    mutationKey: [...queryKey, 'update'],
    networkMode: 'always',
    retry: false,
    mutationFn: ({ goalId, input }: { goalId: string; input: Partial<GoalInput> }) => runFinancialRequest(session, useMocks, (token) =>
      useMocks ? updateMockGoal(goalId, input) : updateGoal(goalId, input, token)),
    onSuccess: () => invalidate(),
  });
  const remove = useMutation({
    mutationKey: [...queryKey, 'remove'],
    networkMode: 'always',
    retry: false,
    mutationFn: (goalId: string) => runFinancialRequest(session, useMocks, async (token) => {
      if (useMocks) deleteMockGoal(goalId);
      else await deleteGoal(goalId, token);
    }),
    onSuccess: () => invalidate(),
  });
  const contribute = useMutation({
    mutationKey: [...queryKey, 'contribute'],
    networkMode: 'always',
    retry: false,
    mutationFn: ({ goalId, amountPence }: { goalId: string; amountPence: number }) => runFinancialRequest(session, useMocks, (token) =>
      useMocks ? addMockContribution(goalId, amountPence) : createContribution(goalId, amountPence, token)),
    onSuccess: () => invalidate(),
  });
  const removeContribution = useMutation({
    mutationKey: [...queryKey, 'removeContribution'],
    networkMode: 'always',
    retry: false,
    mutationFn: ({ goalId, contributionId }: { goalId: string; contributionId: string }) => runFinancialRequest(session, useMocks, async (token) => {
      if (useMocks) removeMockContribution(goalId, contributionId);
      else await deleteContribution(goalId, contributionId, token);
    }),
    onSuccess: () => invalidate(),
  });

  return { create, update, remove, contribute, removeContribution };
}