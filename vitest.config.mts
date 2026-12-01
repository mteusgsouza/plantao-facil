import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/lib/**/*.{ts,tsx}'],
      exclude: [
        'src/lib/mock/seed.ts',
        'src/lib/utils.ts',
        'src/lib/types.ts',
        // Provider React + useSyncExternalStore sobre localStorage: so cola. A logica pura mora em
        // mock/persist.ts e mock/actions/** (testadas); cobrir o provider exigiria jsdom + testing-library.
        'src/lib/mock/store.tsx',
        '**/*.test.{ts,tsx}',
        '**/*.d.ts',
      ],
      thresholds: { lines: 80, functions: 80, statements: 80, branches: 70 },
    },
  },
});
