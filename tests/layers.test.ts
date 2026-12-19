import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

type Report = {
  summary: { changed: number; unchanged: number };
  diagnostics: { category: string; location: { path: string } }[];
};

const frameworks = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/server',
  'next',
  'next/cache',
  'next-intl',
  'next-intl/server',
];

// Other spellings of a parent path that must not bypass the rules.
const parentPaths = ['..', './../app/x', '@/domain/../app/x'];

const forbiddenImports = {
  domain: [
    ...frameworks,
    ...parentPaths,
    '@/services/x',
    '../services/x',
    '../domain/x',
    '@/actions/x',
    '@/components/x',
    '@/app/x',
    '@/i18n/x',
    '@/lib/x',
    '@/unknown/x',
  ],
  services: [
    ...frameworks,
    ...parentPaths,
    '@/components/x',
    '../components/x',
    '../services/x',
    '@/app/x',
    '@/actions/x',
    '@/i18n/x',
    '@/lib/x',
    '@/unknown/x',
  ],
  actions: [
    ...frameworks,
    ...parentPaths,
    '@/components/x',
    '../components/x',
    '../actions/x',
    '@/app/x',
    '@/i18n/x',
    '@/lib/x',
    '@/unknown/x',
  ],
  components: [
    ...parentPaths,
    '@/services/x',
    '../services/x',
    '../components/x',
    '@/app/x',
    '@/unknown/x',
  ],
  // Not a layer: a new or renamed folder must get the rules of the domain.
  unknown: ['react'],
};

const forbiddenGlobals = [
  "fetch('/')",
  'window.name',
  'document.title',
  'process.env',
  'new Date()',
];

const violations = [
  ...Object.entries(forbiddenImports).flatMap(([layer, modules]) =>
    modules.map((module) => ({
      layer,
      code: `import { x } from '${module}';`,
      rule: 'lint/style/noRestrictedImports',
    })),
  ),
  ...['domain', 'unknown'].flatMap((layer) =>
    forbiddenGlobals.map((expression) => ({
      layer,
      code: `export const x = ${expression};`,
      rule: 'lint/style/noRestrictedGlobals',
    })),
  ),
].map((violation, index) => ({
  ...violation,
  // Both extensions: the rules must not depend on them.
  path: `src/${violation.layer}/violation-${index}.${
    ['components', 'unknown'].includes(violation.layer) ? 'tsx' : 'ts'
  }`,
}));

const everything = [
  'zod',
  ...frameworks,
  '@/domain/x',
  '@/services/x',
  '@/actions/x',
  '@/components/x',
  '@/app/x',
  '@/i18n/x',
  '@/lib/x',
  '@/unknown/x',
  '../services/x',
];

const allowedImports = {
  'src/domain/valid.ts': ['zod', '@/domain/x', './x'],
  'src/services/valid.ts': [
    'zod',
    'server-only',
    '@/domain/x',
    '@/services/x',
    './x',
  ],
  'src/actions/valid.ts': [
    'zod',
    '@/domain/x',
    '@/services/x',
    '@/actions/x',
    './x',
  ],
  'src/components/ui/valid.tsx': [
    ...frameworks,
    '@/domain/x',
    '@/actions/x',
    '@/i18n/x',
    '@/lib/x',
    '@/components/x',
    './x',
  ],
  'src/app/valid.tsx': everything,
  'src/i18n/valid.ts': everything,
  'src/lib/valid.ts': everything,
  'src/proxy.ts': everything,
};

const validFiles = Object.entries(allowedImports).map(([path, modules]) => {
  const names = modules.map((_, index) => `x${index}`);
  const globals = path.startsWith('src/domain/') ? [] : forbiddenGlobals;
  return {
    path,
    code: [
      ...modules.map((module, i) => `import { ${names[i]} } from '${module}';`),
      `export const x = [${[...names, ...globals].join(', ')}];`,
    ].join('\n'),
  };
});

const files = [...violations, ...validFiles];

describe('layer rules in biome.json', () => {
  let project: string;
  let report: Report;

  const rulesBrokenBy = (path: string) =>
    report.diagnostics
      .filter(({ location }) => location.path === path)
      .map(({ category }) => category);

  beforeAll(() => {
    project = mkdtempSync(join(tmpdir(), 'layers-'));
    // Biome reads .gitignore because of vcs.useIgnoreFile.
    for (const file of ['biome.json', '.gitignore']) {
      copyFileSync(file, join(project, file));
    }
    for (const { path, code } of files) {
      mkdirSync(join(project, dirname(path)), { recursive: true });
      writeFileSync(join(project, path), code);
    }

    const { stdout } = spawnSync(
      resolve('node_modules/.bin/biome'),
      ['lint', '--reporter=json', '--max-diagnostics=none', 'src'],
      { cwd: project, encoding: 'utf8' },
    );
    report = JSON.parse(stdout);
  });

  afterAll(() => {
    rmSync(project, { recursive: true, force: true });
  });

  test.each(violations)(
    '[NFR-02] rejects in $layer: $code',
    ({ path, rule }) => {
      expect(rulesBrokenBy(path)).toContain(rule);
    },
  );

  test('[NFR-02] checks every example', () => {
    const { changed, unchanged } = report.summary;
    expect(changed + unchanged).toBe(files.length);
  });

  test.each(validFiles)(
    '[NFR-02] accepts every allowed import and global in $path',
    ({ path }) => {
      expect(rulesBrokenBy(path)).toEqual([]);
    },
  );
});
