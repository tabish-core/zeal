import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { InfoCard, ScreenContainer } from '@/components/ScreenContainer';
import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';
import { signOut } from '@/services/authService';
import { clearAuth } from '@/store/authSlice';
import { resetBudget } from '@/store/budgetSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

export default function SettingsScreen() {
  const dispatch = useAppDispatch();
  const { displayName, email } = useAppSelector((state) => state.auth);
  const [signingOut, setSigningOut] = useState(false);

  const performSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    const result = await signOut();
    setSigningOut(false);

    if (result.error) {
      Alert.alert('Sign out failed', result.error);
      return;
    }

    dispatch(clearAuth());
    dispatch(resetBudget());
    router.replace('/(auth)/welcome');
  };

  const handleConfirmSignOut = () => {
    Alert.alert('Sign out', 'Sign out of your ZEAL account on this device?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => void performSignOut(),
      },
    ]);
  };

  return (
    <ScreenContainer
      title="Settings"
      subtitle="App defaults and account configuration."
    >
      <InfoCard
        title="Defaults"
        description="Core calculation preferences for this build."
      >
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Currency</Text>
          <Text style={styles.rowValue}>GBP (£)</Text>
        </View>
        <View style={[styles.row, styles.rowBorder]}>
          <Text style={styles.rowLabel}>Default split</Text>
          <Text style={styles.rowValue}>50 / 20 / 20 / 10</Text>
        </View>
      </InfoCard>

      <InfoCard
        title="Account"
        description="Manage your signed-in session."
      >
        {displayName ? (
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Name</Text>
            <Text style={styles.rowValue}>{displayName}</Text>
          </View>
        ) : null}
        {email ? (
          <View style={[styles.row, displayName ? styles.rowBorder : null]}>
            <Text style={styles.rowLabel}>Email</Text>
            <Text style={styles.rowValue}>{email}</Text>
          </View>
        ) : null}

        <Pressable
          onPress={handleConfirmSignOut}
          disabled={signingOut}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          accessibilityState={{ disabled: signingOut, busy: signingOut }}
          style={({ pressed }) => [
            styles.signOutButton,
            pressed && !signingOut ? styles.signOutButtonPressed : null,
          ]}
        >
          <Text style={styles.signOutText}>
            {signingOut ? 'Signing out…' : 'Sign out'}
          </Text>
        </Pressable>
      </InfoCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  rowBorder: {
    borderTopWidth: borderWidth.default,
    borderTopColor: palette.border,
  },
  rowLabel: {
    ...typography.body,
    color: palette.textSecondary,
  },
  rowValue: {
    ...typography.body,
    fontWeight: '600',
    color: palette.textPrimary,
    flexShrink: 1,
    textAlign: 'right',
  },
  signOutButton: {
    marginTop: spacing.md,
    borderWidth: borderWidth.default,
    borderColor: palette.danger,
    backgroundColor: palette.surface,
    borderRadius: radii.button,
    minHeight: touchTarget.android,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  signOutButtonPressed: {
    backgroundColor: palette.dangerSubtle,
  },
  signOutText: {
    ...typography.body,
    fontWeight: '600',
    color: palette.danger,
  },
});
