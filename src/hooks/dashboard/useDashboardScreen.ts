import { useState } from 'react';

import { useDashboardBudgetQuery } from '@/hooks/dashboard/useDashboardBudgetQuery';
import { useTransactionMutation } from '@/hooks/transactions/useTransactionMutation';
import type { CreateTransactionInput } from '@/services/transactions/transactionsService';
import { useTransactionsQuery } from '@/hooks/transactions/useTransactionsQuery';
import { calendarDateMonth, getCurrentUkMonth, todayUkDate } from '@/utils/date';

export function useDashboardScreen() {

  const transactionMutation = useTransactionMutation();
  const [month, setMonth] = useState(getCurrentUkMonth());
  const [modalVisible, setModalVisible] = useState(false);

  const [transactionDate, setTransactionDate] = useState(todayUkDate);
  const transactionMonth = calendarDateMonth(transactionDate);
  const budgetQuery = useDashboardBudgetQuery(month);
  const transactionBudget = useDashboardBudgetQuery(
    transactionMonth ?? '', modalVisible && transactionMonth !== null,
  );

  const transactionsQuery = useTransactionsQuery({ month: month as any, limit: 5 });

  const budget = budgetQuery.data;
  const recent = transactionsQuery.data?.items ?? [];

  const handleCreate = async (input: CreateTransactionInput) => {
    await transactionMutation.save({ kind: 'create', input });
  };
  return { transactionMutation, month, setMonth, modalVisible, setModalVisible, transactionDate, setTransactionDate, budgetQuery, transactionBudget, transactionsQuery, budget, recent, handleCreate };
}
