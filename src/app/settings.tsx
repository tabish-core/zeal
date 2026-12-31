import SettingsScreen from '@/components/settings/SettingsScreen';
import { useSettingsScreen } from '@/hooks/settings/useSettingsScreen';

export default function SettingsRoute() {
  const screen = useSettingsScreen();
  return <SettingsScreen {...screen} />;
}
