/**
 * Manual mutations of the code that only the e2e tests check: Stryker mutates
 * only the code that the unit tests cover.
 *
 * A mutation edits one file, and the spec files of the scenarios that must
 * kill it run against a fresh build; then the file is restored. A mutation is
 * killed only if one of those scenarios fails. A failed build is not a kill:
 * replace such a mutation. Every e2e scenario needs at least one mutation.
 * The whole e2e suite runs first: a red test would otherwise kill anything.
 *
 *   npm run mutants:ui              the mutations not killed in an earlier run
 *   npm run mutants:ui -- --all     every mutation
 *   npm run mutants:ui -- NAME...   the named mutations
 */
// biome-ignore-all lint/suspicious/noTemplateCurlyInString: the mutations hold source code with template literals.
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { stripVTControlCharacters } from 'node:util';

type Mutation = {
  name: string;
  file: string;
  /** Applied in order; each `from` occurs in the file exactly once. */
  edits: [from: string, to: string][];
  /** Scenarios as `file:line`, with ` (no JS)` for the variant without JavaScript. */
  kills: string[];
  /** Killed in an earlier run: runs only with `--all` or by name. */
  killed?: true;
};

type Spec = {
  file: string;
  line: number;
  tests: { status: string; results: { error?: { message?: string } }[] }[];
};
type Suite = { title: string; specs?: Spec[]; suites?: Suite[] };
type Report = { suites?: Suite[]; errors: { message?: string }[] };

const WORK = '.mutants';
const REPORT = `${WORK}/report.json`;
const BACKUP = `${WORK}/original`;
/** The mutation applied now, if any: a run stopped by force leaves it. */
const APPLIED = `${WORK}/applied`;

const PROXY = 'src/proxy.ts';
const ROUTING = 'src/i18n/routing.ts';
const LAYOUT = 'src/app/[locale]/layout.tsx';
const HOME = 'src/app/[locale]/page.tsx';
const POST_LAYOUT = 'src/app/[locale]/posts/[id]/layout.tsx';
const POST = 'src/app/[locale]/posts/[id]/(post)/page.tsx';
const COMMENTS = 'src/app/[locale]/posts/[id]/comments/page.tsx';
const ERROR = 'src/app/[locale]/posts/[id]/error.tsx';
const NOT_FOUND = 'src/components/not-found-page.tsx';
const HEADING = 'src/components/page-heading.tsx';
const LIST = 'src/components/posts/post-list.tsx';
const CARD = 'src/components/posts/post-card.tsx';
const SECTION = 'src/components/comments/comments-section.tsx';
const FIELD = 'src/components/comments/comment-field.tsx';
const SWITCHER = 'src/components/locale-switcher.tsx';
const ACTION = 'src/actions/comments.ts';
const SERVICE = 'src/services/jsonplaceholder.ts';
const CSS = 'src/app/globals.css';
const RU = 'src/i18n/messages/ru.json';

const FOCUS_IF_TARGET =
  '    if (target === location.pathname) ref.current?.focus();';

