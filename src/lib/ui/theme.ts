/**
 * Cores do tema que precisam de VALOR LITERAL (metadados lidos fora do CSS): `viewport.themeColor` e o
 * `manifest.webmanifest`. O resto da UI usa tokens de `globals.css` (`--brand`, `--background`...), nunca hex.
 *
 * Este e o unico modulo autorizado a ter hex (override no `eslint.config.mjs`). Mantenha em sincronia com
 * `--brand` (claro) e `--background` (escuro) em `globals.css` (M-05).
 */
export const THEME_COLORS = {
  /** Barra do navegador / PWA no tema claro (= `--brand` claro, marinho da logo). */
  light: '#24306e',
  /** Barra do navegador / PWA no tema escuro (= `--background` escuro, marinho bem escuro). */
  dark: '#0b0f1a',
} as const;

/** `background_color` da splash do PWA (= `--background` claro). */
export const MANIFEST_BACKGROUND = '#ffffff';
