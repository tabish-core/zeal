import { FlashList } from '@shopify/flash-list';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DebtFormModal } from '@/components/DebtFormModal';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { ApiError } from '@/services/apiClient';
import { formatGbp } from '@/services/moneyFormat';
import type { Debt, DebtInput } from '@/services/debtsApi';
import type { useDebtsQuery } from '@/hooks/useDebtsQuery';

function isOfflineError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 0
    || error instanceof TypeError
    || error instanceof Error && /network|fetch/i.test(error.message);
}

interface DebtsScreenProps {
  readonly query: ReturnType<typeof useDebtsQuery>;
  readonly onOpenDebt: (debtId: string) => void;
  readonly onCreateDebt: (input: DebtInput) => Promise<void>;
  readonly onUpdateDebt: (debtId: string, input: DebtInput) => Promise<void>;
  readonly onDeleteDebt: (debtId: string) => Promise<void>;
  readonly createPending: boolean;
  readonly updatePending: boolean;
  readonly deletePending: boolean;
  readonly saveError: string | null;
  readonly deleteError: string | null;
}

function DebtCard({ debt, onOpen, onEdit, onDelete }: { debt: Debt; onOpen: () => void; onEdit: () => void; onDelete: () => void }) {
  return (
    <View style={styles.card}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`Open ${debt.name} debt, ${formatGbp(debt.outstandingBalancePence as never)} outstanding`} style={styles.openArea}>
        <View style={styles.cardHeader}>
          <Text style={styles.debtName}>{debt.name}</Text>
          <Text style={styles.outstanding}>{formatGbp(debt.outstandingBalancePence as never)}</Text>
        </View>
        <Text style={styles.outstandingLabel}>Outstanding</Text>
        <View accessible accessibilityRole="progressbar" accessibilityLabel={`${debt.name} repayment progress`} accessibilityValue={{ min: 0, max: 100, now: debt.percentageRepaid }} style={styles.track}>
          <View style={[styles.fill, { width: `${debt.percentageRepaid}%` }]} />
        </View>
        <View style={styles.amountRow}>
          <Text style={styles.repaid}>{formatGbp(debt.repaidAmountPence as never)} repaid</Text>
          <Text style={styles.original}>of {formatGbp(debt.originalAmountPence as never)}</Text>
        </View>
        <Text style={styles.progressText}>{debt.percentageRepaid}% repaid{debt.dueDate ? ` · Due ${debt.dueDate}` : ''}</Text>
      </Pressable>
      <View style={styles.cardActions}>
        <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={`Edit ${debt.name}`} style={styles.textAction}><Text style={styles.actionText}>Edit</Text></Pressable>
        <Pressable onPress={onDelete} accessibilityRole="button" accessibilityLabel={`Delete ${debt.name}`} style={styles.textAction}><Text style={styles.deleteText}>Delete</Text></Pressable>
      </View>
    </View>
  );
}

