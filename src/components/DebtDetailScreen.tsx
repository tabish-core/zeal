import { FlashList } from '@shopify/flash-list';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DebtFormModal } from '@/components/DebtFormModal';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { ApiError } from '@/services/apiClient';
import { formatGbp, parseGbpToPence } from '@/services/moneyFormat';
import { todayUkDate } from '@/services/date';
import type { DebtInput, Repayment } from '@/services/debtsApi';
import type { useDebtQuery } from '@/hooks/useDebtQuery';
import type { useDebtRepaymentsQuery } from '@/hooks/useDebtRepaymentsQuery';

function isOfflineError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 0
    || error instanceof TypeError
    || error instanceof Error && /network|fetch/i.test(error.message);
}

interface DebtDetailScreenProps {
  readonly debtId: string;
  readonly query: ReturnType<typeof useDebtQuery>;
  readonly extraRepaymentsQuery: ReturnType<typeof useDebtRepaymentsQuery>;
  readonly onUpdateDebt: (input: DebtInput) => Promise<void>;
  readonly onAddRepayment: (input: { amountPence: number; repaymentDate: string; description: string | null }) => Promise<void>;
  readonly onDeleteDebt: () => Promise<void>;
  readonly onDeleteRepayment: (repaymentId: string) => Promise<void>;
  readonly onBack: () => void;
  readonly onDebtDeleted: () => void;
  readonly updatePending: boolean;
  readonly repaymentPending: boolean;
  readonly deletePending: boolean;
  readonly updateError: string | null;
}

interface DeleteTarget { readonly kind: 'debt' | 'repayment'; readonly repayment?: Repayment }

