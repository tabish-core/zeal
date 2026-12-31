import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { InfoCard, ScreenContainer } from '@/components/ScreenContainer';
import { TransactionEntryModal } from '@/components/TransactionEntryModal';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { useDashboardBudgetQuery } from '@/hooks/useDashboardBudgetQuery';
import { formatGbp } from '@/services/moneyFormat';
import { useRefreshTransactionTotals } from '@/hooks/useRefreshTransactionTotals';
import { createTransaction, writeTransaction, type CreateTransactionInput } from '@/services/transactionsApi';
import { useTransactionsQuery } from '@/hooks/useTransactionsQuery';
import { calendarDateMonth, getCurrentUkMonth, shiftMonth, formatMonthLabel, todayUkDate } from '@/services/date';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';

export default function HomeScreen() {
  const session = useAppSelector(selectFinancialSession);
  const refreshTransactionTotals = useRefreshTransactionTotals();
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
    await writeTransaction(session, (token) => createTransaction(input, token));
    await refreshTransactionTotals();
  };

  return (
    <ScreenContainer title="Overview" subtitle={formatMonthLabel(month)}>
      <View style={styles.monthRow}>
        <Pressable onPress={() => setMonth((prev) => shiftMonth(prev, -1))} style={styles.smallButton}>
          <Text style={styles.smallButtonText}>Previous</Text>
        </Pressable>
        <Text style={styles.monthLabel}>{formatMonthLabel(month)}</Text>
        <Pressable onPress={() => setMonth((prev) => shiftMonth(prev, 1))} style={styles.smallButton}>
          <Text style={styles.smallButtonText}>Next</Text>
        </Pressable>
      </View>

      {budgetQuery.isLoading ? (
        <View style={styles.skeletonCard}>
          <View style={[styles.skeletonLine, styles.skeletonAmount]} />
          <View style={styles.skeletonRow}>
            <View style={[styles.skeletonLine, { flex: 1 }]} />
            <View style={[styles.skeletonLine, { flex: 1 }]} />
          </View>
          <View style={styles.skeletonRow}>
            <View style={[styles.skeletonLine, { flex: 1 }]} />
            <View style={[styles.skeletonLine, { flex: 1 }]} />
          </View>
        </View>
      ) : budgetQuery.isError ? (
        <InfoCard title="Could not load budget" description="Try again.">
          <Pressable onPress={() => void budgetQuery.refetch()} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Retry</Text>
          </Pressable>
        </InfoCard>
      ) : budget && !budget.hasBudget ? (
        <InfoCard
          title={`No budget for ${formatMonthLabel(month)}`}
          description="Set up income and bucket percentages for this month to see planned versus actual spending."
        >
          <Pressable onPress={() => router.push('/budget')} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Set up budget</Text>
          </Pressable>
        </InfoCard>
      ) : budget ? (
        <>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Monthly income</Text>
            <Text style={styles.summaryAmount}>{formatGbp(budget.totalIncomePence as any)}</Text>
            <View style={styles.summaryGrid}>
              <View style={styles.summaryStat}>
                <Text style={styles.statLabel}>Spent</Text>
                <Text style={styles.statValue}>{formatGbp(budget.totalSpentPence as any)}</Text>
              </View>
              <View style={styles.summaryStat}>
                <Text style={styles.statLabel}>Remaining</Text>
                <Text style={styles.statValue}>{formatGbp(budget.remainingPence as any)}</Text>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Buckets</Text>
            {budget.bucketSummaries.map((b: any) => (
                <View key={b.bucket} style={styles.bucketRow}>
                  <View style={styles.bucketMain}>
                    <Text style={styles.bucketName}>{b.bucket}</Text>
                    <Text style={styles.bucketMeta}>{b.percentage}% · planned {formatGbp(b.plannedPence as any)}</Text>
                  </View>
                  <View style={styles.bucketAmounts}>
                    <Text style={styles.bucketAmount}>{formatGbp(b.spentPence as any)}</Text>
                    <Text style={styles.bucketRemaining}>left {formatGbp(b.remainingPence as any)}</Text>
                  </View>
                </View>
              ))}
          </View>
        </>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent transactions</Text>
          <Pressable onPress={() => { setTransactionDate(todayUkDate()); setModalVisible(true); }} style={styles.linkButton}>
            <Text style={styles.linkButtonText}>Add</Text>
          </Pressable>
        </View>
        {transactionsQuery.isError ? (
          <InfoCard title="Could not load transactions" description="Check your connection and try again from the Activity tab." />
        ) : transactionsQuery.isLoading ? null : recent.length === 0 ? (
          <InfoCard title="No transactions yet" description="Add a transaction to see activity here." />
        ) : (
          recent.map((item) => (
            <View key={item.id} style={styles.transactionRow}>
              <View style={styles.transactionMain}>
                <Text style={styles.transactionTitle}>{item.description}</Text>
                <Text style={styles.transactionMeta}>{item.transactionDate}{item.bucket ? ` · ${item.bucket}` : ''}</Text>
              </View>
              <Text style={[styles.transactionAmount, { color: item.amountPence < 0 ? palette.success : palette.textPrimary }]}>
                {formatGbp(item.amountPence as any)}
              </Text>
            </View>
          ))
        )}
      </View>

      <Pressable onPress={() => setModalVisible(true)} style={styles.primaryButton}>
        <Text style={styles.primaryButtonText}>Add transaction</Text>
      </Pressable>

      <TransactionEntryModal
        visible={modalVisible}
        mode="create"
        dateInput={transactionDate}
        onDateChange={setTransactionDate}
        subPots={transactionBudget.data?.subPots ?? []}
        initial={null}
        onClose={() => setModalVisible(false)}
        onSubmit={handleCreate}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  smallButton: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radii.button, borderWidth: borderWidth.default, borderColor: palette.border, backgroundColor: palette.surface },
  smallButtonText: { ...typography.caption, color: palette.textPrimary },
  monthLabel: { ...typography.sectionTitle, color: palette.textPrimary },
  summaryCard: { backgroundColor: palette.surface, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.card, padding: spacing.lg, gap: spacing.sm },
  summaryLabel: { ...typography.label, color: palette.textSecondary },
  summaryAmount: { ...typography.display, color: palette.textPrimary },
  summaryGrid: { flexDirection: 'row', gap: spacing.md, borderTopWidth: borderWidth.default, borderTopColor: palette.border, paddingTop: spacing.md },
  summaryStat: { flex: 1, gap: 2 },
  statLabel: { ...typography.caption, color: palette.textSecondary },
  statValue: { ...typography.sectionTitle, color: palette.textPrimary },
  section: { gap: spacing.sm },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { ...typography.sectionTitle, color: palette.textPrimary },
  bucketRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: borderWidth.default, borderBottomColor: palette.border },
  bucketMain: { flex: 1, gap: 2 },
  bucketName: { ...typography.body, fontWeight: '600', color: palette.textPrimary, textTransform: 'capitalize' },
  bucketMeta: { ...typography.caption, color: palette.textSecondary },
  bucketAmounts: { alignItems: 'flex-end', gap: 2 },
  bucketAmount: { ...typography.body, fontWeight: '600', color: palette.textPrimary },
  bucketRemaining: { ...typography.caption, color: palette.textSecondary },
  transactionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: borderWidth.default, borderBottomColor: palette.border },
  transactionMain: { flex: 1, gap: 2 },
  transactionTitle: { ...typography.body, fontWeight: '600', color: palette.textPrimary },
  transactionMeta: { ...typography.caption, color: palette.textSecondary },
  transactionAmount: { ...typography.body, fontWeight: '600', color: palette.textPrimary },
  linkButton: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  linkButtonText: { ...typography.label, color: palette.primary },
  skeletonCard: { backgroundColor: palette.surface, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.card, padding: spacing.lg, gap: spacing.md },
  skeletonRow: { flexDirection: 'row', gap: spacing.md },
  skeletonLine: { height: 16, borderRadius: radii.tag, backgroundColor: palette.surfaceSubtle },
  skeletonAmount: { height: 34, width: '60%' },
  primaryButton: { backgroundColor: palette.primary, borderRadius: radii.button, minHeight: touchTarget.android, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  primaryButtonText: { ...typography.body, fontWeight: '600', color: palette.surface },
});
