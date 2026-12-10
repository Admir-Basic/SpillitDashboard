import { palette, radii, resultBarColors, type ColorToken, type ThemeName } from './tokens';

/**
 * Builds the raw `--sp-*` CSS custom properties from `tokens.ts`.
 * Rendered once in the root layout `<head>`; `globals.css` maps them into the
 * Tailwind theme (`bg-bg`, `text-text-muted`, `rounded-card`, ...).
 *
 * Dark is the default theme; set `data-theme="light"` on `<html>` for light.
 */

const toKebab = (value: string) => value.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function colorVars(theme: ThemeName): string {
  const colors = palette[theme];
  return (Object.keys(colors) as ColorToken[])
    .map((token) => `--sp-${toKebab(token)}:${colors[token]};`)
    .join('');
}

const sharedVars = [
  ...Object.entries(radii).map(([name, px]) => `--sp-radius-${toKebab(name)}:${px}px;`),
  ...resultBarColors.map((color, i) => `--sp-bar-${i + 1}:${color};`),
].join('');

export const themeCss =
  `:root,[data-theme="dark"]{color-scheme:dark;${colorVars('dark')}${sharedVars}}` +
  `[data-theme="light"]{color-scheme:light;${colorVars('light')}}`;
