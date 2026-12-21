# CyberYozh Posts

[![CI](https://github.com/danealton/cyberyozh-posts/actions/workflows/ci.yml/badge.svg)](https://github.com/danealton/cyberyozh-posts/actions/workflows/ci.yml)

Posts and comments from [JSONPlaceholder](https://jsonplaceholder.typicode.com/) on Next.js 16 (App Router, TypeScript), in English and Russian. The home page lists posts twelve at a time, a post page shows the full text, and the comments page has a form that adds a comment.

**Routing.** The App Router cannot express `/post-{id}`: a folder is a dynamic segment only when its whole name is in brackets, so `post-[id]` is a static folder. The pages live at `posts/[id]` and `posts/[id]/comments`, and the public addresses are rewritten to them. Rewrites in `next.config.ts` could map these paths and would solve this alone; `src/proxy.ts` is there because of the second language: next-intl needs it, and the post rewrite runs after its middleware. Details are under [Decisions](#decisions).

**Live demo:** <https://cyberyozh-posts.vercel.app>, deployed on Vercel from a commit that passed CI. The notes below on headers, the server address and the container are about self-hosting; on Vercel the cache state is in `x-vercel-cache`, and `x-nextjs-cache` is not sent.

## Quick start

Node 24 (`.nvmrc`).

With Docker, as the assignment asks:

```sh
docker build -t cyberyozh-posts .
docker run --rm -p 3000:3000 cyberyozh-posts
```

Without Docker:

```sh
npm ci
npm run build
HOSTNAME=localhost PORT=3000 npm run start
```

Then open <http://localhost:3000>. The standalone server takes its address only from the environment and ignores flags; by default it listens on `0.0.0.0`, which also works. Do not use the host `127.0.0.1`: Next.js then treats the rewrite of next-intl as external, and the home page redirects to itself. The same happens with `docker run -e HOSTNAME=127.0.0.1`.

`npm run dev` starts the development server. The API address comes from `API_BASE_URL`, the public API by default ([configuration](docs/specs/02-contracts.md#7-configuration)).

## Checks

Install the git hooks once after cloning: `npm run hooks`. Every gate first refuses to run while there are unstaged or untracked changes.

- **Before a commit** (`commit-msg` hook): lint (Biome), types and unit tests with 100% coverage. A TDD red commit, marked with the trailer `TDD-Phase: red`, runs only lint and types.
- **Before a push** (`pre-push` hook, `npm run gate:push`): the same, plus the secret scan (gitleaks), Dockerfile lint and format (hadolint, dockerfmt), workflow lint (actionlint), mutation testing (Stryker) and e2e (Playwright). gitleaks, hadolint, dockerfmt and actionlint must be installed; e2e needs Chromium: `npm exec --no -- playwright install chromium`.
- CI (`.github/workflows/ci.yml`) runs three jobs on every push to `main` and every pull request: the full gate without e2e, plus the dependency audit; e2e against the stub, with a trace of each failed test as an artifact; the Docker build checks and `npm run smoke:docker` against the live API.
- `npm run mutants:ui` mutates the code that only the e2e tests check and expects a named scenario to fail for each mutation; the list and the rules are in `tests/mutants/ui.ts`.
- `npm run contract` checks the live API against the response schemas. It is outside the gate and runs when a schema changes and before a release.

## Specification

- [Requirements](docs/specs/01-requirements.md): acceptance criteria (`AC-…`), non-functional requirements and failure behaviour. Every test names the criterion it checks.
- [Contracts](docs/specs/02-contracts.md): URL format, API, schemas, Server Actions, timeouts and retries, caching.
- [Layer boundaries](docs/specs/03-layer-boundaries.md): layers, import rules and what each kind of test covers.

## Decisions

- **Routing.** `src/domain/routes` is the only source of the URL format: it builds every link to a post or its comments and parses every path, with unit tests. `proxy.ts` runs next-intl, then rewrites `/{locale}/post-{id}[-comments]` to the internal page and redirects the legacy `/posts/{id}[/comments]` to the public address, keeping the locale and the query. It does not parse URLs itself. An ID matches `[1-9]\d*` up to `Number.MAX_SAFE_INTEGER`; `/post-0`, `/post-01`, `/post-abc` and an unknown post return 404.
- **Languages: next-intl.** It handles locale prefixes, ICU plurals (1 комментарий, 2 комментария, 5 комментариев) and typed message keys, and works with Cache Components. English has no prefix, as in the assignment; Russian is under `/ru`. Locale detection and its cookie are off, so the URL alone selects the language and pages stay cacheable. next-intl reads the locale through `next/root-params` (`src/i18n/request.ts`); Next.js 16.5.2 needs no extra flag for it (verified on a build: `/` → `lang="en"`, `/ru` → `lang="ru"`, both prerendered). The language switcher is a server component that each page renders with its own public address: on prerendered pages `usePathname` of next-intl returns the internal path, such as `/posts/1`, and the switcher would link to `/ru/posts/1`.
- **Data and caching.** Pages are Server Components that read through `'use cache'` with one `cacheLife` profile ([caching](docs/specs/02-contracts.md#8-caching)). The home page, the first 12 posts and their comments pages are prerendered in both languages; any other post is rendered on its first request and served from the route cache after that. Show More calls a Server Action without a cache.
- **Status 404 with a loading state.** If `notFound()` runs after streaming has started, Next.js keeps status 200. The post layout therefore awaits `params` above the `loading.tsx` boundary, and `notFound()` sits inside a `<Suspense>` whose fallback is the not-found page itself, so the status, the language and the text are in the HTML even without JavaScript. Partial Prefetching is off: with it, an unknown post returned 200 on the first request (verified on a build against the stub). The option is set to `false` explicitly, because Next.js warns when it is missing.
- **Comment form.** A `<form action>` with a Server Action, so it works without JavaScript; with JavaScript the comment appears at once through `useOptimistic`. The added comments are kept in the action state, because the API does not store them; the action validates every argument, and the form keeps the entered values after an error.
- **Validation: Zod.** Every API response is parsed at the boundary, so a changed format becomes a validation error instead of wrong data. The contract smoke test runs the same schemas against the live API, and the browser uses the comment schema for the optimistic comment, so the rules live in one place. The cost is 35 KB gzipped, loaded on the comments page and when its link is prefetched.
- **Temporary API failures.** Each attempt has a timeout, and a `GET` is retried after a 5xx or 429 response, a network error or a timeout, with an exponential pause with jitter within a total limit ([numbers](docs/specs/02-contracts.md#6-timeouts-and-retries)). A `POST` is never retried: it is not idempotent. When refreshing the cache fails, Next.js keeps serving the last good data. Verified on a build against the stub with a temporary `revalidate` of 15 s: after the API started to answer 500, the list, a prerendered post and a post cached on request returned 200 with `x-nextjs-cache: STALE` and the previous data, with one background refresh of three attempts. Without a cache entry the page shows an error page whose retry button requests the data again; Show More and the form show a notification.
- **No circuit breaker.** Its state would live in the memory of one process, cached reads already wait before retrying after a failure, and it would only protect Show More and the form at low traffic. It becomes worth it with several external APIs or noticeable traffic.
- **View transitions.** Next.js 16.5 needs no flag. After a click on a card whose post page the router has already loaded in the background, the card title moves into the heading of the post. Only that readiness decides: a click before the background load ends, or on a post whose loading state comes first, switches the page without the transition. Only a card link starts it (`transitionTypes`); the language switcher, Back and Forward do not. Reduced motion turns it off.
- **Accessibility.** After a click on a link inside the site or on a retry button, the focus moves to the main heading of the new page; Show More announces the loaded posts; reduced motion turns off animations. axe finds no violations in both languages on the three pages, the form with field errors, the error page and the not-found page.
- **Components: shadcn/ui.** The assignment allows any component library. shadcn/ui copies the components into `src/components/ui`, built on Base UI and styled with Tailwind, so they can be changed like our own code and only the used ones are added.
- **Layer boundaries.** Biome enforces the import rules of [the layers](docs/specs/03-layer-boundaries.md); a test runs it on violating files, and dependency-cruiser was not needed. The domain rules apply to the whole of `src` by default, so a new folder gets the strictest rules. Every file of `src/services` imports `server-only`, so the build fails if the API client reaches the browser.
- **Tests.** `domain`, `services` and `actions` are written test first, with 100% coverage and no surviving mutants. Pages are checked by e2e tests against a production build and a local API stub, because the browser does not see the server `fetch`; the quality of those tests is checked by manual mutations.
- **Container.** A multi-stage build on `node:24-alpine` with the standalone output. The image runs as a non-root user and has a health check. `docker build .` needs no arguments and prerenders the pages with live data.

## Limitations

- Posts and comments are not translated; only the interface is.
- The API does not store comments, so an added comment disappears after a reload. Without JavaScript, keeping more than one added comment is not promised.
- If the API accepts a comment but the response is lost, the page says it was not added, and a repeated submission sends it again. With real storage this needs an idempotency key.
- The build calls the API, so `docker build` needs internet access.
- Show More is not cached: each click calls the API.
- After a retry on the error page fails, Back returns to the top of the list instead of the card that was clicked. Without the retry the place is kept; this looks like the behaviour of Next.js. Restoring the place ourselves would compete with the scroll restoration of Next.js on every Back.
- An address without a locale and with a dot in its first segment, such as `/foo.bar`, gets the built-in not-found page of Next.js, also with status 404.
- `/post-1%20` opens post 1: the path is decoded and the trailing space is lost. `/post-%ff` returns 500 instead of 404, because Next.js itself cannot decode it.
- Without JavaScript, when the API keeps failing, a post page that is not cached shows the loading text instead of the error page; the status, 500, is correct.
- `hreflang` links in the HTML are relative, because the site address is not configured. The `Link` header of next-intl has the full addresses.
- The not-found page has no language switcher: it does not know its address. A draft in the comment form is lost when the language changes. The comments page has no loading state.
- If you leave the list before the last Show More answers and come back, the focus moves to the first new card.
- e2e tests run only in Chromium; the view transition of long titles is not checked in Safari and Firefox.
- `npm audit` reports three moderate advisories in `minimatch`, a dependency of Stryker, with no fix available. Production dependencies have none (`npm audit --omit=dev`).
- Two `npm run smoke:docker` runs at the same time remove each other's container: it has a fixed name.

## Next steps

- **Honour `Retry-After`** on 429. Today a 429 gets the usual pause.
- **Animate the loading state into the post** (Suspense reveal), after checking that it keeps status 404.
- **Next major version of Next.js:** Partial Prefetching will always be on. Both the status 404 of an unknown post and the view transition will need to be checked again.
- **Circuit breaker**, once there are several external APIs or noticeable traffic.
- **Idempotency key** for comments, once they are stored.