const mutations: Mutation[] = [
  // Routing and the not-found page.
  {
    name: 'rewrite-ignores-comments',
    file: PROXY,
    edits: [
      [
        "url.pathname = `/${locale}/posts/${id}${view === 'comments' ? '/comments' : ''}`;",
        'url.pathname = `/${locale}/posts/${id}`;',
      ],
    ],
    kills: ['comments.spec.ts:18'],
  },
  {
    name: 'no-legacy-redirect',
    file: PROXY,
    edits: [['    return NextResponse.redirect(url);', '    return response;']],
    kills: ['routes.spec.ts:66'],
  },
  {
    name: 'proxy-rewrites-static-files',
    file: PROXY,
    edits: [["matcher: '/((?!_next|.*\\\\..*).*)'", "matcher: '/:path*'"]],
    kills: ['routes.spec.ts:74'],
  },
  {
    name: 'no-not-found-call',
    file: NOT_FOUND,
    edits: [['  notFound();\n', '  return null as never;\n']],
    kills: ['routes.spec.ts:35', 'routes.spec.ts:35 (no JS)'],
  },
  {
    name: 'no-not-found-fallback',
    file: NOT_FOUND,
    edits: [['<Suspense fallback={<NotFoundPage />}>', '<Suspense>']],
    kills: ['routes.spec.ts:35 (no JS)'],
  },
  {
    name: 'params-awaited-in-suspense',
    file: POST_LAYOUT,
    edits: [['  await params;\n', '']],
    kills: ['post.spec.ts:61', 'routes.spec.ts:35'],
  },
  {
    name: 'comments-in-suspense',
    file: POST_LAYOUT,
    edits: [
      [
        "import { getPosts } from '@/services/jsonplaceholder';",
        "import { Suspense } from 'react';\nimport { getPosts } from '@/services/jsonplaceholder';",
      ],
      [
        '  return children;',
        '  return <Suspense fallback="…">{children}</Suspense>;',
      ],
    ],
    kills: ['comments.spec.ts:120'],
  },

  // Languages.
  {
    name: 'locale-detection',
    file: ROUTING,
    edits: [['localeDetection: false,', 'localeDetection: true,']],
    kills: ['i18n.spec.ts:21', 'post.spec.ts:52'],
  },
  {
    name: 'html-lang-en',
    file: LAYOUT,
    edits: [['lang={locale}', 'lang="en"']],
    kills: ['i18n.spec.ts:7'],
    killed: true,
  },
  {
    name: 'no-html-lang',
    file: LAYOUT,
    edits: [['      lang={locale}\n', '']],
    kills: ['a11y.spec.ts:20'],
    killed: true,
  },
  {
    name: 'no-post-hreflang',
    file: POST,
    edits: [
      [
        '    alternates: alternates((locale) => postPath(post.id, locale)),\n',
        '',
      ],
    ],
    kills: ['post.spec.ts:32'],
  },
  {
    name: 'no-comments-hreflang',
    file: COMMENTS,
    edits: [
      [
        '    alternates: alternates((locale) => commentsPath(post.id, locale)),\n',
        '',
      ],
    ],
    kills: ['comments.spec.ts:160'],
  },
  {
    name: 'card-link-without-locale',
    file: CARD,
    edits: [['href={postPath(post.id, locale)}', 'href={postPath(post.id)}']],
    kills: ['list.spec.ts:15'],
    killed: true,
  },
  {
    name: 'comments-link-without-locale',
    file: POST,
    edits: [
      ['href={commentsPath(post.id, locale)}', 'href={commentsPath(post.id)}'],
    ],
    kills: ['post.spec.ts:14', 'i18n.spec.ts:77'],
  },
  {
    name: 'switcher-link-without-lang',
    file: SWITCHER,
    edits: [['                lang={other}\n', '']],
    kills: ['i18n.spec.ts:34'],
    killed: true,
  },
  {
    name: 'switcher-home-with-prefix',
    file: HOME,
    edits: [
      [
        "path={(other) => (other === DEFAULT_LOCALE ? '/' : `/${other}`)}",
        'path={(other) => `/${other}`}',
      ],
    ],
    kills: ['i18n.spec.ts:34'],
    killed: true,
  },
  {
    name: 'switcher-without-name',
    file: SWITCHER,
    edits: [["<nav aria-label={t('language')}>", '<nav>']],
    kills: ['i18n.spec.ts:34'],
    killed: true,
  },
  {
    name: 'language-named-by-code',
    file: SWITCHER,
    edits: [['{names[index]}', '{other}']],
    kills: ['i18n.spec.ts:34'],
    killed: true,
  },
  {
    name: 'switcher-prefetched',
    file: SWITCHER,
    edits: [['                prefetch={false}\n', '']],
    kills: ['i18n.spec.ts:60'],
    killed: true,
  },
  {
    name: 'no-switcher-on-comments',
    file: COMMENTS,
    edits: [
      [
        '      <LocaleSwitcher path={(other) => commentsPath(post.id, other)} />\n',
        '',
      ],
    ],
    kills: ['i18n.spec.ts:34'],
    killed: true,
  },
  {
    name: 'ru-few-form',
    file: RU,
    edits: [['few {Загружено ещё # поста.}', 'few {Загружено ещё # постов.}']],
    kills: ['a11y.spec.ts:121'],
    killed: true,
  },

  // The list.
  {
    name: 'full-text-on-card',
    file: CARD,
    edits: [['{snippet(post.body)}', '{post.body}']],
    kills: ['list.spec.ts:15'],
    killed: true,
  },
  {
    name: 'card-not-typed',
    file: CARD,
    edits: [['transitionTypes={[OPEN_POST]}', '']],
    kills: ['view-transitions.spec.ts:21', 'view-transitions.spec.ts:40'],
    killed: true,
  },
  {
    name: 'title-shared-always',
    file: CARD,
    edits: [
      ["share={{ [OPEN_POST]: 'morph', default: 'none' }}", 'share="morph"'],
    ],
    kills: ['view-transitions.spec.ts:63'],
    killed: true,
  },
  {
    name: 'post-title-shared-always',
    file: POST,
    edits: [
      ["share={{ [OPEN_POST]: 'morph', default: 'none' }}", 'share="morph"'],
    ],
    kills: ['view-transitions.spec.ts:63'],
    killed: true,
  },
  {
    name: 'card-title-animates-always',
    file: CARD,
    edits: [['default="none"', '']],
    kills: ['view-transitions.spec.ts:81'],
    killed: true,
  },
  {
    name: 'card-title-not-paired',
    file: CARD,
    edits: [
      ['name={postTitleTransition(post.id)}', 'name={`card-title-${post.id}`}'],
    ],
    kills: ['view-transitions.spec.ts:21', 'view-transitions.spec.ts:40'],
    killed: true,
  },
  {
    name: 'show-more-never-hidden',
    file: LIST,
    edits: [['{hasMore ? (', '{true ? (']],
    kills: ['list.spec.ts:31'],
    killed: true,
  },
  {
    name: 'wrong-message-key',
    file: LIST,
    edits: [["{t('showMore')}", "{t('loadFailed')}"]],
    kills: ['list.spec.ts:31'],
    killed: true,
  },
  {
    name: 'show-more-not-disabled',
    file: LIST,
    edits: [['disabled={isPending}', 'disabled={false}']],
    kills: ['list.errors.spec.ts:9'],
    killed: true,
  },
  {
    name: 'show-more-loses-focus',
    file: LIST,
    edits: [
      [
        '          focusableWhenDisabled\n          onClick={showMore}',
        '          onClick={showMore}',
      ],
    ],
    kills: ['list.spec.ts:52'],
  },
  {
    name: 'double-click-appends-twice',
    file: LIST,
    edits: [
      ['disabled={isPending}', 'disabled={false}'],
      [
        'setPosts((current) => mergePosts(current, page.posts));',
        'setPosts((current) => [...current, ...page.posts]);',
      ],
    ],
    kills: ['list.spec.ts:66'],
  },
  {
    name: 'no-load-error-toast',
    file: LIST,
    edits: [["toast.error(t('loadFailed'), { id: ERROR_TOAST });", '']],
    kills: ['list.errors.spec.ts:28'],
    killed: true,
  },

  // The post and the failures of the API.
  {
    name: 'post-without-line-breaks',
    file: POST,
    edits: [
      [
        '<p className="whitespace-pre-line">{post.body}</p>',
        '<p>{post.body}</p>',
      ],
    ],
    kills: ['post.spec.ts:14'],
  },
  {
    name: 'one-attempt',
    file: SERVICE,
    edits: [['const MAX_ATTEMPTS = 3;', 'const MAX_ATTEMPTS = 1;']],
    kills: ['post.errors.spec.ts:9'],
  },
  {
    name: 'no-retry',
    file: ERROR,
    edits: [['          retry();\n', '']],
    kills: ['post.errors.spec.ts:40', 'comments.errors.spec.ts:8'],
  },
  {
    name: 'error-page-without-title',
    file: ERROR,
    edits: [["      <title>{t('title')}</title>\n", '']],
    kills: ['a11y.errors.spec.ts:12', 'post.errors.spec.ts:40'],
  },

  // The comment form.
  {
    name: 'no-form-reset',
    file: SECTION,
    edits: [['      requestFormReset(form);\n', '']],
    kills: ['comments.spec.ts:42'],
  },
  {
    name: 'nothing-sent',
    file: SECTION,
    edits: [['      submit(formData);\n', '']],
    kills: ['comments.spec.ts:94', 'comments.spec.ts:42'],
  },
  {
    name: 'form-without-action',
    file: SECTION,
    edits: [['          action={submit}\n', '']],
    kills: ['comments.spec.ts:94 (no JS)'],
  },
  {
    name: 'no-optimistic-comment',
    file: SECTION,
    edits: [
      [
        "      if (comment.success) addOptimistic({ key: 'pending', ...comment.data });\n",
        '',
      ],
    ],
    kills: ['comments.errors.spec.ts:44'],
  },
  {
    name: 'failed-comment-kept',
    file: ACTION,
    edits: [
      [
        "return { status: 'error', comments, values, code: 'request_failed' };",
        "return { status: 'error', comments: [...comments, { key: 'kept', ...result.data }], values, code: 'request_failed' };",
      ],
    ],
    kills: ['comments.errors.spec.ts:44'],
  },
  {
    name: 'values-not-returned',
    file: SECTION,
    edits: [['              defaultValue={values?.[name]}\n', '']],
    kills: ['comments.spec.ts:69', 'comments.spec.ts:69 (no JS)'],
  },
  {
    name: 'no-aria-invalid',
    file: FIELD,
    edits: [["    'aria-invalid': errorCode !== undefined,\n", '']],
    kills: ['comments.spec.ts:69', 'comments.spec.ts:69 (no JS)'],
  },
  {
    name: 'field-without-label',
    file: FIELD,
    edits: [['htmlFor', 'data-for']],
    kills: ['a11y.spec.ts:20', 'a11y.spec.ts:29'],
    killed: true,
  },
  {
    name: 'no-focus-on-error',
    file: SECTION,
    edits: [
      [
        '    formRef.current\n      ?.querySelector<HTMLElement>(\'[aria-invalid="true"]\')\n      ?.focus();\n',
        '',
      ],
    ],
    kills: ['comments.spec.ts:69'],
  },
  {
    name: 'toast-repeated-on-return',
    file: SECTION,
    edits: [['    if (reportedState.current === state) return;\n', '']],
    kills: ['comments.spec.ts:137'],
  },
  {
    name: 'no-network-guard',
    file: SECTION,
    edits: [
      [
        "typeof window === 'undefined' ? action : withNetworkErrors(action)",
        'action',
      ],
    ],
    kills: ['comments.errors.spec.ts:93'],
  },
  {
    name: 'no-message-without-js',
    file: SECTION,
    edits: [
      ["{state.status === 'error' && 'code' in state && (", '{false && ('],
    ],
    kills: ['comments.errors.spec.ts:119'],
  },

  // Focus, announcements and motion.
  {
    name: 'focus-without-address-check',
    file: HEADING,
    edits: [
      [FOCUS_IF_TARGET, '    if (target !== null) ref.current?.focus();'],
    ],
    kills: ['a11y.errors.spec.ts:25'],
    killed: true,
  },
  {
    name: 'no-heading-focus',
    file: HEADING,
    edits: [[FOCUS_IF_TARGET, '']],
    kills: ['a11y.spec.ts:40'],
    killed: true,
  },
  {
    name: 'heading-always-focused',
    file: HEADING,
    edits: [[FOCUS_IF_TARGET, '    ref.current?.focus();']],
    kills: ['a11y.spec.ts:40'],
    killed: true,
  },
  {
    name: 'no-modifier-check',
    file: HEADING,
    edits: [['if (!modified && link instanceof', 'if (link instanceof']],
    kills: ['a11y.spec.ts:85'],
  },
  {
    name: 'focus-target-not-reset',
    file: HEADING,
    edits: [['    focusTarget = null;\n', '']],
    kills: ['a11y.spec.ts:85'],
    killed: true,
  },
  {
    name: 'link-without-target',
    file: HEADING,
    edits: [
      [
        '      focusNextPageHeading(link.pathname);',
        '      focusNextPageHeading();',
      ],
    ],
    kills: ['a11y.spec.ts:40'],
    killed: true,
  },
  {
    name: 'retry-without-focus',
    file: ERROR,
    edits: [['          focusNextPageHeading();\n', '']],
    kills: ['post.errors.spec.ts:40'],
    killed: true,
  },
  {
    name: 'home-plain-heading',
    file: HOME,
    edits: [
      ["<PageHeading>{t('title')}</PageHeading>", "<h1>{t('title')}</h1>"],
    ],
    kills: ['a11y.spec.ts:40'],
    killed: true,
  },
  {
    name: 'post-plain-heading',
    file: POST,
    edits: [
      ['<PageHeading>', '<h1>'],
      ['</PageHeading>', '</h1>'],
    ],
    kills: ['a11y.spec.ts:40'],
    killed: true,
  },
  {
    name: 'comments-plain-heading',
    file: COMMENTS,
    edits: [
      ['<PageHeading>{post.title}</PageHeading>', '<h1>{post.title}</h1>'],
    ],
    kills: ['a11y.spec.ts:40'],
    killed: true,
  },
  {
    name: 'error-plain-heading',
    file: ERROR,
    edits: [
      ["<PageHeading>{t('title')}</PageHeading>", "<h1>{t('title')}</h1>"],
    ],
    kills: ['post.errors.spec.ts:40'],
    killed: true,
  },
  {
    name: 'last-page-keeps-no-focus',
    file: LIST,
    edits: [
      ['        if (!page.hasMore) focusFrom.current = posts.length;\n', ''],
    ],
    kills: ['a11y.spec.ts:121'],
    killed: true,
  },
  {
    name: 'announcement-same-node',
    file: LIST,
    edits: [['<span key={announcement.key}>', '<span>']],
    kills: ['a11y.spec.ts:121'],
    killed: true,
  },
  {
    name: 'no-all-loaded',
    file: LIST,
    edits: [
      ["page.hasMore ? loaded : `${loaded} ${t('allLoaded')}`", 'loaded'],
    ],
    kills: ['a11y.spec.ts:121'],
    killed: true,
  },
  {
    name: 'no-end-mark',
    file: LIST,
    edits: [["{t('allLoaded')}</p>", '</p>']],
    kills: ['list.spec.ts:31'],
    killed: true,
  },
  {
    name: 'end-mark-always',
    file: LIST,
    edits: [
      [
        '      {hasMore ? (',
        "      <p>{t('allLoaded')}</p>\n      {hasMore ? (",
      ],
    ],
    kills: ['list.spec.ts:31'],
    killed: true,
  },
  {
    name: 'end-mark-low-contrast',
    file: LIST,
    edits: [
      [
        'self-center text-muted-foreground',
        'self-center text-muted-foreground/40',
      ],
    ],
    kills: ['a11y.spec.ts:121'],
    killed: true,
  },
  {
    name: 'announcement-without-status',
    file: LIST,
    edits: [
      ['<p role="status" className="sr-only">', '<p className="sr-only">'],
    ],
    kills: ['a11y.spec.ts:121'],
    killed: true,
  },
  {
    name: 'motion-not-reduced',
    file: CSS,
    edits: [['    animation-duration: 0.01ms;\n', '']],
    kills: ['post.errors.spec.ts:80'],
    killed: true,
  },
  {
    name: 'animation-loops',
    file: CSS,
    edits: [['    animation-iteration-count: 1;\n', '']],
    kills: ['post.errors.spec.ts:80'],
  },
  {
    name: 'view-transitions-not-reduced',
    file: CSS,
    edits: [
      [
        '  ::view-transition-group(*),\n  ::view-transition-old(*),\n  ::view-transition-new(*),\n',
        '',
      ],
    ],
    kills: ['view-transitions.spec.ts:95'],
    killed: true,
  },
  {
    name: 'toasts-not-reduced',
    file: CSS,
    edits: [
      [
        '  ::view-transition-new(*),\n  html [data-sonner-toaster] {',
        '  ::view-transition-new(*) {',
      ],
    ],
    kills: ['a11y.errors.spec.ts:56'],
    killed: true,
  },

  // The standalone server, as in the container.
  {
    name: 'static-not-copied',
    file: 'package.json',
    edits: [['"cp -r .next/static .next/standalone/.next/ && node', '"node']],
    kills: ['list.spec.ts:31'],
    killed: true,
  },
];

