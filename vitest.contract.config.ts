import { defineConfig } from 'vitest/config';

// The contract smoke against the live API, outside the gate: `npm run contract`.
// A separate config because a CLI filter only narrows the files of `include`.
export default defineConfig({
  resolve: {
    alias: {
      '@/': new URL('./src/', import.meta.url).pathname,
      'server-only': 'next/dist/compiled/server-only/empty.js',
    },
  },
  test: {
    include: ['tests/contract.smoke.ts'],
    // One GET with its retries takes up to 7 s: docs/specs/02-contracts.md.
    testTimeout: 10_000,
  },
});
