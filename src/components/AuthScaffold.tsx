import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { borderWidth, palette, radii, spacing, touchTarget, typography } from '@/constants/theme';

export interface AuthScaffoldProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthScaffold({
  title,
  subtitle,
  showBack = false,
  children,
  footer,
}: AuthScaffoldProps) {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + spacing.xl,
          paddingBottom: insets.bottom + spacing.xxxl,
          paddingLeft: Math.max(insets.left, spacing.xl),
          paddingRight: Math.max(insets.right, spacing.xl),
        },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.inner}>
        <View style={styles.topRow}>
          <Text style={styles.wordmark}>ZEAL</Text>
          {showBack ? (
            <Pressable
              onPress={() => router.replace('/(auth)/welcome')}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={8}
              style={styles.backButton}
            >
              <Text style={styles.backText}>Back</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>

        <View style={styles.card}>{children}</View>

        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    gap: spacing.xl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wordmark: {
    ...typography.sectionTitle,
    color: palette.primary,
    letterSpacing: 1.5,
  },
  backButton: {
    minHeight: touchTarget.ios,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  backText: {
    ...typography.label,
    color: palette.textSecondary,
  },
  header: {
    gap: spacing.xs,
  },
  title: {
    ...typography.screenTitle,
    color: palette.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: palette.textSecondary,
  },
  card: {
    backgroundColor: palette.surface,
    borderWidth: borderWidth.default,
    borderColor: palette.border,
    borderRadius: radii.card,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  footer: {
    alignItems: 'center',
    gap: spacing.sm,
  },
});

