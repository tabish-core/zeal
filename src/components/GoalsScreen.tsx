import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { GoalFormModal } from '@/components/GoalFormModal';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { useGoalsQuery } from '@/hooks/useGoalsQuery';
import { useGoalMutations } from '@/hooks/useGoalMutations';
import { ApiError } from '@/services/apiClient';
import { formatGbp } from '@/services/moneyFormat';
import type { Goal, GoalInput } from '@/services/goalsApi';

function GoalCard({ goal, onOpen, onEdit, onDelete }: { goal: Goal; onOpen: () => void; onEdit: () => void; onDelete: () => void }) {
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`Open ${goal.name} goal, ${goal.percentageComplete} percent complete`} style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}>
      <View style={styles.row}>
        <Text style={styles.goalName}>{goal.name}</Text>
        <Text style={styles.percent}>{goal.percentageComplete}%</Text>
      </View>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={`${goal.name} progress`} accessibilityValue={{ min: 0, max: 100, now: goal.percentageComplete }} style={styles.track}>
        <View style={[styles.fill, { width: `${goal.percentageComplete}%` }]} />
      </View>
      <View style={styles.row}>
        <Text style={styles.amount}>{formatGbp(goal.savedAmountPence as never)} saved</Text>
        <Text style={styles.amount}>of {formatGbp(goal.targetAmountPence as never)}</Text>
      </View>
      <Text style={styles.date}>Target date · {goal.targetDate}</Text>
      <View style={styles.cardActions}>
        <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={`Edit ${goal.name}`} style={styles.textAction}><Text style={styles.actionText}>Edit</Text></Pressable>
        <Pressable onPress={onDelete} accessibilityRole="button" accessibilityLabel={`Delete ${goal.name}`} style={styles.textAction}><Text style={styles.deleteText}>Delete</Text></Pressable>
      </View>
    </Pressable>
  );
}

