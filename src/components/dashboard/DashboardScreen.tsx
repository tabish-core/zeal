import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';

import { InfoCard, ScreenContainer } from '@/components/shared/ScreenContainer';
import { TransactionEntryModal } from '@/components/transactions/TransactionEntryModal';
import { palette } from '@/constants/theme';
import { formatGbp } from '@/utils/moneyFormat';
import { shiftMonth, formatMonthLabel, todayUkDate } from '@/utils/date';
import type { useDashboardScreen } from '@/hooks/dashboard/useDashboardScreen';

import { styles } from './DashboardScreen.styles';

export default function DashboardScreen({ transactionMutation, month, setMonth, modalVisible, setModalVisible, transactionDate, setTransactionDate, budgetQuery, transactionBudget, transactionsQuery, budget, recent, handleCreate }: ReturnType<typeof useDashboardScreen>) {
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
            <View style={[styles.skeletonLine, styles.fixedFlex]} />
            <View style={[styles.skeletonLine, styles.fixedFlex]} />
          </View>
          <View style={styles.skeletonRow}>
            <View style={[styles.skeletonLine, styles.fixedFlex]} />
            <View style={[styles.skeletonLine, styles.fixedFlex]} />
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
            {budget.bucketSummaries.map((b) => (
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
                {formatGbp(item.amountPence)}
              </Text>
            </View>
          ))
        )}
      </View>

      <Pressable onPress={() => setModalVisible(true)} style={styles.primaryButton}>
        <Text style={styles.primaryButtonText}>Add transaction</Text>
      </Pressable>

      <TransactionEntryModal
        saving={transactionMutation.isPending}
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
