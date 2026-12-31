import { Pressable, Text, View } from 'react-native';

import { InfoCard, ScreenContainer } from '@/components/shared/ScreenContainer';
import type { useSettingsScreen } from '@/hooks/settings/useSettingsScreen';

import { styles } from './SettingsScreen.styles';

export default function SettingsScreen({ displayName, email, signingOut, handleConfirmSignOut }: ReturnType<typeof useSettingsScreen>) {
  return (
    <ScreenContainer
      title="Settings"
      subtitle="App defaults and account configuration."
    >
      <InfoCard
        title="Defaults"
        description="Default settings for new budgets.">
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
