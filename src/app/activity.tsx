import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { InfoCard, ScreenContainer } from '@/components/ScreenContainer';
import { palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export default function ActivityScreen() {
  return (
    <ScreenContainer
      title="Activity"
      subtitle="Track income and spending against your monthly plan."
    >
      <InfoCard
        title="No transactions yet"
        description="You have not added any transactions. Transaction logging is not active in this build; you can plan your monthly allocations in Budget."
        statusLabel="Empty"
      >
        <Pressable
          onPress={() => router.push('/budget')}
          accessibilityRole="button"
          accessibilityLabel="Go to Budget calculator"
          style={({ pressed }) => [styles.button, pressed ? styles.buttonPressed : null]}
        >
          <Text style={styles.buttonText}>Go to Budget</Text>
        </Pressable>
      </InfoCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: palette.primary,
    borderRadius: radii.button,
    minHeight: touchTarget.android,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.xs,
  },
  buttonPressed: {
    backgroundColor: palette.primaryPressed,
  },
  buttonText: {
    ...typography.body,
    fontWeight: '600',
    color: palette.surface,
  },
});

