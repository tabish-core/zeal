import { Pressable, Text, TextInput, View } from 'react-native';

import { FlashList } from '@shopify/flash-list';

import { InfoCard, ScreenContainer } from '@/components/shared/ScreenContainer';
import { palette } from '@/constants/theme';
import { BUCKET_ORDER } from '@/constants/budget';
import { formatGbp } from '@/utils/moneyFormat';
import { getCurrentUkMonth, shiftMonth, formatMonthLabel } from '@/utils/date';
import type { useActivityScreen } from '@/hooks/transactions/useActivityScreen';

import { TransactionEntryModal } from './TransactionEntryModal';
import { styles } from './ActivityScreen.styles';

export default function ActivityScreen({ transactionMutation, month, setMonth, search, setSearch, bucketFilter, setBucketFilter, modalVisible, setModalVisible, transactionDate, setTransactionDate, editing, setEditing, filters, query, budgetQuery, openTransaction, items, handleCreate, handleUpdate, handleDelete }: ReturnType<typeof useActivityScreen>) {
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
              <View style={[styles.skeletonLine, styles.fixedWidth]} />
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
        saving={transactionMutation.isPending}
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
