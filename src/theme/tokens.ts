/**
 * Spillit design tokens — source of truth is PLAN.md §12.
 * Keep identical in spillit-mobile, spillit-dashboard and spillit-web.
 *
 * Contrast rules (PLAN.md §12.2):
 * - text on a filled color (`primary`, `pink`, a result bar…) is never picked by hand: frontends
 *   choose `onDark` or `onLight`, whichever has the higher WCAG contrast with the fill.
 * - `accent` (lime) is a fill, not a text color on light backgrounds; colored text uses `highlight`
 *   or the `*Text` tokens, which reach AA (≥ 4.5:1) on `bg`, `surface`, `surfaceAlt` and their `*Soft`.
 */

export const palette = {
  dark: {
    bg: '#17141F',
    surface: '#221E2D',
    surfaceAlt: '#2C2739',
    border: '#3A3449',
    primary: '#8577CC',
    primaryDeep: '#6A5CB0',
    accent: '#B9CF78',
    onAccent: '#17141F',
    pink: '#D9849F',
    sky: '#77B0C7',
    sun: '#DDBB6E',
    danger: '#DB7A72',
    text: '#F1EEF5',
    textMuted: '#A7A0B8',
    onDark: '#FFFFFF',
    onLight: '#17141F',
    highlight: '#B9CF78',
    primarySoft: '#2E2942',
    accentSoft: '#2A2E24',
    pinkSoft: '#36252E',
    skySoft: '#1F2E37',
    sunSoft: '#352F24',
    primaryText: '#B2A9E2',
    accentText: '#C2D58C',
    pinkText: '#E6A5BA',
    skyText: '#9BC6D7',
    sunText: '#E4CB91',
  },
  light: {
    bg: '#F6F4F1',
    surface: '#FFFFFF',
    surfaceAlt: '#EFECE7',
    border: '#E2DDD5',
    primary: '#6E62AE',
    primaryDeep: '#594D96',
    accent: '#A9C066',
    onAccent: '#1F1C27',
    pink: '#C9728F',
    sky: '#5B98B3',
    sun: '#D4A848',
    danger: '#B4483F',
    text: '#221F2A',
    textMuted: '#655F72',
    onDark: '#FFFFFF',
    onLight: '#1F1C27',
    highlight: '#594D96',
    primarySoft: '#ECE9F5',
    accentSoft: '#EEF2E1',
    pinkSoft: '#F7E9EE',
    skySoft: '#E5EFF4',
    sunSoft: '#F7F0DE',
    primaryText: '#594D96',
    accentText: '#56662A',
    pinkText: '#9A3F5F',
    skyText: '#346A82',
    sunText: '#7A5A16',
  },
} as const;

export type ThemeName = keyof typeof palette;
export type ColorToken = keyof (typeof palette)['dark'];

/** Result bars, in rank order (1st place first). */
export const resultBarColors = [
  '#B9CF78', // lime
  '#D9849F', // pink
  '#77B0C7', // sky
  '#DDBB6E', // sun
  '#8577CC', // violet
  '#DB946B', // orange
  '#86C2A4', // mint
] as const;

export const radii = {
  card: 24,
  input: 16,
  pill: 999,
} as const;

export const fonts = {
  display: 'Bricolage Grotesque',
  body: 'Inter',
} as const;

export const sizes = {
  resultBarHeight: 48,
  /** Deprecated: question cards are no longer tilted (PLAN.md §12.4). Kept for compatibility. */
  questionCardTiltDeg: 0,
} as const;
