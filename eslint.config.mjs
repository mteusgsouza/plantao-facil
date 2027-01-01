import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import eslintComments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import prettier from 'eslint-config-prettier/flat';
import localPlugin from './eslint-rules/index.js';

const AREAS = ['agenda', 'calendar', 'manager', 'notifications', 'legal', 'onboarding', 'requests', 'stats', 'swaps'];

const PALETTE =
  '(text|bg|border|ring|fill|stroke|from|to|via|outline|decoration|shadow|accent|caret|divide|placeholder)-' +
  '(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white)(-\\d{2,3})?\\b';
const ARBITRARY = '-\\[(#|rgb|oklch)';
const HEX = '(^|[\\s\\[(])#[0-9a-fA-F]{3,8}\\b';
const COLOR_RE = `(?:\\b${PALETTE}|${ARBITRARY}|${HEX})`.replace(/\//g, '\\/');
const COLOR_MSG =
  'Cor hardcoded não é permitida (CLAUDE.md › Todo componente é estilizável, item 5). Use tokens: tone-*, --grp-*, --brand, bg-card, text-muted-foreground… (globals.css / src/lib/ui/colors.ts).';

const INPUT_MSG =
  'Não use <input type="checkbox|radio"> nativo (fica sem estilo no tema escuro). Use SelectableRow (common/) ou Checkbox (ui/).';

const colorRule = [
  'error',
  {
    selector: 'JSXAttribute[name.name="type"][value.value=/^(checkbox|radio)$/]',
    message: INPUT_MSG,
  },
  { selector: `Literal[value=/${COLOR_RE}/]`, message: COLOR_MSG },
  { selector: `TemplateElement[value.raw=/${COLOR_RE}/]`, message: COLOR_MSG },
];

const areaBoundaries = AREAS.map((area) => {
  const others = AREAS.filter((a) => a !== area);
  return {
    files: [`src/components/views/${area}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: others.flatMap((o) => [
                `@/components/views/${o}`,
                `@/components/views/${o}/**`,
                `../${o}`,
                `../${o}/**`,
              ]),
              message:
                'Uma área de views não pode importar outra (CLAUDE.md › Reutilização). Promova o componente para components/common/.',
            },
          ],
        },
      ],
    },
  };
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  eslintComments.recommended,
  globalIgnores([
    '.claude/**',
    '.next/**',
    'out/**',
    'build/**',
    'coverage/**',
    // Relatórios gerados pelo Playwright (`npm run test:e2e`).
    'playwright-report/**',
    'test-results/**',
    'next-env.d.ts',
    // Service worker em JS puro (roda fora do bundle, com globais do worker) e Edge Functions (Deno, `npm:`/`Deno`).
    'public/sw.js',
    'public/cache-policy.js',
    'supabase/functions/**',
  ]),
  {
    plugins: { local: localPlugin },
    rules: {
      'max-lines': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 120, skipBlankLines: true, skipComments: true, IIFEs: false }],
      complexity: ['error', 15],
      'max-depth': ['error', 4],
      'max-params': ['error', 4],
      'max-nested-callbacks': ['error', 4],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      eqeqeq: 'error',
      'prefer-const': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-ignore': 'allow-with-description',
          'ts-expect-error': 'allow-with-description',
          'ts-nocheck': 'allow-with-description',
          'ts-check': false,
          minimumDescriptionLength: 5,
        },
      ],
      'react/jsx-no-useless-fragment': 'error',
      'react/self-closing-comp': 'error',
      '@eslint-community/eslint-comments/require-description': 'error',
      '@eslint-community/eslint-comments/no-unused-disable': 'error',
      'no-restricted-syntax': colorRule,
    },
  },
  {
    files: ['src/components/**/*.tsx'],
    ignores: ['src/components/ui/**', 'src/components/views/**', '**/*.test.tsx'],
    rules: { 'local/component-accepts-classname': 'error' },
  },
  {
    files: ['src/components/views/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    rules: { 'local/component-accepts-classname': ['error', { ignoreSuffix: 'View' }] },
  },
  ...areaBoundaries,
  {
    files: ['src/components/ui/**', '**/*.test.{ts,tsx}', 'src/lib/mock/seed.ts'],
    rules: {
      'max-lines': 'off',
      'max-lines-per-function': 'off',
      complexity: 'off',
      'max-depth': 'off',
      'max-params': 'off',
      'max-nested-callbacks': 'off',
    },
  },
  {
    files: ['src/components/ui/**'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    // Unico modulo com hex permitido: themeColor/manifest exigem valores literais (ver o comentario no arquivo).
    files: ['src/lib/ui/theme.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  prettier,
]);

export default eslintConfig;
