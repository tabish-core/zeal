import { useMutation, useQueryClient } from '@tanstack/react-query';
import { calendarDateMonth } from '@/utils/date';
import { getPublicConfig } from '@/services/config/env';
import { invalidateTransactionMonths } from '@/services/query/financialInvalidation';
import { financialQueryKey } from '@/services/query/financialQueryKey';
import { assertFinancialSession } from '@/services/auth/sessionService';
import { createTransaction, deleteTransaction, updateTransaction, writeTransaction, type CreateTransactionInput, type TransactionItem } from '@/services/transactions/transactionsService';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';

type TransactionWrite =
  | { kind: 'create'; input: CreateTransactionInput }
  | { kind: 'update'; previous: TransactionItem; input: CreateTransactionInput }
  | { kind: 'delete'; previous: TransactionItem };

export function useTransactionMutation() {
  const client = useQueryClient();
  const session = useAppSelector(selectFinancialSession);
  const { useMocks } = getPublicConfig();
  const mutationKey = financialQueryKey(session, useMocks, 'transaction-write');
  const mutation = useMutation({
    mutationKey,
    networkMode: 'always',
    retry: false,
    mutationFn: (write: TransactionWrite) => writeTransaction<TransactionItem | undefined>(session, (token) => {
      switch (write.kind) {
        case 'create': return createTransaction(write.input, token);
        case 'update': return updateTransaction(write.previous.id, write.input, token);
        case 'delete': return deleteTransaction(write.previous.id, token).then(() => undefined);
      }
    }),
    onSuccess: async (result, write) => {
      const months = new Set<string>();
      if (write.kind !== 'create') months.add(write.previous.month);
      if (write.kind !== 'delete') {
        const month = calendarDateMonth(write.input.transactionDate);
        if (month) months.add(month);
      }
      if (result) months.add(result.month);
      await invalidateTransactionMonths(client, session, useMocks, [...months]);
    },
  });

  const save = async (write: TransactionWrite) => {
    assertFinancialSession(session);
    if (client.isMutating({ mutationKey })) throw new Error('A transaction change is already being saved.');
    await mutation.mutateAsync(write);
    assertFinancialSession(session);
  };
  return { ...mutation, save };
}