import { Tabs } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { Platform, StyleSheet, Text, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { borderWidth, palette, typography } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';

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

  const tabBarStyle = {
    backgroundColor: palette.surface,
    borderTopWidth: borderWidth.default,
    borderTopColor: palette.border,
    paddingTop: 6,
    paddingBottom: bottomPadding,
    minHeight: 56 + bottomPadding,
  };

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: palette.surface,
          borderBottomWidth: borderWidth.default,
          borderBottomColor: palette.border,
        },
        headerTitleStyle: {
          ...typography.sectionTitle,
          color: palette.textPrimary,
        },
        headerTintColor: palette.primary,
        headerShadowVisible: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textSecondary,
        tabBarStyle,
        tabBarLabelStyle: {
          ...typography.caption,
          fontWeight: '500',
        },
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
          tabBarStyle: isAuthenticated ? tabBarStyle : { display: 'none' },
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
          tabBarStyle: { display: 'none' },
        }}
      />
      <Tabs.Screen
        name="onboarding"
        options={{
          href: null,
          headerShown: false,
          tabBarStyle: { display: 'none' },
        }}
      />
      <Tabs.Screen name="explore" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  fallbackIcon: {
    fontSize: 20,
    lineHeight: 22,
  },
});
