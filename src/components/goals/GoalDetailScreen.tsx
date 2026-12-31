import { router } from 'expo-router';
import { Pressable, Text, TextInput, View } from 'react-native';

import { FlashList } from '@shopify/flash-list';

import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { spacing } from '@/constants/theme';
import { ApiError } from '@/services/api/apiClient';
import { formatGbp } from '@/utils/moneyFormat';
import type { useGoalDetailScreen } from '@/hooks/goals/useGoalDetailScreen';

import { GoalFormModal } from './GoalFormModal';
import { styles } from './GoalDetailScreen.styles';

export function GoalDetailScreen({ insets, query, actions, amountInput, setAmountInput, formVisible, setFormVisible, deleteTarget, setDeleteTarget, contributionError, goal, addContribution, deleteConfirmed, goalId }: ReturnType<typeof useGoalDetailScreen> & { goalId: string }) {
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
