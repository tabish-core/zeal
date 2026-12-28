import { useLocalSearchParams } from 'expo-router';

import { GoalDetailScreen } from '@/components/GoalDetailScreen';

export default function GoalDetailRoute() {
  const { goalId } = useLocalSearchParams<{ goalId: string }>();
  return <GoalDetailScreen goalId={goalId} />;
}
