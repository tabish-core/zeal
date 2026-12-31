import { GoalsScreen } from '@/components/goals/GoalsScreen';
import { useGoalsScreen } from '@/hooks/goals/useGoalsScreen';

export default function GoalsRoute() {
  const screen = useGoalsScreen();
  return <GoalsScreen {...screen} />;
}
