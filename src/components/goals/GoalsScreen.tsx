import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { FlashList } from '@shopify/flash-list';

import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { spacing } from '@/constants/theme';
import { ApiError } from '@/services/api/apiClient';
import { formatGbp } from '@/utils/moneyFormat';
import type { Goal } from '@/services/goals/goalsService';
import type { useGoalsScreen } from '@/hooks/goals/useGoalsScreen';

import { GoalFormModal } from './GoalFormModal';
import { styles } from './GoalsScreen.styles';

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

export function GoalsScreen({ insets, query, actions, formVisible, setFormVisible, editing, setEditing, deleting, setDeleting, submit, formError }: ReturnType<typeof useGoalsScreen>) {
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
