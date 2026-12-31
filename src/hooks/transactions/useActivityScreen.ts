import { useState } from 'react';

import { useTransactionMutation } from '@/hooks/transactions/useTransactionMutation';
import type { CreateTransactionInput, TransactionFilters, TransactionItem } from '@/services/transactions/transactionsService';
import { useDashboardBudgetQuery } from '@/hooks/dashboard/useDashboardBudgetQuery';
import { useTransactionsInfiniteQuery } from '@/hooks/transactions/useTransactionsInfiniteQuery';
import { calendarDateMonth, getCurrentUkMonth, todayUkDate } from '@/utils/date';

export function useActivityScreen() {

  const transactionMutation = useTransactionMutation();
  const [month, setMonth] = useState<string | undefined>(getCurrentUkMonth());
  const [search, setSearch] = useState('');
  const [bucketFilter, setBucketFilter] = useState<TransactionFilters['bucket']>(undefined);
  const [modalVisible, setModalVisible] = useState(false);
  const [transactionDate, setTransactionDate] = useState(todayUkDate);
  const [editing, setEditing] = useState<TransactionItem | null>(null);

  const filters = {
    month: month as any,
    search: search || undefined,
    bucket: bucketFilter,
    limit: 20,
  };
  const query = useTransactionsInfiniteQuery(filters);
  const transactionMonth = calendarDateMonth(transactionDate);
  const budgetQuery = useDashboardBudgetQuery(transactionMonth ?? '', modalVisible && transactionMonth !== null);
  const openTransaction = (item: TransactionItem | null) => {
    setEditing(item);
    setTransactionDate(item?.transactionDate ?? todayUkDate());
    setModalVisible(true);
  };
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  const handleCreate = async (input: CreateTransactionInput) => {
    await transactionMutation.save({ kind: 'create', input });
  };

  const handleUpdate = async (input: CreateTransactionInput) => {
    if (!editing) return;
    await transactionMutation.save({ kind: 'update', previous: editing, input });
  };

  const handleDelete = async () => {
    if (!editing) return;
    await transactionMutation.save({ kind: 'delete', previous: editing });
  };
  return { transactionMutation, month, setMonth, search, setSearch, bucketFilter, setBucketFilter, modalVisible, setModalVisible, transactionDate, setTransactionDate, editing, setEditing, filters, query, budgetQuery, openTransaction, items, handleCreate, handleUpdate, handleDelete };
}