export function DebtDetailScreen({ debtId, query, extraRepaymentsQuery, onUpdateDebt, onAddRepayment, onDeleteDebt, onDeleteRepayment, onBack, onDebtDeleted, updatePending, repaymentPending, deletePending, updateError }: DebtDetailScreenProps) {
  const insets = useSafeAreaInsets();
  const [amountInput, setAmountInput] = useState('');
  const [repaymentDate, setRepaymentDate] = useState(todayUkDate());
  const [description, setDescription] = useState('');
  const [editVisible, setEditVisible] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [repaymentError, setRepaymentError] = useState<string | null>(null);
  const debt = query.data;
  const repayments = [...(debt?.repayments ?? []), ...(extraRepaymentsQuery.data?.pages.flatMap((page) => page.items) ?? [])];

  const addRepayment = async () => {
    const parsed = parseGbpToPence(amountInput);
    if (!parsed.pence || parsed.pence <= 0) {
      setRepaymentError(parsed.error ?? 'Enter an amount greater than £0.00.');
      return;
    }
    const [year, month, day] = repaymentDate.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(repaymentDate) || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      setRepaymentError('Enter a valid repayment date as YYYY-MM-DD.');
      return;
    }
    setRepaymentError(null);
    try {
      await onAddRepayment({ amountPence: parsed.pence, repaymentDate, description: description.trim() || null });
      setAmountInput('');
      setDescription('');
    } catch {
      setRepaymentError('Could not record repayment. Check your connection and try again.');
    }
  };
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.kind === 'debt') {
        await onDeleteDebt();
        onDebtDeleted();
      } else if (deleteTarget.repayment) {
        await onDeleteRepayment(deleteTarget.repayment.id);
      }
      setDeleteTarget(null);
    } catch {
      setRepaymentError('Could not delete this item. Please try again.');
    }
  };

  const header = (
    <View style={styles.content}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to debts" style={styles.back}><Text style={styles.backText}>‹ Debts</Text></Pressable>
      {query.isError && debt ? <View style={styles.offline}><Text style={styles.offlineText}>{isOfflineError(query.error) ? 'Offline · saved debt details are available.' : 'Could not refresh · showing saved debt details.'}</Text></View> : null}
      {debt && query.isStale ? <Text style={styles.freshness}>Saved data · last refreshed {new Date(query.dataUpdatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text> : null}
      {debt ? <>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.title} accessibilityRole="header">{debt.name}</Text>
            <View style={styles.headerActions}>
              <Pressable onPress={() => setEditVisible(true)} accessibilityRole="button" accessibilityLabel="Edit debt" style={styles.textAction}><Text style={styles.actionText}>Edit</Text></Pressable>
              <Pressable onPress={() => setDeleteTarget({ kind: 'debt' })} accessibilityRole="button" accessibilityLabel="Delete debt" style={styles.textAction}><Text style={styles.deleteText}>Delete</Text></Pressable>
            </View>
          </View>
          <Text style={styles.label}>Outstanding balance</Text>
          <Text style={styles.outstanding}>{formatGbp(debt.outstandingBalancePence as never)}</Text>
          <Text style={styles.body}>Original amount · {formatGbp(debt.originalAmountPence as never)}</Text>
          <View accessible accessibilityRole="progressbar" accessibilityLabel={`${debt.name} repayment progress`} accessibilityValue={{ min: 0, max: 100, now: debt.percentageRepaid }} style={styles.track}><View style={[styles.fill, { width: `${debt.percentageRepaid}%` }]} /></View>
          <Text style={styles.progress}>{debt.percentageRepaid}% repaid · {formatGbp(debt.repaidAmountPence as never)}</Text>
          <Text style={styles.body}>{debt.dueDate ? `Due date · ${debt.dueDate}` : 'No due date set'}</Text>
          {debt.notes ? <Text style={styles.body}>{debt.notes}</Text> : null}
        </View>
        <View style={styles.card}>
          <Text style={styles.sectionTitle} accessibilityRole="header">Record a repayment</Text>
          <Text style={styles.label}>Amount in GBP</Text>
          <TextInput accessibilityLabel="Repayment amount in pounds" value={amountInput} onChangeText={setAmountInput} keyboardType="decimal-pad" style={styles.input} />
          <Text style={styles.label}>Repayment date</Text>
          <TextInput accessibilityLabel="Repayment date, year month day" value={repaymentDate} onChangeText={setRepaymentDate} placeholder="YYYY-MM-DD" style={styles.input} />
          <Text style={styles.label}>Description (optional)</Text>
          <TextInput accessibilityLabel="Optional repayment description" value={description} onChangeText={setDescription} maxLength={160} style={styles.input} />
          {repaymentError ? <Text accessibilityRole="alert" style={styles.error}>{repaymentError}</Text> : null}
          <Pressable onPress={() => void addRepayment()} disabled={repaymentPending} accessibilityRole="button" accessibilityLabel="Record repayment" accessibilityState={{ disabled: repaymentPending }} style={[styles.primary, repaymentPending ? styles.disabled : null]}><Text style={styles.primaryText}>{repaymentPending ? 'Saving…' : 'Add repayment'}</Text></Pressable>
        </View>
        <Text style={styles.sectionTitle} accessibilityRole="header">Repayment history</Text>
        {debt.repaymentCount === 0 ? <Text style={styles.body}>No repayments recorded yet.</Text> : null}
      </> : null}
      {query.isError && !debt ? <View style={styles.card}><Text style={styles.sectionTitle}>{query.error instanceof ApiError && query.error.status === 404 ? 'Debt not found' : 'Debt couldn’t load'}</Text><Text style={styles.body}>{query.error instanceof ApiError && query.error.status === 404 ? 'This debt may have been deleted.' : 'Check your connection and try again.'}</Text><Pressable onPress={() => void query.refetch()} accessibilityRole="button" accessibilityLabel="Retry loading debt" style={styles.secondary}><Text style={styles.secondaryText}>Try again</Text></Pressable></View> : null}
    </View>
  );

  if (query.isPending) return <View style={[styles.screen, { paddingTop: insets.top + spacing.lg }]}><View style={styles.content}><View style={styles.skeleton} /><View style={styles.skeleton} /></View></View>;

  const canLoadMore = debt ? repayments.length < debt.repaymentCount : false;
  return <View style={styles.screen}>
    <FlashList
      data={repayments}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <View style={styles.repaymentRow}>
        <View style={styles.repaymentInfo}>
          <Text style={styles.repaymentAmount}>{formatGbp(item.amountPence as never)}</Text>
          <Text style={styles.body}>{item.repaymentDate}{item.description ? ` · ${item.description}` : ''}</Text>
        </View>
        <Pressable onPress={() => setDeleteTarget({ kind: 'repayment', repayment: item })} accessibilityRole="button" accessibilityLabel={`Remove repayment of ${formatGbp(item.amountPence as never)}`} style={styles.textAction}><Text style={styles.deleteText}>Remove</Text></Pressable>
      </View>}
      ListHeaderComponent={header}
      ListFooterComponent={canLoadMore ? <Pressable onPress={() => void extraRepaymentsQuery.fetchNextPage()} disabled={extraRepaymentsQuery.isFetchingNextPage} accessibilityRole="button" accessibilityLabel="Load more repayment history" accessibilityState={{ disabled: extraRepaymentsQuery.isFetchingNextPage }} style={styles.loadMore}><Text style={styles.actionText}>{extraRepaymentsQuery.isFetchingNextPage ? 'Loading…' : 'Load more repayments'}</Text></Pressable> : null}
      contentContainerStyle={{ paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xxxl, paddingHorizontal: spacing.lg }}
    />
    {debt && editVisible ? <DebtFormModal key={debt.id} debt={debt} saving={updatePending} error={updateError} onClose={() => setEditVisible(false)} onSubmit={async (input) => { try { await onUpdateDebt(input); setEditVisible(false); } catch { /* error displayed in form */ } }} /> : null}
    <ConfirmDialog visible={Boolean(deleteTarget)} title={deleteTarget?.kind === 'debt' ? 'Delete this debt?' : 'Remove this repayment?'} message={deleteTarget?.kind === 'debt' ? 'This will also remove its repayment history.' : 'The debt balance will be recalculated from the remaining repayments.'} confirmLabel={deleteTarget?.kind === 'debt' ? 'Delete debt' : 'Remove repayment'} busy={deletePending} onCancel={() => setDeleteTarget(null)} onConfirm={() => void confirmDelete()} />
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  content: { gap: spacing.md, width: '100%', maxWidth: 720, alignSelf: 'center', marginBottom: spacing.md },
  back: { minHeight: touchTarget.ios, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: spacing.sm },
  backText: { ...typography.label, color: palette.primary },
  title: { ...typography.screenTitle, color: palette.textPrimary, flex: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  headerActions: { flexDirection: 'row' },
  card: { backgroundColor: palette.surface, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.card, padding: spacing.lg, gap: spacing.md },
  label: { ...typography.label, color: palette.textSecondary },
  outstanding: { ...typography.display, color: palette.danger, fontVariant: ['tabular-nums'] },
  body: { ...typography.body, color: palette.textSecondary },
  track: { height: 12, borderRadius: radii.badge, overflow: 'hidden', backgroundColor: palette.dangerSubtle },
  fill: { height: 12, borderRadius: radii.badge, backgroundColor: palette.success },
  progress: { ...typography.label, color: palette.success },
  sectionTitle: { ...typography.sectionTitle, color: palette.textPrimary },
  input: { minHeight: touchTarget.ios, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.input, paddingHorizontal: spacing.md, color: palette.textPrimary },
  primary: { minHeight: touchTarget.ios, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radii.button, backgroundColor: palette.primary },
  primaryText: { ...typography.label, color: palette.surface },
  disabled: { opacity: 0.6 },
  error: { ...typography.label, color: palette.danger },
  repaymentRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm, backgroundColor: palette.surface, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.card, padding: spacing.lg, marginBottom: spacing.sm },
  repaymentInfo: { gap: spacing.xs, flex: 1 },
  repaymentAmount: { ...typography.label, color: palette.textPrimary, fontVariant: ['tabular-nums'] },
  textAction: { minHeight: touchTarget.ios, minWidth: touchTarget.ios, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.sm },
  actionText: { ...typography.label, color: palette.primary },
  deleteText: { ...typography.label, color: palette.danger },
  secondary: { minHeight: touchTarget.ios, alignSelf: 'flex-start', justifyContent: 'center', borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.button, paddingHorizontal: spacing.lg },
  secondaryText: { ...typography.label, color: palette.textPrimary },
  offline: { padding: spacing.md, borderRadius: radii.badge, backgroundColor: palette.warningSubtle },
  offlineText: { ...typography.label, color: palette.warning },
  freshness: { ...typography.caption, color: palette.textSecondary },
  skeleton: { height: 180, borderRadius: radii.card, backgroundColor: palette.surfaceSubtle, marginBottom: spacing.md },
  loadMore: { minHeight: touchTarget.ios, alignItems: 'center', justifyContent: 'center', marginVertical: spacing.md },
});
