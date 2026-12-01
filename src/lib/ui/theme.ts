/**
 * Cores do tema que precisam de VALOR LITERAL (metadados lidos fora do CSS): `viewport.themeColor` e o
 * `manifest.webmanifest`. O resto da UI usa tokens de `globals.css` (`--brand`, `--background`...), nunca hex.
 *
 * Este e o unico modulo autorizado a ter hex (override no `eslint.config.mjs`). Mantenha em sincronia com
 * `--brand` (claro e escuro) e `--background` em `globals.css`.
 */
export const THEME_COLORS = {
  /** Barra do navegador / PWA no tema claro (= `--brand` claro, indigo-700). */
  light: '#4338ca',
  /** Barra do navegador / PWA no tema escuro (indigo-950). */
  dark: '#1e1b4b',
} as const;

/** `background_color` da splash do PWA (= `--background` claro). */
export const MANIFEST_BACKGROUND = '#ffffff';
