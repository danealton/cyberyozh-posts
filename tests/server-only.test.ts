import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

test('[NFR-05] every file of services is marked as server-only', () => {
  const files = readdirSync('src/services', {
    recursive: true,
    encoding: 'utf8',
  }).filter((file) => /(?<!\.test)\.tsx?$/.test(file));
  // The m flag: Stryker adds its own code before the imports.
  const unmarked = files.filter(
    (file) =>
      !/^import 'server-only';$/m.test(
        readFileSync(join('src/services', file), 'utf8'),
      ),
  );

  expect(files).not.toEqual([]);
  expect(unmarked).toEqual([]);
});
