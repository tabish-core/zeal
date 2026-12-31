import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { ScreenContainer } from '@/components/shared/ScreenContainer';

import { styles } from './ToolsScreen.styles';

export default function ToolsScreen() {
  return (
    <ScreenContainer
      title="Tools"
      subtitle="Focused planners for budgeting, debt and savings."
    >
      <View style={styles.section}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Available
        </Text>
        <Pressable
          onPress={() => router.push('/calculator')}
          accessibilityRole="button"
          accessibilityLabel="Open Budget Split Calculator"
          style={({ pressed }) => [styles.actionCard, pressed ? styles.actionCardPressed : null]}
        >
          <View style={styles.actionHeader}>
            <Text style={styles.actionTitle}>Budget Split Calculator</Text>
            <View style={styles.activeBadge}>
              <Text style={styles.activeBadgeText}>Active</Text>
            </View>
          </View>
          <Text style={styles.actionDescription}>
            Split monthly take-home income across Needs, Wants, Savings and Debt.
          </Text>
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Available
        </Text>
        <Pressable
          onPress={() => router.push('/debts')}
          accessibilityRole="button"
          accessibilityLabel="Open Debts"
          style={({ pressed }) => [styles.actionCard, pressed ? styles.actionCardPressed : null]}
        >
          <View style={styles.actionHeader}>
            <Text style={styles.actionTitle}>Debts</Text>
            <View style={styles.activeBadge}><Text style={styles.activeBadgeText}>Available</Text></View>
          </View>
          <Text style={styles.actionDescription}>Track outstanding balances and record repayments.</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/goals')}
          accessibilityRole="button"
          accessibilityLabel="Open Savings Goals"
          style={({ pressed }) => [styles.actionCard, pressed ? styles.actionCardPressed : null]}
        >
          <View style={styles.actionHeader}>
            <Text style={styles.actionTitle}>Savings Goals</Text>
            <View style={styles.activeBadge}><Text style={styles.activeBadgeText}>Available</Text></View>
          </View>
          <Text style={styles.actionDescription}>Set a savings target, add contributions and track your progress.</Text>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}
