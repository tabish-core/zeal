import { Tabs } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { Platform, Text, type ColorValue } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { palette } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';

import { styles } from './AppTabs.styles';

interface TabIconProps {
  name: SFSymbol;
  fallback: string;
  color: ColorValue;
}

function TabIcon({ name, fallback, color }: TabIconProps) {
  if (Platform.OS === 'ios') {
    return <SymbolView name={name} tintColor={color} size={22} weight="medium" />;
  }
  return <Text style={[styles.fallbackIcon, { color }]}>{fallback}</Text>;
}

export default function AppTabs() {
  const insets = useSafeAreaInsets();
  const isAuthenticated = useAppSelector((state) => state.auth.status === 'authenticated');
  const bottomPadding = Math.max(insets.bottom, 8);

  const tabBarStyle = [styles.tabBar, {
    paddingBottom: bottomPadding,
    minHeight: 56 + bottomPadding,
  }];

  return (
    <Tabs
      screenOptions={{
        headerStyle: styles.header,
        headerTitleStyle: styles.headerTitle,
        headerTintColor: palette.primary,
        headerShadowVisible: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textSecondary,
        tabBarStyle,
        tabBarLabelStyle: styles.tabBarLabel,
        animation: 'none',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerTitle: 'ZEAL',
          tabBarAccessibilityLabel: 'Home tab',
          tabBarIcon: ({ color }) => <TabIcon name="house" fallback="⌂" color={color} />,
        }}
      />
      <Tabs.Screen
        name="budget"
        options={{
          title: 'Budget',
          headerTitle: 'Budget',
          tabBarAccessibilityLabel: 'Budget tab',
          tabBarIcon: ({ color }) => <TabIcon name="chart.pie" fallback="◔" color={color} />,
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: 'Activity',
          headerTitle: 'Activity',
          tabBarAccessibilityLabel: 'Activity tab',
          tabBarIcon: ({ color }) => <TabIcon name="list.bullet" fallback="≡" color={color} />,
        }}
      />
      <Tabs.Screen
        name="tools"
        options={{
          title: 'Tools',
          headerTitle: 'Tools',
          tabBarAccessibilityLabel: 'Tools tab',
          tabBarIcon: ({ color }) => (
            <TabIcon name="square.grid.2x2" fallback="⊞" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          headerTitle: 'Settings',
          tabBarAccessibilityLabel: 'Settings tab',
          tabBarIcon: ({ color }) => <TabIcon name="gearshape" fallback="⚙" color={color} />,
        }}
      />
      <Tabs.Screen
        name="calculator"
        options={{
          href: null,
          headerTitle: 'Budget Split Calculator',
          tabBarStyle: isAuthenticated ? tabBarStyle : styles.hiddenTabBar,
        }}
      />
      <Tabs.Screen name="goals" options={{ href: null, headerTitle: 'Savings goals' }} />
      <Tabs.Screen name="goal/[goalId]" options={{ href: null, headerTitle: 'Goal details' }} />
      <Tabs.Screen name="debts" options={{ href: null, headerTitle: 'Debts' }} />
      <Tabs.Screen name="debt/[debtId]" options={{ href: null, headerTitle: 'Debt details' }} />
      <Tabs.Screen
        name="(auth)"
        options={{
          href: null,
          headerShown: false,
          tabBarStyle: styles.hiddenTabBar,
        }}
      />
      <Tabs.Screen
        name="onboarding"
        options={{
          href: null,
          headerShown: false,
          tabBarStyle: styles.hiddenTabBar,
        }}
      />
    </Tabs>
  );
}