/** Runs Playwright with the JSON reporter and returns its report. */
function playwright(args: string[]): Report {
  rmSync(REPORT, { force: true });
  spawnSync('npm', ['run', 'e2e', '--', '--reporter=json', ...args], {
    stdio: 'ignore',
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: REPORT },
  });
  return JSON.parse(readFileSync(REPORT, 'utf8'));
}

/**
 * The scenario of every test in the report, with the first line of the error
 * of its first failed test, or `null` if none failed.
 */
function scenarios(report: Report): Map<string, string | null> {
  const found = new Map<string, string | null>();
  const visit = (suite: Suite, titles: string[]) => {
    const path = [...titles, suite.title];
    const variant = path.includes('JavaScript: false') ? ' (no JS)' : '';
    for (const spec of suite.specs ?? []) {
      const id = `${spec.file}:${spec.line}${variant}`;
      const failed = spec.tests.find((test) => test.status === 'unexpected');
      const message = failed?.results.find((result) => result.error)?.error
        ?.message;
      const error = failed
        ? stripVTControlCharacters(message ?? '').split('\n')[0]
        : null;
      found.set(id, found.get(id) ?? error);
    }
    for (const child of suite.suites ?? []) visit(child, path);
  };
  for (const suite of report.suites ?? []) visit(suite, []);
  return found;
}