export function GoalsScreen() {
  const insets = useSafeAreaInsets();
  const query = useGoalsQuery();
  const actions = useGoalMutations();
  const [formVisible, setFormVisible] = useState(false);
  const [editing, setEditing] = useState<Goal | undefined>();
  const [deleting, setDeleting] = useState<Goal | undefined>();

  const submit = async (input: GoalInput) => {
    try {
      if (editing) await actions.update.mutateAsync({ goalId: editing.id, input });
      else await actions.create.mutateAsync(input);
      setFormVisible(false);
      setEditing(undefined);
    } catch {
      // Mutation error is rendered in the form.
    }
  };
  const formError = actions.create.error ?? actions.update.error;

  const header = (
    <View style={styles.content}>
      <View style={styles.headingRow}>
        <View style={styles.headingText}>
          <Text style={styles.title} accessibilityRole="header">Savings goals</Text>
          <Text style={styles.subtitle}>Small steps make meaningful progress.</Text>
        </View>
        <Pressable onPress={() => { setEditing(undefined); setFormVisible(true); }} accessibilityRole="button" accessibilityLabel="Create a savings goal" style={styles.primaryButton}>
          <Text style={styles.primaryText}>Create goal</Text>
        </Pressable>
      </View>
      {query.isError && query.data ? (
        <View style={styles.offlineBanner} accessibilityRole="alert">
          <Text style={styles.offlineText}>{query.error instanceof ApiError && query.error.status === 0 ? 'Offline · saved goals are available to view.' : 'Could not refresh · showing saved goals.'}</Text>
        </View>
      ) : null}
      {query.data && query.isStale ? <Text style={styles.freshness}>Saved data · last refreshed {new Date(query.dataUpdatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text> : null}
      {actions.remove.isError ? <Text accessibilityRole="alert" style={styles.deleteError}>Could not delete the goal. Please try again.</Text> : null}
      {query.isError && !query.data ? (
        <View style={styles.stateCard}>
          <Text style={styles.stateTitle}>Goals couldn’t load</Text>
          <Text style={styles.stateText}>Check your connection and try again.</Text>
          <Pressable onPress={() => void query.refetch()} accessibilityRole="button" accessibilityLabel="Retry loading goals" style={styles.secondaryButton}><Text style={styles.secondaryText}>Try again</Text></Pressable>
        </View>
      ) : null}
      {!query.isError && query.data?.length === 0 ? (
        <View style={styles.stateCard}>
          <Text style={styles.stateTitle}>Start with one thing you’re saving for</Text>
          <Text style={styles.stateText}>Set a target and date, then add contributions as you go.</Text>
          <Pressable onPress={() => { setEditing(undefined); setFormVisible(true); }} accessibilityRole="button" accessibilityLabel="Create your first savings goal" style={styles.primaryButton}><Text style={styles.primaryText}>Create your first goal</Text></Pressable>
        </View>
      ) : null}
    </View>
  );

  if (query.isPending) {
    return <View style={[styles.screen, { paddingTop: insets.top + spacing.lg }]}><View style={styles.content}><Text style={styles.title} accessibilityRole="header">Savings goals</Text><View style={styles.skeleton} /><View style={styles.skeleton} /></View></View>;
  }

  return (
    <View style={styles.screen}>
      <FlashList
        data={query.data ?? []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <GoalCard goal={item} onOpen={() => router.push({ pathname: '/goal/[goalId]', params: { goalId: item.id } })} onEdit={() => { setEditing(item); setFormVisible(true); }} onDelete={() => setDeleting(item)} />}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xxxl, paddingHorizontal: spacing.lg, gap: spacing.md }}
        ListEmptyComponent={query.isError ? null : <View />}
      />
      {formVisible ? <GoalFormModal key={editing?.id ?? 'new-goal'} visible goal={editing} saving={actions.create.isPending || actions.update.isPending} error={formError instanceof Error ? formError.message : null} onClose={() => { setFormVisible(false); setEditing(undefined); }} onSubmit={submit} /> : null}
      <ConfirmDialog visible={Boolean(deleting)} title="Delete this goal?" message="This will also remove its contribution history." confirmLabel="Delete goal" busy={actions.remove.isPending} onCancel={() => setDeleting(undefined)} onConfirm={() => { if (deleting) void actions.remove.mutateAsync(deleting.id).then(() => setDeleting(undefined)).catch(() => undefined); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  content: { gap: spacing.md, width: '100%', maxWidth: 760, alignSelf: 'center' },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.md },
  headingText: { flex: 1, minWidth: 180, gap: spacing.xs },
  title: { ...typography.screenTitle, color: palette.textPrimary },
  subtitle: { ...typography.body, color: palette.textSecondary },
  primaryButton: { minHeight: touchTarget.ios, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.lg, borderRadius: radii.button, backgroundColor: palette.primary },
  primaryText: { ...typography.label, color: palette.surface },
  card: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: borderWidth.default, borderRadius: radii.card, padding: spacing.lg, gap: spacing.md, marginBottom: spacing.md },
  pressed: { backgroundColor: palette.surfaceSubtle },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  goalName: { ...typography.sectionTitle, color: palette.textPrimary, flexShrink: 1 },
  percent: { ...typography.label, color: palette.primary, fontVariant: ['tabular-nums'] },
  track: { height: 10, borderRadius: radii.badge, overflow: 'hidden', backgroundColor: palette.surfaceSubtle },
  fill: { height: 10, borderRadius: radii.badge, backgroundColor: palette.primary },
  amount: { ...typography.label, color: palette.textPrimary, fontVariant: ['tabular-nums'] },
  date: { ...typography.caption, color: palette.textSecondary },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.md },
  textAction: { minHeight: touchTarget.ios, minWidth: touchTarget.ios, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.sm },
  actionText: { ...typography.label, color: palette.primary },
  deleteText: { ...typography.label, color: palette.danger },
  stateCard: { backgroundColor: palette.surface, borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.card, padding: spacing.xl, gap: spacing.md },
  stateTitle: { ...typography.sectionTitle, color: palette.textPrimary },
  stateText: { ...typography.body, color: palette.textSecondary },
  secondaryButton: { minHeight: touchTarget.ios, alignSelf: 'flex-start', justifyContent: 'center', borderWidth: borderWidth.default, borderColor: palette.border, borderRadius: radii.button, paddingHorizontal: spacing.lg },
  secondaryText: { ...typography.label, color: palette.textPrimary },
  offlineBanner: { padding: spacing.md, borderRadius: radii.badge, backgroundColor: palette.warningSubtle },
  offlineText: { ...typography.label, color: palette.warning },
  freshness: { ...typography.caption, color: palette.textSecondary },
  deleteError: { ...typography.label, color: palette.danger },
  skeleton: { height: 148, borderRadius: radii.card, backgroundColor: palette.surfaceSubtle, marginBottom: spacing.md },
});
