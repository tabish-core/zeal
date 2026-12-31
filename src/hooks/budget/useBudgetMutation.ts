import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as api from '@/services/budget/budgetApiService';
import { getPublicConfig } from '@/services/config/env';
import { invalidateBudgetMonth } from '@/services/query/financialInvalidation';
import { financialQueryKey } from '@/services/query/financialQueryKey';
import { assertFinancialSession, runFinancialRequest } from '@/services/auth/sessionService';
import { selectFinancialSession } from '@/store/authSlice';
import * as draft from '@/store/budgetSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import type { BudgetPercentages, IncomeEntry, SubPot, YearMonth } from '@/types/budget.types';

type BudgetWrite =
  | { kind: 'split'; percentages: BudgetPercentages }
  | { kind: 'createIncome' | 'updateIncome'; entry: IncomeEntry }
  | { kind: 'deleteIncome'; id: string }
  | { kind: 'createSubPot' | 'updateSubPot'; pot: SubPot }
  | { kind: 'deleteSubPot'; id: string };

export function useBudgetMutation() {
  const client = useQueryClient();
  const dispatch = useAppDispatch();
  const session = useAppSelector(selectFinancialSession);
  const { useMocks } = getPublicConfig();
  const mutationKey = financialQueryKey(session, useMocks, 'budget-write');
  const mutation = useMutation({
    mutationKey,
    networkMode: 'always',
    retry: false,
    mutationFn: ({ month, write }: { month: YearMonth; write: BudgetWrite }) => runFinancialRequest(session, useMocks, async (token) => {
      if (useMocks) {
        // This is the existing local mock workspace, never a copy of API records.
        switch (write.kind) {
          case 'split': dispatch(draft.setPercentages(write.percentages)); break;
          case 'createIncome': dispatch(draft.addIncomeEntry(write.entry)); break;
          case 'updateIncome': dispatch(draft.updateIncomeEntry(write.entry)); break;
          case 'deleteIncome': dispatch(draft.removeIncomeEntry(write.id)); break;
          case 'createSubPot': dispatch(draft.addSubPot(write.pot)); break;
          case 'updateSubPot': dispatch(draft.updateSubPot(write.pot)); break;
          case 'deleteSubPot': dispatch(draft.removeSubPot(write.id)); break;
        }
        return;
      }
      switch (write.kind) {
        case 'split': await api.saveBudgetSplitRemote(month, write.percentages, token); break;
        case 'createIncome': await api.createIncomeEntryRemote(month, { id: write.entry.id, label: write.entry.label, type: write.entry.type, amountPence: write.entry.amount }, token); break;
        case 'updateIncome': await api.updateIncomeEntryRemote(month, write.entry.id, { label: write.entry.label, type: write.entry.type, amountPence: write.entry.amount }, token); break;
        case 'deleteIncome': await api.deleteIncomeEntryRemote(month, write.id, token); break;
        case 'createSubPot': await api.createSubPotRemote(month, { bucket: write.pot.bucket, name: write.pot.name, plannedAmountPence: write.pot.plannedAmount }, token); break;
        case 'updateSubPot': await api.updateSubPotRemote(month, write.pot.id, { bucket: write.pot.bucket, name: write.pot.name, plannedAmountPence: write.pot.plannedAmount }, token); break;
        case 'deleteSubPot': await api.deleteSubPotRemote(month, write.id, token); break;
      }
    }),
    onSuccess: async (_data, { month }) => {
      if (!useMocks) await invalidateBudgetMonth(client, session, useMocks, month);
    },
  });

  const save = async (month: YearMonth, write: BudgetWrite) => {
    assertFinancialSession(session);
    // Query cache state changes synchronously, including two taps in one render.
    if (client.isMutating({ mutationKey })) throw new Error('A budget change is already being saved.');
    await mutation.mutateAsync({ month, write });
    assertFinancialSession(session);
  };

  return { ...mutation, save };
}