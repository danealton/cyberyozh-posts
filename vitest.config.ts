import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@/': new URL('./src/', import.meta.url).pathname },
  },
  test: {
    include: ['{src,tests}/**/*.test.ts'],
    passWithNoTests: true,
    coverage: {
      include: ['src/{domain,services,actions}/**/*.ts'],
      exclude: ['**/*.test.ts'],
      reporter: ['text'],
      thresholds: { 100: true },
    },
  },
});
