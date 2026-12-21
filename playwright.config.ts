import { defineConfig } from '@playwright/test';

// Not 127.0.0.1: with the host 127.0.0.1 Next.js treats the rewrite of
// next-intl as external, and `/` redirects to itself.
const appUrl = 'http://localhost:3100';
export const stubUrl = 'http://127.0.0.1:3101';

export default defineConfig({
  testDir: 'e2e',
  // On CI: annotations on the failed lines and a trace of each failed test.
  // Locally a trace would slow every run down.
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  fullyParallel: true,
  use: {
    baseURL: appUrl,
    trace: process.env.CI ? 'retain-on-failure' : 'off',
  },
  // A common server is ready before the servers of the projects start, and
  // the build needs the stub.
  webServer: {
    name: 'stub',
    command: 'npm run stub',
    url: `${stubUrl}/posts/1`,
    env: { PORT: '3101' },
  },
  projects: [
    {
      name: 'main',
      testIgnore: '**/*.errors.spec.ts',
      webServer: {
        name: 'app',
        // Next.js keeps the API responses of the previous build, so without
        // `rm` a change in the stub would not reach the pages. The server is
        // not reused either: it keeps the cache of the previous run.
        command:
          'rm -rf .next/cache/fetch-cache && npm run build && npm run start',
        url: appUrl,
        // The standalone server takes its address only from the environment.
        env: { API_BASE_URL: stubUrl, HOSTNAME: 'localhost', PORT: '3100' },
        timeout: 180_000,
      },
    },
    {
      // Tests that make the shared stub fail: after the others, one at a time.
      name: 'errors',
      testMatch: '**/*.errors.spec.ts',
      dependencies: ['main'],
      workers: 1,
    },
  ],
});
