import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  // The server of the container; `npm run start` and the e2e tests run it too.
  output: 'standalone',
  cacheComponents: true,
  // With `true` the first request for a missing post gets status 200, not 404.
  partialPrefetching: false,
  cacheLife: {
    // The reasons for the numbers: docs/specs/02-contracts.md, section 8.
    api: {
      stale: 5 * 60,
      revalidate: 24 * 60 * 60,
      expire: 365 * 24 * 60 * 60,
    },
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
