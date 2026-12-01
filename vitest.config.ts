import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': resolve(__dirname) } },
  test: {
    environment: 'node',
    include: [
      'tests/**/*.test.ts',
      'lib/**/*.test.ts',
      'features/**/*.test.ts',
      'services/**/*.test.ts',
    ],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
