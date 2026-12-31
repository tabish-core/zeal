import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { useAppSelector } from '@/store/hooks';

import { AuthScaffold } from './AuthScaffold';
import { styles } from './WelcomeScreen.styles';

export default function WelcomeScreen() {
  const configMissing = useAppSelector((state) => state.auth.configMissing);

  return (
    <AuthScaffold
      title="Calm, clear monthly budgeting"
      subtitle="Organise your take-home pay across Needs, Wants, Savings and Debt in GBP."
      footer={
        <Pressable
          onPress={() => router.push('/calculator')}
          accessibilityRole="button"
          accessibilityLabel="Open Budget Split Calculator without an account"
          style={styles.calcLink}
        >
          <Text style={styles.calcLinkText}>Try the Budget Calculator without an account</Text>
        </Pressable>
      }
    >
      {configMissing ? (
        <View style={styles.notice} accessibilityRole="alert">
          <Text style={styles.noticeText}>
            Supabase environment variables are not configured in this build. You can still use the
            standalone calculator below.
          </Text>
        </View>
      ) : null}

      <View style={styles.highlights}>
        <Text style={styles.highlightItem}>• Split income cleanly into four simple buckets</Text>
        <Text style={styles.highlightItem}>• Track planned amounts in exact integer pence</Text>
        <Text style={styles.highlightItem}>• Built for UK personal and household budgets</Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => router.push('/(auth)/sign-up')}
          accessibilityRole="button"
          accessibilityLabel="Create an account"
          style={({ pressed }) => [
            styles.primaryButton,
            pressed ? styles.primaryButtonPressed : null,
          ]}
        >
          <Text style={styles.primaryButtonText}>Create account</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/(auth)/sign-in')}
          accessibilityRole="button"
          accessibilityLabel="Sign in to your account"
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed ? styles.secondaryButtonPressed : null,
          ]}
        >
          <Text style={styles.secondaryButtonText}>Sign in</Text>
        </Pressable>
      </View>
    </AuthScaffold>
  );
}
