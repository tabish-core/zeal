import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getPublicConfig } from '@/services/config/env';
import { financialQueryKey } from '@/services/query/financialQueryKey';
import { isFinancialSessionCurrent, runFinancialRequest } from '@/services/auth/sessionService';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import {
  createDebt,
  createRepayment,
  deleteDebt,
  deleteRepayment,
  updateDebt,
  type DebtInput,
} from '@/services/debts/debtsService';
import {
  addMockRepayment,
  createMockDebt,
  deleteMockDebt,
  removeMockRepayment,
  updateMockDebt,
} from '@/mocks/debts';

export function useDebtMutations() {
  const client = useQueryClient();
  const session = useAppSelector(selectFinancialSession);
  const { useMocks } = getPublicConfig();
  const queryKey = financialQueryKey(session, useMocks, 'debts');
  const invalidate = async (debtId?: string) => {
    if (!isFinancialSessionCurrent(session)) return;
    // Reset observed, manually paged history too; removing a cache entry alone
    // leaves its mounted observer holding the old pages and offsets.
    if (debtId) await client.resetQueries({ queryKey: [...queryKey, debtId, 'repayments'] });
    if (!isFinancialSessionCurrent(session)) return;
    return client.invalidateQueries({ queryKey });
  };

  const create = useMutation({
    mutationKey: [...queryKey, 'create'],
    networkMode: 'always',
    retry: false,
    mutationFn: (input: DebtInput) => runFinancialRequest(session, useMocks, (token) =>
      useMocks ? createMockDebt(input) : createDebt(input, token)),
    onSuccess: () => invalidate(),
  });
  const update = useMutation({
    mutationKey: [...queryKey, 'update'],
    networkMode: 'always',
    retry: false,
    mutationFn: ({ debtId, input }: { debtId: string; input: Partial<DebtInput> }) => runFinancialRequest(session, useMocks, (token) =>
      useMocks ? updateMockDebt(debtId, input) : updateDebt(debtId, input, token)),
    onSuccess: (_data, variables) => invalidate(variables.debtId),
  });
  const remove = useMutation({
    mutationKey: [...queryKey, 'remove'],
    networkMode: 'always',
    retry: false,
    mutationFn: (debtId: string) => runFinancialRequest(session, useMocks, async (token) => {
      if (useMocks) deleteMockDebt(debtId);
      else await deleteDebt(debtId, token);
    }),
    onSuccess: (_data, debtId) => invalidate(debtId),
  });
  const repay = useMutation({
    mutationKey: [...queryKey, 'repay'],
    networkMode: 'always',
    retry: false,
    mutationFn: (input: { debtId: string; amountPence: number; repaymentDate: string; description: string | null }) => runFinancialRequest(session, useMocks, (token) =>
      useMocks ? addMockRepayment(input.debtId, input.amountPence, input.repaymentDate, input.description) : createRepayment(input.debtId, input.amountPence, input.repaymentDate, input.description, token)),
    onSuccess: (_data, variables) => invalidate(variables.debtId),
  });
  const removeRepayment = useMutation({
    mutationKey: [...queryKey, 'removeRepayment'],
    networkMode: 'always',
    retry: false,
    mutationFn: ({ debtId, repaymentId }: { debtId: string; repaymentId: string }) => runFinancialRequest(session, useMocks, async (token) => {
      if (useMocks) removeMockRepayment(debtId, repaymentId);
      else await deleteRepayment(debtId, repaymentId, token);
    }),
    onSuccess: (_data, variables) => invalidate(variables.debtId),
  });

  return { create, update, remove, repay, removeRepayment };
}