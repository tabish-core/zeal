import { StyleSheet } from 'react-native';

import { borderWidth, palette, typography } from '@/constants/theme';

export const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: palette.surface,
    borderTopWidth: borderWidth.default,
    borderTopColor: palette.border,
    paddingTop: 6,
  },
  header: {
    backgroundColor: palette.surface,
    borderBottomWidth: borderWidth.default,
    borderBottomColor: palette.border,
  },
  headerTitle: {
    ...typography.sectionTitle,
    color: palette.textPrimary,
  },
  tabBarLabel: {
    ...typography.caption,
    fontWeight: '500',
  },
  hiddenTabBar: { display: 'none' },
  fallbackIcon: {
    fontSize: 20,
    lineHeight: 22,
  },
});
