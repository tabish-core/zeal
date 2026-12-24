import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { InfoCard, ScreenContainer } from '@/components/ScreenContainer';
import { palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export default function HomeScreen() {
  return (
    <ScreenContainer
      title="Overview"
      subtitle="Plan your monthly budget in GBP using clear, honest figures."
    >
      <InfoCard
        title="No budget saved yet"
        description="Your dashboard will show your monthly plan and spending once budgets and activity are connected. Start by exploring your split in the Budget calculator."
      >
        <Pressable
          onPress={() => router.push('/budget')}
          accessibilityRole="button"
          accessibilityLabel="Open Budget Split Calculator"
          style={({ pressed }) => [styles.primaryButton, pressed ? styles.primaryButtonPressed : null]}
        >
          <Text style={styles.primaryButtonText}>Open Budget Calculator</Text>
        </Pressable>
      </InfoCard>

      <InfoCard
        title="Activity"
        description="No transactions have been recorded yet."
        statusLabel="Empty"
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  primaryButton: {
    backgroundColor: palette.primary,
    borderRadius: radii.button,
    minHeight: touchTarget.android,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.xs,
  },
  primaryButtonPressed: {
    backgroundColor: palette.primaryPressed,
  },
  primaryButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: palette.surface,
  },
});