function apply(source: string, { name, edits }: Mutation): string {
  return edits.reduce((text, [from, to]) => {
    const count = text.split(from).length - 1;
    if (count !== 1) {
      throw new Error(`${name}: the text to replace occurs ${count} times`);
    }
    return text.replace(from, () => to);
  }, source);
}

function specFiles({ kills }: Mutation): string[] {
  return [...new Set(kills.map((id) => id.split(':')[0]))];
}

function restore() {
  copyFileSync(BACKUP, readFileSync(APPLIED, 'utf8').split('\n')[1]);
  rmSync(APPLIED);
}

/** Restores a file left mutated, unless it changed since. */
function restoreInterrupted() {
  const [name, file] = readFileSync(APPLIED, 'utf8').split('\n');
  const mutation = mutations.find((candidate) => candidate.name === name);
  const current = readFileSync(file, 'utf8');
  if (!mutation || current !== apply(readFileSync(BACKUP, 'utf8'), mutation)) {
    throw new Error(
      `${file} changed after an interrupted run of ${name}: compare it with ${BACKUP}, then delete ${APPLIED}`,
    );
  }
  restore();
  console.log(`Restored ${file} after an interrupted run of ${name}`);
}

function run(mutation: Mutation): boolean {
  const original = readFileSync(mutation.file, 'utf8');
  copyFileSync(mutation.file, BACKUP);
  writeFileSync(APPLIED, `${mutation.name}\n${mutation.file}`);
  let report: Report;
  try {
    writeFileSync(mutation.file, apply(original, mutation));
    // Without `--no-deps` the whole `main` project would run first.
    report = playwright([
      '--no-deps',
      ...specFiles(mutation).map((spec) => `e2e/${spec}`),
    ]);
  } finally {
    restore();
  }
  if (report.errors.length > 0) {
    console.log(`RUN FAILED ${mutation.name}: ${report.errors[0].message}`);
    return false;
  }
  const failed = [...scenarios(report)].filter(([, error]) => error !== null);
  const killers = failed.filter(([id]) => mutation.kills.includes(id));
  if (killers.length > 0) {
    console.log(`KILLED ${mutation.name}`);
    for (const [id, error] of killers) console.log(`  ${id}: ${error}`);
    return true;
  }
  console.log(
    failed.length > 0
      ? `KILLED BY OTHER TESTS ${mutation.name}: ${failed.map(([id]) => id).join(', ')}`
      : `SURVIVED ${mutation.name}`,
  );
  return false;
}

