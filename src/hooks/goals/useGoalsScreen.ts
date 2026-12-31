import { useState } from 'react';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGoalsQuery } from '@/hooks/goals/useGoalsQuery';
import { useGoalMutations } from '@/hooks/goals/useGoalMutations';
import type { Goal, GoalInput } from '@/services/goals/goalsService';

export function useGoalsScreen() {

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
  return { insets, query, actions, formVisible, setFormVisible, editing, setEditing, deleting, setDeleting, submit, formError };
}
