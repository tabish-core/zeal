import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';

import { InfoCard, ScreenContainer } from '@/components/ScreenContainer';
import { TransactionEntryModal } from '@/components/TransactionEntryModal';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { BUCKET_ORDER } from '@/services/budgetService';
import { useRefreshTransactionTotals } from '@/hooks/useRefreshTransactionTotals';
import { createTransaction, deleteTransaction, updateTransaction, writeTransaction, type CreateTransactionInput, type TransactionFilters, type TransactionItem } from '@/services/transactionsApi';
import { useDashboardBudgetQuery } from '@/hooks/useDashboardBudgetQuery';
import { useTransactionsInfiniteQuery } from '@/hooks/useTransactionsInfiniteQuery';
import { formatGbp } from '@/services/moneyFormat';
import { calendarDateMonth, getCurrentUkMonth, shiftMonth, formatMonthLabel, todayUkDate } from '@/services/date';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';

export default function ActivityScreen() {
  const session = useAppSelector(selectFinancialSession);
  const refreshTransactionTotals = useRefreshTransactionTotals();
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
    await writeTransaction(session, (token) => createTransaction(input, token));
    await refreshTransactionTotals();
  };

  const handleUpdate = async (input: CreateTransactionInput) => {
    if (!editing) return;
    await writeTransaction(session, (token) => updateTransaction(editing.id, input, token));
    await refreshTransactionTotals();
  };

  const handleDelete = async () => {
    if (!editing) return;
    await writeTransaction(session, (token) => deleteTransaction(editing.id, token));
    await refreshTransactionTotals();
  };

  return (
    <ScreenContainer title="Activity" subtitle="Transactions and spending">
      <View style={styles.filters}>
        <View style={styles.monthRow}>
          <Pressable onPress={() => setMonth((prev) => (prev ? shiftMonth(prev, -1) : prev))} style={styles.smallButton}>
            <Text style={styles.smallButtonText}>Prev</Text>
          </Pressable>
          <Pressable onPress={() => setMonth(undefined)} style={styles.smallButton}>
            <Text style={styles.smallButtonText}>{month ? formatMonthLabel(month) : 'All months'}</Text>
          </Pressable>
          <Pressable onPress={() => setMonth((prev) => (prev ? shiftMonth(prev, 1) : prev))} style={styles.smallButton}>
            <Text style={styles.smallButtonText}>Next</Text>
          </Pressable>
          {month ? (
            <Pressable onPress={() => setMonth(undefined)} style={styles.smallButton}>
              <Text style={styles.smallButtonText}>All</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => setMonth(getCurrentUkMonth())} style={styles.smallButton}>
              <Text style={styles.smallButtonText}>This month</Text>
            </Pressable>
          )}
        </View>
        <TextInput value={search} onChangeText={setSearch} placeholder="Search transactions" style={styles.search} />
        <View style={styles.chips}>
          <Pressable onPress={() => setBucketFilter(undefined)} style={[styles.chip, !bucketFilter ? styles.chipSelected : null]}>
            <Text style={styles.chipText}>All</Text>
          </Pressable>
          <Pressable onPress={() => setBucketFilter('none')} style={[styles.chip, bucketFilter === 'none' ? styles.chipSelected : null]}>
            <Text style={styles.chipText}>Unassigned</Text>
          </Pressable>
          {BUCKET_ORDER.map((bucket) => (
            <Pressable key={bucket} onPress={() => setBucketFilter(bucket)} style={[styles.chip, bucketFilter === bucket ? styles.chipSelected : null]}>
              <Text style={styles.chipText}>{bucket}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {query.isLoading ? (
        <View style={styles.skeletonList}>
          {[0, 1, 2, 3].map((row) => (
            <View key={row} style={styles.skeletonRow}>
              <View style={styles.skeletonLine} />
              <View style={[styles.skeletonLine, { width: 72 }]} />
            </View>
          ))}
        </View>
      ) : query.isError ? (
        <InfoCard title="Could not load transactions" description="Try again.">
          <Pressable onPress={() => void query.refetch()} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Retry</Text>
          </Pressable>
        </InfoCard>
      ) : items.length === 0 ? (
        <InfoCard title="No transactions" description="Add your first transaction to start tracking spending.">
          <Pressable onPress={() => openTransaction(null)} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Add transaction</Text>
          </Pressable>
        </InfoCard>
      ) : (
        <FlashList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => openTransaction(item)}
              style={styles.row}
              accessibilityRole="button"
              accessibilityLabel={`Edit transaction ${item.description}`}
            >
              <View style={styles.rowMain}>
                <Text style={styles.rowTitle}>{item.description}</Text>
                <Text style={styles.rowMeta}>{item.transactionDate}{item.bucket ? ` · ${item.bucket}` : ''}</Text>
              </View>
              <Text style={[styles.rowAmount, { color: item.amountPence < 0 ? palette.success : palette.textPrimary }]}>
                {formatGbp(item.amountPence)}
              </Text>
            </Pressable>
          )}
          contentContainerStyle={styles.listContent}
          ListFooterComponent={
            query.hasNextPage ? (
              <Pressable onPress={() => void query.fetchNextPage()} style={styles.loadMore}>
                <Text style={styles.loadMoreText}>{query.isFetchingNextPage ? 'Loading…' : 'Load more'}</Text>
              </Pressable>
            ) : items.length > 0 ? (
              <Text style={styles.endText}>All caught up.</Text>
            ) : undefined
          }
        />
      )}

      <Pressable onPress={() => openTransaction(null)} style={styles.fab}>
        <Text style={styles.fabText}>Add transaction</Text>
      </Pressable>

      <TransactionEntryModal
        visible={modalVisible}
        mode={editing ? 'edit' : 'create'}
        dateInput={transactionDate}
        onDateChange={setTransactionDate}
        subPots={budgetQuery.data?.subPots ?? []}
        initial={editing}
        onClose={() => { setModalVisible(false); setEditing(null); }}
        onDelete={editing ? handleDelete : undefined}
        onSubmit={editing ? handleUpdate : handleCreate}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filters: { gap: spacing.md },
  monthRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  smallButton: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radii.button, borderWidth: borderWidth.default, borderColor: palette.border, backgroundColor: palette.surface },
  smallButtonText: { ...typography.caption, color: palette.textPrimary },
  search: { backgroundColor: palette.surfaceSubtle, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.input, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: touchTarget.ios, color: palette.textPrimary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.button, borderWidth: borderWidth.default, borderColor: palette.border, backgroundColor: palette.surfaceSubtle },
  chipSelected: { borderColor: palette.primary, backgroundColor: palette.surface },
  chipText: { ...typography.label, color: palette.textPrimary, textTransform: 'capitalize' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: borderWidth.default, borderBottomColor: palette.border },
  rowMain: { flex: 1, gap: 2 },
  rowTitle: { ...typography.body, fontWeight: '600', color: palette.textPrimary },
  rowMeta: { ...typography.caption, color: palette.textSecondary },
  rowAmount: { ...typography.sectionTitle },
  primaryButton: { backgroundColor: palette.primary, borderRadius: radii.button, minHeight: touchTarget.android, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  primaryButtonText: { ...typography.body, fontWeight: '600', color: palette.surface },
  loadMore: { alignItems: 'center', paddingVertical: spacing.md },
  loadMoreText: { ...typography.label, color: palette.primary },
  endText: { ...typography.caption, color: palette.textSecondary, textAlign: 'center', paddingVertical: spacing.md },
  fab: { backgroundColor: palette.primary, borderRadius: radii.button, minHeight: touchTarget.android, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg, marginTop: spacing.md },
  fabText: { ...typography.body, fontWeight: '600', color: palette.surface },
  skeletonList: { backgroundColor: palette.surface, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.card, padding: spacing.lg, gap: spacing.lg },
  skeletonRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  skeletonLine: { height: 16, flex: 1, maxWidth: '55%', borderRadius: radii.tag, backgroundColor: palette.surfaceSubtle },
  listContent: { paddingBottom: spacing.lg },
});
