import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { palette } from '@/constants/theme';
import type { useOnboardingScreen } from '@/hooks/auth/useOnboardingScreen';

import { AuthField } from './AuthField';
import { AuthScaffold } from './AuthScaffold';
import { styles } from './OnboardingScreen.styles';

const BUCKETS = [
  { name: 'Needs (50%)', detail: 'Essentials, bills and groceries' },
  { name: 'Wants (20%)', detail: 'Dining, leisure and extras' },
  { name: 'Savings (20%)', detail: 'Emergency fund and goals' },
  { name: 'Debt (10%)', detail: 'Repayments above minimums' },
] as const;

export default function OnboardingScreen({ displayName, setDisplayName, error, setError, submitting, handleContinue }: ReturnType<typeof useOnboardingScreen>) {
  return (
    <AuthScaffold
      title="Set up your budget"
      subtitle="Tell us what to call you. Your initial currency is set to GBP (£)."
    >
      <AuthField
        label="Display name"
        value={displayName}
        onChangeText={(text) => {
          setDisplayName(text);
          setError(null);
        }}
        placeholder="e.g. Alex"
        autoCapitalize="words"
        error={error}
        editable={!submitting}
      />

      <View style={styles.currencyRow}>
        <Text style={styles.currencyLabel}>Currency</Text>
        <Text style={styles.currencyValue}>GBP (£)</Text>
      </View>

      <View style={styles.buckets}>
        <Text style={styles.bucketsTitle}>ZEAL uses four simple buckets</Text>
        {BUCKETS.map((bucket) => (
          <View key={bucket.name} style={styles.bucketRow}>
            <Text style={styles.bucketName}>{bucket.name}</Text>
            <Text style={styles.bucketDetail}>{bucket.detail}</Text>
          </View>
        ))}
        <Text style={styles.bucketsNote}>
          You can customise these percentages anytime inside Budget.
        </Text>
      </View>

      <Pressable
        onPress={() => void handleContinue()}
        disabled={submitting}
        accessibilityRole="button"
        accessibilityLabel="Continue to budget setup"
        accessibilityState={{ disabled: submitting, busy: submitting }}
        style={({ pressed }) => [
          styles.primaryButton,
          submitting ? styles.buttonDisabled : null,
          pressed && !submitting ? styles.primaryButtonPressed : null,
        ]}
      >
        {submitting ? (
          <ActivityIndicator color={palette.surface} />
        ) : (
          <Text style={styles.primaryButtonText}>Continue to Budget</Text>
        )}
      </Pressable>
    </AuthScaffold>
  );

}
