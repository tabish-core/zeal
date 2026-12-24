/**
 * ZEAL Design System Tokens
 * Source of truth: docs/DESIGN.md
 *
 * Legacy starter exports (`Colors`, `Fonts`, `Spacing`, `BottomTabInset`,
 * `MaxContentWidth`) are preserved temporarily so the initial Expo scaffold
 * continues to typecheck cleanly until starter screens are replaced.
 */

import '@/global.css';

import { Platform } from 'react-native';

/**
 * Light-first ZEAL color palette from docs/DESIGN.md §3.
 */
export const palette = {
  // Surfaces
  background: '#F6F8FA',
  surface: '#FFFFFF',
  surfaceSubtle: '#EEF2F5',
  border: '#E3E9ED',

  // Text
  textPrimary: '#14212B',
  textSecondary: '#586672',

  // Brand (use sparingly for primary actions and highlights)
  primary: '#176B66',
  primaryPressed: '#105650',

  // Semantic
  success: '#21845A',
  successSubtle: '#E9F5EF',
  warning: '#A96812',
  warningSubtle: '#FDF4E7',
  danger: '#C34444',
  dangerSubtle: '#FBECEC',
} as const;

export type PaletteColor = keyof typeof palette;

export type FontWeightToken = '400' | '500' | '600' | '700';

export interface TypographyToken {
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly fontWeight: FontWeightToken;
}

/**
 * Typography scale from docs/DESIGN.md §4.
 * System sans-serif; apply `tabularNums` to all currency values and aligned columns.
 */
export const typography = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
  screenTitle: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  sectionTitle: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400' },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
} as const satisfies Record<string, TypographyToken>;

export type TypographyVariant = keyof typeof typography;

/**
 * Tabular numeral font variant for currency amounts and aligned columns.
 */
export const tabularNums = {
  fontVariant: ['tabular-nums'] as const,
} as const;

/**
 * 4pt spacing scale from docs/DESIGN.md §2.
 * Screen horizontal gutters: 16px (`lg`) or 20px (`xl`).
 */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export type SpacingKey = keyof typeof spacing;

/**
 * Corner radii from docs/DESIGN.md §2.
 * No pill cards or pill buttons.
 */
export const radii = {
  card: 12,
  sheet: 12,
  button: 10,
  input: 10,
  badge: 6,
  tag: 6,
} as const;

export type RadiusKey = keyof typeof radii;

/**
 * Border widths from docs/DESIGN.md §3.
 */
export const borderWidth = {
  default: 1,
} as const;

/**
 * Minimum interactive touch target sizes from docs/DESIGN.md §8.
 */
export const touchTarget = {
  ios: 44,
  android: 48,
} as const;

export const zealTheme = {
  palette,
  typography,
  tabularNums,
  spacing,
  radii,
  borderWidth,
  touchTarget,
} as const;

export type ZealTheme = typeof zealTheme;

// ---------------------------------------------------------------------------
// Legacy Expo starter exports (keep until starter components are removed)
// ---------------------------------------------------------------------------

/** @deprecated Use `palette` for ZEAL screens and components. */
export const Colors = {
  light: {
    text: palette.textPrimary,
    background: palette.background,
    backgroundElement: palette.surfaceSubtle,
    backgroundSelected: palette.border,
    textSecondary: palette.textSecondary,
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;

/** @deprecated Use `PaletteColor` for ZEAL screens and components. */
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

/** @deprecated Use `spacing` for ZEAL screens and components. */
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
