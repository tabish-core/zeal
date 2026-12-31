import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/services/apiClient';
import { getPublicConfig } from '@/services/env';
import { getAccessToken } from '@/services/session';
import {
  createDebt,
  createRepayment,
  deleteDebt,
  deleteRepayment,
  updateDebt,
  type DebtInput,
} from '@/services/debtsApi';
import {
  addMockRepayment,
  createMockDebt,
  deleteMockDebt,
  removeMockRepayment,
  updateMockDebt,
} from '@/mocks/debts';

async function tokenForRequest(): Promise<string | null> {
  const { useMocks, apiBaseUrl } = getPublicConfig();
  if (!useMocks && !apiBaseUrl) throw new ApiError('API base URL is not configured.', 0);
  return useMocks ? null : getAccessToken();
}

export function useDebtMutations() {
  const client = useQueryClient();
  const invalidate = async (debtId?: string) => {
    if (debtId) client.removeQueries({ queryKey: ['debts', debtId, 'repayments'] });
    await Promise.all([
      client.invalidateQueries({ queryKey: ['debts'] }),
      ...(debtId ? [client.invalidateQueries({ queryKey: ['debts', debtId] })] : []),
    ]);
  };
  const create = useMutation({
    mutationFn: async (input: DebtInput) => getPublicConfig().useMocks
      ? createMockDebt(input)
      : createDebt(input, await tokenForRequest()),
    onSuccess: () => invalidate(),
  });
  const update = useMutation({
    mutationFn: async ({ debtId, input }: { debtId: string; input: Partial<DebtInput> }) => getPublicConfig().useMocks
      ? updateMockDebt(debtId, input)
      : updateDebt(debtId, input, await tokenForRequest()),
    onSuccess: (_data, variables) => invalidate(variables.debtId),
  });
  const remove = useMutation({
    mutationFn: async (debtId: string) => {
      if (getPublicConfig().useMocks) deleteMockDebt(debtId);
      else await deleteDebt(debtId, await tokenForRequest());
      return debtId;
    },
    onSuccess: (_data, debtId) => invalidate(debtId),
  });
  const repay = useMutation({
    mutationFn: async (input: { debtId: string; amountPence: number; repaymentDate: string; description: string | null }) => getPublicConfig().useMocks
      ? addMockRepayment(input.debtId, input.amountPence, input.repaymentDate, input.description)
      : createRepayment(input.debtId, input.amountPence, input.repaymentDate, input.description, await tokenForRequest()),
    onSuccess: (_data, variables) => invalidate(variables.debtId),
  });
  const removeRepayment = useMutation({
    mutationFn: async ({ debtId, repaymentId }: { debtId: string; repaymentId: string }) => {
      if (getPublicConfig().useMocks) removeMockRepayment(debtId, repaymentId);
      else await deleteRepayment(debtId, repaymentId, await tokenForRequest());
      return debtId;
    },
    onSuccess: (_data, variables) => invalidate(variables.debtId),
  });
  return { create, update, remove, repay, removeRepayment };
}
