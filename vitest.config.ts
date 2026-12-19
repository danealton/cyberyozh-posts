import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@/': new URL('./src/', import.meta.url).pathname,
      'server-only': 'next/dist/compiled/server-only/empty.js',
    },
  },
  test: {
    include: ['{src,tests}/**/*.test.ts'],
    passWithNoTests: true,
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.test.ts',
        'src/{app,components,i18n,lib}/**',
        'src/proxy.ts',
      ],
      reporter: ['text'],
      thresholds: { 100: true },
    },
  },
});
