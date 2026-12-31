import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ScreenContainer } from '@/components/ScreenContainer';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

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

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.label,
    color: palette.textSecondary,
    textTransform: 'uppercase',
  },
  actionCard: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.sm,
    minHeight: touchTarget.android,
  },
  actionCardPressed: {
    backgroundColor: palette.surfaceSubtle,
  },
  actionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  actionTitle: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  actionDescription: {
    ...typography.body,
    color: palette.textSecondary,
  },
  activeBadge: {
    backgroundColor: palette.successSubtle,
    borderRadius: radii.badge,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  activeBadgeText: {
    ...typography.caption,
    color: palette.success,
  },
});