export function DebtsScreen({ query, onOpenDebt, onCreateDebt, onUpdateDebt, onDeleteDebt, createPending, updatePending, deletePending, saveError, deleteError }: DebtsScreenProps) {
  const insets = useSafeAreaInsets();
  const [formVisible, setFormVisible] = useState(false);
  const [editing, setEditing] = useState<Debt | undefined>();
  const [deleting, setDeleting] = useState<Debt | undefined>();
  const debts = query.data?.pages.flatMap((page) => page.items) ?? [];
  const totalOutstanding = query.data?.pages[0]?.totalOutstandingBalancePence ?? 0;

  const submit = async (input: DebtInput) => {
    try {
      if (editing) await onUpdateDebt(editing.id, input);
      else await onCreateDebt(input);
      setFormVisible(false);
      setEditing(undefined);
    } catch {
      // Mutation error is shown in the form.
    }
  };
  const header = (
    <View style={styles.content}>
      <View style={styles.headingRow}>
        <View style={styles.headingText}>
          <Text style={styles.title} accessibilityRole="header">Debts</Text>
          <Text style={styles.subtitle}>Track balances and the repayments you make.</Text>
        </View>
        <Pressable onPress={() => { setEditing(undefined); setFormVisible(true); }} accessibilityRole="button" accessibilityLabel="Add a debt" style={styles.primary}><Text style={styles.primaryText}>Add debt</Text></Pressable>
      </View>
      {query.isError && query.data ? <View style={styles.offline}><Text style={styles.offlineText}>{isOfflineError(query.error) ? 'Offline · saved debts are available to view.' : 'Could not refresh · showing saved debts.'}</Text></View> : null}
      {query.data && query.isStale ? <Text style={styles.freshness}>Saved data · last refreshed {new Date(query.dataUpdatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text> : null}
      {query.data ? <View style={styles.totalCard}><Text style={styles.totalLabel}>Total outstanding</Text><Text style={styles.totalAmount}>{formatGbp(totalOutstanding as never)}</Text></View> : null}
      {deleteError ? <Text accessibilityRole="alert" style={styles.error}>{deleteError}</Text> : null}
      {query.isError && !query.data ? <View style={styles.stateCard}><Text style={styles.stateTitle}>Debts couldn’t load</Text><Text style={styles.body}>Check your connection and try again.</Text><Pressable onPress={() => void query.refetch()} accessibilityRole="button" accessibilityLabel="Retry loading debts" style={styles.secondary}><Text style={styles.secondaryText}>Try again</Text></Pressable></View> : null}
      {!query.isError && query.data?.pages[0]?.total === 0 ? <View style={styles.stateCard}><Text style={styles.stateTitle}>Add a debt to start tracking</Text><Text style={styles.body}>Record what you owe and keep your repayment history in one place.</Text><Pressable onPress={() => { setEditing(undefined); setFormVisible(true); }} accessibilityRole="button" accessibilityLabel="Create your first debt" style={styles.primary}><Text style={styles.primaryText}>Add your first debt</Text></Pressable></View> : null}
    </View>
  );

  if (query.isPending) return <View style={[styles.screen, { paddingTop: insets.top + spacing.lg }]}><View style={styles.content}><Text style={styles.title} accessibilityRole="header">Debts</Text><View style={styles.skeletonTotal} /><View style={styles.skeletonCard} /><View style={styles.skeletonCard} /></View></View>;

  return (
    <View style={styles.screen}>
      <FlashList
        data={debts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <DebtCard debt={item} onOpen={() => onOpenDebt(item.id)} onEdit={() => { setEditing(item); setFormVisible(true); }} onDelete={() => setDeleting(item)} />}
        ListHeaderComponent={header}
        ListFooterComponent={query.hasNextPage ? <Pressable onPress={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage} accessibilityRole="button" accessibilityLabel="Load more debts" accessibilityState={{ disabled: query.isFetchingNextPage }} style={styles.more}><Text style={styles.actionText}>{query.isFetchingNextPage ? 'Loading…' : 'Load more debts'}</Text></Pressable> : null}
        contentContainerStyle={{ paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xxxl, paddingHorizontal: spacing.lg }}
        onEndReached={() => { if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage(); }}
        onEndReachedThreshold={0.4}
      />
      {formVisible ? <DebtFormModal key={editing?.id ?? 'new-debt'} debt={editing} saving={createPending || updatePending} error={saveError} onClose={() => { setFormVisible(false); setEditing(undefined); }} onSubmit={submit} /> : null}
      <ConfirmDialog visible={Boolean(deleting)} title="Delete this debt?" message="This will also remove its repayment history." confirmLabel="Delete debt" busy={deletePending} onCancel={() => setDeleting(undefined)} onConfirm={() => { if (deleting) void onDeleteDebt(deleting.id).then(() => setDeleting(undefined)).catch(() => undefined); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  content: { gap: spacing.md, width: '100%', maxWidth: 760, alignSelf: 'center', marginBottom: spacing.md },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.md },
  headingText: { flex: 1, minWidth: 180, gap: spacing.xs },
  title: { ...typography.screenTitle, color: palette.textPrimary },
  subtitle: { ...typography.body, color: palette.textSecondary },
  primary: { minHeight: touchTarget.ios, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.lg, borderRadius: radii.button, backgroundColor: palette.primary },
  primaryText: { ...typography.label, color: palette.surface },
  totalCard: { backgroundColor: palette.surface, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.card, padding: spacing.lg, gap: spacing.xs },
  totalLabel: { ...typography.label, color: palette.textSecondary },
  totalAmount: { ...typography.display, color: palette.textPrimary, fontVariant: ['tabular-nums'] },
  card: { backgroundColor: palette.surface, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.card, padding: spacing.lg, marginBottom: spacing.md, gap: spacing.sm },
  openArea: { gap: spacing.md },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: spacing.sm },
  debtName: { ...typography.sectionTitle, color: palette.textPrimary, flexShrink: 1 },
  outstanding: { ...typography.sectionTitle, color: palette.danger, fontVariant: ['tabular-nums'] },
  outstandingLabel: { ...typography.caption, color: palette.textSecondary, marginTop: -spacing.md },
  track: { height: 10, borderRadius: radii.badge, overflow: 'hidden', backgroundColor: palette.dangerSubtle },
  fill: { height: 10, borderRadius: radii.badge, backgroundColor: palette.success },
  amountRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm },
  repaid: { ...typography.label, color: palette.success, fontVariant: ['tabular-nums'] },
  original: { ...typography.label, color: palette.textSecondary, fontVariant: ['tabular-nums'] },
  progressText: { ...typography.caption, color: palette.textSecondary },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.md },
  textAction: { minHeight: touchTarget.ios, minWidth: touchTarget.ios, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.sm },
  actionText: { ...typography.label, color: palette.primary },
  deleteText: { ...typography.label, color: palette.danger },
  stateCard: { backgroundColor: palette.surface, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.card, padding: spacing.xl, gap: spacing.md },
  stateTitle: { ...typography.sectionTitle, color: palette.textPrimary },
  body: { ...typography.body, color: palette.textSecondary },
  secondary: { minHeight: touchTarget.ios, alignSelf: 'flex-start', justifyContent: 'center', borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.button, paddingHorizontal: spacing.lg },
  secondaryText: { ...typography.label, color: palette.textPrimary },
  error: { ...typography.label, color: palette.danger },
  offline: { padding: spacing.md, borderRadius: radii.badge, backgroundColor: palette.warningSubtle },
  offlineText: { ...typography.label, color: palette.warning },
  freshness: { ...typography.caption, color: palette.textSecondary },
  skeletonTotal: { height: 100, borderRadius: radii.card, backgroundColor: palette.surfaceSubtle },
  skeletonCard: { height: 168, borderRadius: radii.card, backgroundColor: palette.surfaceSubtle },
  more: { minHeight: touchTarget.ios, alignItems: 'center', justifyContent: 'center', marginVertical: spacing.md },
});
