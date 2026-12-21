import { test as base } from '@playwright/test';
import { stubUrl } from '../playwright.config';

type Fault = {
  method?: string;
  status?: number;
  delayMs?: number;
  times?: number;
};

async function control(method: string, path: string, body?: object) {
  const response = await fetch(`${stubUrl}/__stub${path}`, {
    method,
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Stub: status ${response.status}`);
  return response.json();
}

const stub = {
  fail: (url: string, fault: Fault) =>
    control('POST', '/faults', { url, ...fault }),
  requests: (): Promise<Record<string, number>> => control('GET', '/requests'),
  reset: () => control('DELETE', ''),
};

export const test = base.extend<{ stub: typeof stub }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright requires a pattern.
  stub: async ({}, use, testInfo) => {
    // Other projects run in parallel, and a fault would reach their tests.
    if (testInfo.project.name !== 'errors') {
      throw new Error('Name the file *.errors.spec.ts to use the stub');
    }
    await stub.reset();
    await use(stub);
    await stub.reset();
  },
});
