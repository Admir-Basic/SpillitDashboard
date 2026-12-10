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
    bg: '#120D24',
    surface: '#1E1638',
    surfaceAlt: '#2A2050',
    border: '#382C6B',
    primary: '#7B5CFF',
    primaryDeep: '#5B3BE6',
    accent: '#C8FF3D',
    onAccent: '#120D24',
    pink: '#FF4FA3',
    sky: '#3DD6FF',
    sun: '#FFC93D',
    danger: '#FF5C5C',
    text: '#F5F2FF',
    textMuted: '#A99DD3',
    onDark: '#FFFFFF',
    onLight: '#120D24',
    highlight: '#C8FF3D',
    primarySoft: '#2F2361',
    accentSoft: '#2B3523',
    pinkSoft: '#40193F',
    skySoft: '#173550',
    sunSoft: '#3D3127',
    primaryText: '#AE9BFF',
    accentText: '#C8FF3D',
    pinkText: '#FF7DBA',
    skyText: '#6FE0FF',
    sunText: '#FFD465',
  },
  light: {
    bg: '#F4F1FB',
    surface: '#FFFFFF',
    surfaceAlt: '#EFEBF8',
    border: '#E2DBF2',
    primary: '#6B4BF0',
    primaryDeep: '#5233D6',
    accent: '#9BD400',
    onAccent: '#120D24',
    pink: '#F03A8F',
    sky: '#14B3E0',
    sun: '#F5B400',
    danger: '#C62F2F',
    text: '#1B1433',
    textMuted: '#5F5781',
    onDark: '#FFFFFF',
    onLight: '#120D24',
    highlight: '#5636DE',
    primarySoft: '#ECE6FF',
    accentSoft: '#EAF7CF',
    pinkSoft: '#FFE3F0',
    skySoft: '#DBF3FC',
    sunSoft: '#FFF0C7',
    primaryText: '#5636DE',
    accentText: '#467000',
    pinkText: '#B8125F',
    skyText: '#05729A',
    sunText: '#855900',
  },
} as const;

export type ThemeName = keyof typeof palette;
export type ColorToken = keyof (typeof palette)['dark'];

/** Result bars, in rank order (1st place first). */
export const resultBarColors = [
  '#C8FF3D', // lime
  '#FF4FA3', // pink
  '#3DD6FF', // sky
  '#FFC93D', // sun
  '#7B5CFF', // violet
  '#FF8A3D', // orange
  '#3DFFB2', // mint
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
