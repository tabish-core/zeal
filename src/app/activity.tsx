import ActivityScreen from '@/components/transactions/ActivityScreen';
import { useActivityScreen } from '@/hooks/transactions/useActivityScreen';

export default function ActivityRoute() {
  const screen = useActivityScreen();
  return <ActivityScreen {...screen} />;
}
