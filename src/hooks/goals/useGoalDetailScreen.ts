import { router } from 'expo-router';
import { useState } from 'react';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGoalQuery } from '@/hooks/goals/useGoalQuery';
import { useGoalMutations } from '@/hooks/goals/useGoalMutations';
import { parseGbpToPence } from '@/utils/moneyFormat';
import { isFinancialSessionCurrent } from '@/services/auth/sessionService';
import type { GoalContribution } from '@/services/goals/goalsService';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';

interface DeleteTarget { readonly kind: 'goal' | 'contribution'; readonly contribution?: GoalContribution }
export function useGoalDetailScreen({ goalId }: { goalId: string }) {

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
  return { insets, query, actions, amountInput, setAmountInput, formVisible, setFormVisible, deleteTarget, setDeleteTarget, contributionError, goal, addContribution, deleteConfirmed };
}
