import DashboardScreen from '@/components/dashboard/DashboardScreen';
import { useDashboardScreen } from '@/hooks/dashboard/useDashboardScreen';

export default function DashboardRoute() {
  const screen = useDashboardScreen();
  return <DashboardScreen {...screen} />;
}
