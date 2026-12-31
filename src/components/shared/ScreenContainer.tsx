import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/constants/theme';

import { styles } from './ScreenContainer.styles';

export interface ScreenContainerProps {
  title?: string;
  subtitle?: string;
  children: ReactNode;
}

export function ScreenContainer({ title, subtitle, children }: ScreenContainerProps) {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: spacing.lg,
          paddingBottom: insets.bottom + spacing.xxxl,
          paddingLeft: Math.max(insets.left, spacing.lg),
          paddingRight: Math.max(insets.right, spacing.lg),
        },
      ]}
    >
      {title || subtitle ? (
        <View style={styles.header}>
          {title ? (
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
          ) : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      ) : null}
      {children}
    </ScrollView>
  );
}

export interface InfoCardProps {
  title: string;
  description: string;
  statusLabel?: string;
  children?: ReactNode;
}

export function InfoCard({ title, description, statusLabel, children }: InfoCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{title}</Text>
        {statusLabel ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{statusLabel}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.cardDescription}>{description}</Text>
      {children}
    </View>
  );
}
