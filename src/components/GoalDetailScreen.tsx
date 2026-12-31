import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { GoalFormModal } from '@/components/GoalFormModal';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { useGoalQuery } from '@/hooks/useGoalQuery';
import { useGoalMutations } from '@/hooks/useGoalMutations';
import { ApiError } from '@/services/apiClient';
import { formatGbp, parseGbpToPence } from '@/services/moneyFormat';
import { isFinancialSessionCurrent } from '@/services/session';
import type { GoalContribution } from '@/services/goalsApi';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';

interface DeleteTarget { readonly kind: 'goal' | 'contribution'; readonly contribution?: GoalContribution }

export function GoalDetailScreen({ goalId }: { goalId: string }) {
  const session = useAppSelector(selectFinancialSession);
  const insets = useSafeAreaInsets();
  const query = useGoalQuery(goalId);
  const actions = useGoalMutations();
  const [amountInput, setAmountInput] = useState('');
  const [formVisible, setFormVisible] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [contributionError, setContributionError] = useState<string | null>(null);
  const goal = query.data;

  const addContribution = async () => {
    const parsed = parseGbpToPence(amountInput);
    if (!parsed.pence || parsed.pence <= 0) {
      setContributionError(parsed.error ?? 'Enter an amount greater than £0.00.');
      return;
    }
    setContributionError(null);
    try {
      await actions.contribute.mutateAsync({ goalId, amountPence: parsed.pence });
      setAmountInput('');
    } catch {
      setContributionError('Could not record contribution. Check your connection and try again.');
    }
  };
  const deleteConfirmed = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.kind === 'goal') {
        await actions.remove.mutateAsync(goalId);
        setDeleteTarget(null);
        if (isFinancialSessionCurrent(session)) router.replace('/goals');
      } else if (deleteTarget.contribution) {
        await actions.removeContribution.mutateAsync({ goalId, contributionId: deleteTarget.contribution.id });
        setDeleteTarget(null);
      }
    } catch {
      setContributionError('Could not delete this item. Please try again.');
    }
  };

  const header = (
    <View style={styles.content}>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel="Back to goals" style={styles.back}><Text style={styles.backText}>‹ Goals</Text></Pressable>
      {query.isError && goal ? <View style={styles.offline}><Text style={styles.offlineText}>{query.error instanceof ApiError && query.error.status === 0 ? 'Offline · saved goal details are available.' : 'Could not refresh · showing saved goal details.'}</Text></View> : null}
      {goal && query.isStale ? <Text style={styles.freshness}>Saved data · last refreshed {new Date(query.dataUpdatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text> : null}
      {goal ? (
        <>
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.title} accessibilityRole="header">{goal.name}</Text>
              <Pressable onPress={() => setFormVisible(true)} accessibilityRole="button" accessibilityLabel="Edit goal details" style={styles.smallAction}><Text style={styles.actionText}>Edit</Text></Pressable>
              <Pressable onPress={() => setDeleteTarget({ kind: 'goal' })} accessibilityRole="button" accessibilityLabel="Delete goal" style={styles.smallAction}><Text style={styles.deleteText}>Delete</Text></Pressable>
            </View>
            <Text style={styles.label}>Saved</Text>
            <Text style={styles.saved}>{formatGbp(goal.savedAmountPence as never)}</Text>
            <Text style={styles.body}>of {formatGbp(goal.targetAmountPence as never)} · target date {goal.targetDate}</Text>
            <View accessible accessibilityRole="progressbar" accessibilityLabel={`${goal.name} progress`} accessibilityValue={{ min: 0, max: 100, now: goal.percentageComplete }} style={styles.track}>
              <View style={[styles.fill, { width: `${goal.percentageComplete}%` }]} />
            </View>
            <Text style={styles.progressText}>{goal.percentageComplete}% complete</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.sectionTitle} accessibilityRole="header">Add a contribution</Text>
            <Text style={styles.label}>Amount in GBP</Text>
            <View style={styles.contributionRow}>
              <TextInput accessibilityLabel="Contribution amount in pounds" value={amountInput} onChangeText={setAmountInput} keyboardType="decimal-pad" style={styles.input} />
              <Pressable onPress={() => void addContribution()} disabled={actions.contribute.isPending} accessibilityRole="button" accessibilityLabel="Record contribution" accessibilityState={{ disabled: actions.contribute.isPending }} style={[styles.primary, actions.contribute.isPending ? styles.disabled : null]}>
                <Text style={styles.primaryText}>{actions.contribute.isPending ? 'Saving…' : 'Add'}</Text>
              </Pressable>
            </View>
            {contributionError ? <Text accessibilityRole="alert" style={styles.error}>{contributionError}</Text> : null}
            {actions.contribute.isError ? <Text accessibilityRole="alert" style={styles.error}>Contribution could not be saved. No offline changes were queued.</Text> : null}
          </View>
          <Text style={styles.sectionTitle} accessibilityRole="header">Contribution history</Text>
          {goal.contributions.length === 0 ? <Text style={styles.body}>No contributions yet. Add one when you put money towards this goal.</Text> : null}
        </>
      ) : null}
      {query.isError && !goal ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{query.error instanceof ApiError && query.error.status === 404 ? 'Goal not found' : 'Goal couldn’t load'}</Text>
          <Text style={styles.body}>{query.error instanceof ApiError && query.error.status === 404 ? 'This goal may have been deleted.' : 'Check your connection and try again.'}</Text>
          <Pressable onPress={() => void query.refetch()} accessibilityRole="button" accessibilityLabel="Retry loading goal" style={styles.secondary}><Text style={styles.secondaryText}>Try again</Text></Pressable>
        </View>
      ) : null}
    </View>
  );

  if (query.isPending) return <View style={[styles.screen, { paddingTop: insets.top + spacing.lg }]}><View style={styles.content}><View style={styles.skeleton} /><View style={styles.skeleton} /></View></View>;

  return (
    <View style={styles.screen}>
      <FlashList
        data={goal?.contributions ?? []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <View style={styles.contributionItem}>
          <View style={styles.contributionInfo}>
            <Text style={styles.contributionAmount}>{formatGbp(item.amountPence as never)}</Text>
            <Text style={styles.body}>{new Date(item.createdAt).toLocaleDateString()}</Text>
          </View>
          <Pressable onPress={() => setDeleteTarget({ kind: 'contribution', contribution: item })} accessibilityRole="button" accessibilityLabel={`Remove contribution ${formatGbp(item.amountPence as never)}`} style={styles.smallAction}><Text style={styles.deleteText}>Remove</Text></Pressable>
        </View>}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xxxl, paddingHorizontal: spacing.lg, gap: spacing.md }}
      />
      {goal && formVisible ? <GoalFormModal key={goal.id} visible goal={goal} saving={actions.update.isPending} error={actions.update.error instanceof Error ? actions.update.error.message : null} onClose={() => setFormVisible(false)} onSubmit={async (input) => { try { await actions.update.mutateAsync({ goalId, input }); setFormVisible(false); } catch { /* error displayed in form */ } }} /> : null}
      <ConfirmDialog visible={Boolean(deleteTarget)} title={deleteTarget?.kind === 'goal' ? 'Delete this goal?' : 'Remove this contribution?'} message={deleteTarget?.kind === 'goal' ? 'This will also remove its contribution history.' : 'This contribution will be removed from the goal progress.'} confirmLabel={deleteTarget?.kind === 'goal' ? 'Delete goal' : 'Remove contribution'} busy={actions.remove.isPending || actions.removeContribution.isPending} onCancel={() => setDeleteTarget(null)} onConfirm={() => void deleteConfirmed()} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  content: { gap: spacing.md, width: '100%', maxWidth: 720, alignSelf: 'center' },
  back: { minHeight: touchTarget.ios, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: spacing.sm },
  backText: { ...typography.label, color: palette.primary },
  title: { ...typography.screenTitle, color: palette.textPrimary, flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  card: { backgroundColor: palette.surface, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.card, padding: spacing.lg, gap: spacing.md },
  label: { ...typography.label, color: palette.textSecondary },
  saved: { ...typography.display, color: palette.textPrimary, fontVariant: ['tabular-nums'] },
  body: { ...typography.body, color: palette.textSecondary },
  track: { height: 12, borderRadius: radii.badge, overflow: 'hidden', backgroundColor: palette.surfaceSubtle },
  fill: { height: 12, borderRadius: radii.badge, backgroundColor: palette.primary },
  progressText: { ...typography.label, color: palette.primary },
  sectionTitle: { ...typography.sectionTitle, color: palette.textPrimary },
  contributionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: { flex: 1, minHeight: touchTarget.ios, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.input, paddingHorizontal: spacing.md, color: palette.textPrimary },
  primary: { minHeight: touchTarget.ios, minWidth: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radii.button, backgroundColor: palette.primary },
  primaryText: { ...typography.label, color: palette.surface },
  disabled: { opacity: 0.6 },
  error: { ...typography.label, color: palette.danger },
  contributionItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', backgroundColor: palette.surface, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.card, padding: spacing.lg, marginBottom: spacing.sm },
  contributionInfo: { gap: spacing.xs },
  contributionAmount: { ...typography.label, color: palette.textPrimary, fontVariant: ['tabular-nums'] },
  smallAction: { minHeight: touchTarget.ios, minWidth: touchTarget.ios, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.sm },
  actionText: { ...typography.label, color: palette.primary },
  deleteText: { ...typography.label, color: palette.danger },
  secondary: { minHeight: touchTarget.ios, alignSelf: 'flex-start', justifyContent: 'center', borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.button, paddingHorizontal: spacing.lg },
  secondaryText: { ...typography.label, color: palette.textPrimary },
  offline: { padding: spacing.md, borderRadius: radii.badge, backgroundColor: palette.warningSubtle },
  offlineText: { ...typography.label, color: palette.warning },
  freshness: { ...typography.caption, color: palette.textSecondary },
  skeleton: { height: 180, borderRadius: radii.card, backgroundColor: palette.surfaceSubtle, marginBottom: spacing.md },
});