mkdirSync(WORK, { recursive: true });
if (existsSync(APPLIED)) restoreInterrupted();

// Checks every mutation before the first build: a stale text or scenario
// would otherwise show up only in the middle of the run.
for (const mutation of mutations) {
  apply(readFileSync(mutation.file, 'utf8'), mutation);
  // The projects of Playwright would run together, and a fault of the stub in
  // the `errors` project could fail a test of `main`.
  const projects = new Set(
    specFiles(mutation).map((spec) => spec.endsWith('.errors.spec.ts')),
  );
  if (projects.size > 1) {
    throw new Error(`${mutation.name}: its scenarios are in two projects`);
  }
}
const listed = new Set(scenarios(playwright(['--list'])).keys());
const covered = new Set(mutations.flatMap(({ kills }) => kills));
const uncovered = [...listed].filter((id) => !covered.has(id));
const unknown = [...covered].filter((id) => !listed.has(id));
if (uncovered.length > 0 || unknown.length > 0) {
  console.log(
    `Scenarios without a mutation: ${uncovered.join(', ') || 'none'}`,
  );
  console.log(`Unknown scenarios: ${unknown.join(', ') || 'none'}`);
  process.exit(1);
}

const args = process.argv.slice(2);
const names = new Set(mutations.map(({ name }) => name));
for (const arg of args) {
  if (arg !== '--all' && !names.has(arg)) {
    throw new Error(`Unknown mutation: ${arg}`);
  }
}
const selected = mutations.filter(({ name, killed }) =>
  args.length === 0 ? !killed : args.includes('--all') || args.includes(name),
);
console.log(
  `${listed.size} scenarios, ${mutations.length} mutations, running ${selected.length}`,
);
const control = playwright([]);
const red = [...scenarios(control)].filter(([, error]) => error !== null);
if (control.errors.length > 0 || red.length > 0) {
  console.log(
    `The e2e tests fail without a mutation: ${control.errors[0]?.message ?? red.map(([id]) => id).join(', ')}`,
  );
  process.exit(1);
}

// Ctrl+C stops Playwright; the file is restored before the script exits.
let interrupted = false;
process.on('SIGINT', () => {
  interrupted = true;
});
const results: boolean[] = [];
for (const mutation of selected) {
  results.push(run(mutation));
  if (interrupted) process.exit(130);
}
const survived = results.filter((isKilled) => !isKilled).length;
console.log(`Killed ${results.length - survived} of ${results.length}`);
process.exitCode = survived > 0 ? 1 : 0;
