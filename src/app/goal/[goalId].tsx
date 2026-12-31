import { useLocalSearchParams } from 'expo-router';

import { useGoalDetailScreen } from '@/hooks/goals/useGoalDetailScreen';
import { GoalDetailScreen } from '@/components/goals/GoalDetailScreen';

export default function GoalDetailRoute() {
  const { goalId } = useLocalSearchParams<{ goalId: string }>();
  return <GoalDetailScreen goalId={goalId} {...useGoalDetailScreen({ goalId })} />;
}
