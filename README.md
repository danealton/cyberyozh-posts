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

Then open <http://localhost:3000>. The standalone server takes its address only from the environment, not from flags, and listens on `0.0.0.0` by default. Do not use the host `127.0.0.1`, also not with `docker run -e HOSTNAME=127.0.0.1`: Next.js then treats the rewrite of next-intl as external, and the home page redirects to itself.

`npm run dev` starts the development server. The API address comes from `API_BASE_URL`, the public API by default ([configuration](docs/specs/02-contracts.md#7-configuration)).

## Checks

Install the git hooks once after cloning: `npm run hooks`. Every gate first refuses to run while there are unstaged or untracked changes.

- **Before a commit** (`commit-msg` hook): lint (Biome), types and unit tests with 100% coverage. A TDD red commit, marked with the trailer `TDD-Phase: red`, runs only lint and types.
- **Before a push** (`pre-push` hook, `npm run gate:push`): the same, plus the secret scan (gitleaks), Dockerfile lint and format (hadolint, dockerfmt), workflow lint (actionlint), mutation testing (Stryker) and e2e (Playwright). gitleaks, hadolint, dockerfmt and actionlint must be installed; e2e needs Chromium: `npm exec --no -- playwright install chromium`.
- **CI** (`.github/workflows/ci.yml`), on every push to `main` and every pull request: the full gate without e2e plus the dependency audit; e2e against the stub, with a trace of each failed test as an artifact; the Docker build and `npm run smoke:docker` against the live API.
- **Deploy**, by hand, from the repository root and only after CI has passed on the commit. It uploads only the committed files and records the commit in the deployment. The project must be linked once with `vercel link`.

  ```sh
  sha=$(git rev-parse HEAD)
  test "$(gh run list --commit "$sha" --workflow ci.yml --json conclusion -q '.[0].conclusion')" = success &&
    dir=$(mktemp -d)/cyberyozh-posts &&
    mkdir "$dir" && git archive HEAD | tar -x -C "$dir" && cp -R .vercel "$dir" &&
    (cd "$dir" && vercel deploy --prod --meta gitCommitSha="$sha")
  ```

- `npm run mutants:ui` mutates the code that only the e2e tests check and expects a named scenario to fail for each mutation; the list is in `tests/mutants/ui.ts`.
- `npm run contract` checks the live API against the response schemas, outside the gate: when a schema changes and before a release.

## Specification

- [Requirements](docs/specs/01-requirements.md): acceptance criteria (`AC-…`), non-functional requirements and failure behaviour. Every test names the criterion it checks.
- [Contracts](docs/specs/02-contracts.md): URL format, API, schemas, Server Actions, timeouts and retries, caching.
- [Layer boundaries](docs/specs/03-layer-boundaries.md): layers, import rules and what each kind of test covers.

## Decisions

- **Routing.** `src/domain/routes` is the only source of the URL format, with unit tests; `proxy.ts` runs next-intl, then rewrites the public paths and redirects the legacy `/posts/{id}`, but does not parse URLs itself. Which addresses return 404 is in [the requirements](docs/specs/01-requirements.md#req-routes-01-page-addresses).
- **Languages: next-intl.** It handles locale prefixes, ICU plurals and typed message keys, and works with Cache Components. English has no prefix, as in the assignment; Russian is under `/ru`. Locale detection and its cookie are off, so the URL alone selects the language and pages stay cacheable. The locale comes from `next/root-params`, with no extra flag in Next.js 16.5.2 (verified on a build). The language switcher is a server component that each page renders with its own public address: on prerendered pages the router knows only the internal path, such as `/posts/1`.
- **Data and caching.** Server Components read through `'use cache'` with one `cacheLife` profile ([caching](docs/specs/02-contracts.md#8-caching)). The home page and the first 12 posts with their comments are prerendered in both languages; other posts are rendered on their first request and served from the route cache after that. Show More is a Server Action without a cache.
- **Status 404 with a loading state.** After streaming starts, `notFound()` keeps status 200. The post layout therefore awaits `params` above `loading.tsx`, and `notFound()` sits in a `<Suspense>` whose fallback is the not-found page, so the status and the text are in the HTML even without JavaScript. Partial Prefetching is off: with it, an unknown post returned 200 on the first request (verified on a build against the stub).
- **Comment form.** A `<form action>` with a Server Action, so it works without JavaScript; with JavaScript the comment appears at once through `useOptimistic`. Added comments live in the action state, because the API does not store them.
- **Validation: Zod.** API responses are parsed at the boundary, so a changed format is an error instead of wrong data. The contract smoke test uses the same schemas, and the browser reuses the comment schema, so the rules live in one place. The cost is 35 KB gzipped, loaded on the comments page and when its link is prefetched.
- **Temporary API failures.** Every attempt has a timeout. A `GET` is retried after a 5xx or 429, a network error or a timeout, with an exponential pause with jitter, within a total limit; a `POST` is never retried, as it is not idempotent ([numbers](docs/specs/02-contracts.md#6-timeouts-and-retries)). When refreshing the cache fails, Next.js serves the last good data: verified on a build against the stub with a short `revalidate`: while the API answered 500, the list, a prerendered post and a post cached on request returned 200 with `x-nextjs-cache: STALE` and the previous data. Without a cache entry an error page offers a retry; Show More and the form show a notification.
- **No circuit breaker.** Its state would live in one process, cached reads already back off after a failure, and it would only protect Show More and the form at low traffic.
- **View transitions.** No flag in Next.js 16.5. After a click on a card whose post page is already loaded in the background, the card title moves into the heading of the post; otherwise, and for the language switcher, Back and Forward, the page switches without it.
- **Accessibility.** Focus, announcements and reduced motion follow [the requirements](docs/specs/01-requirements.md#req-a11y-09-focus-announcements-and-motion); axe finds no violations on the pages and states listed in [NFR-01](docs/specs/01-requirements.md#3-non-functional-requirements).
- **Components: shadcn/ui.** The assignment allows any library. shadcn/ui copies the components into `src/components/ui` (Base UI, Tailwind), so they change like our own code.
- **Layer boundaries.** Biome enforces [the layer rules](docs/specs/03-layer-boundaries.md), and a test proves it on violating files; dependency-cruiser was not needed. `server-only` in every file of `src/services` makes the build fail if the API client reaches the browser.
- **Tests.** `domain`, `services` and `actions` are written test first, with 100% coverage and no surviving mutants. Pages are checked by e2e tests against a production build and a local API stub, because the browser does not see the server `fetch`; those tests are checked by manual mutations.
- **Container.** Multi-stage, `node:24-alpine`, standalone output, a non-root user and a health check. `docker build .` needs no arguments and prerenders the pages with live data.

## Limitations

- Posts and comments are not translated; only the interface is.
- The API does not store comments: an added comment disappears after a reload, and without JavaScript only one is promised. If the API accepts a comment but the response is lost, the page says it was not added, and a repeated submission sends it again.
- The build calls the API, so `docker build` needs internet access. Show More is not cached.
- After a failed retry on the error page, Back returns to the top of the list instead of the clicked card. Without the retry the place is kept; this looks like the behaviour of Next.js.
- `/foo.bar` (no locale, a dot in the first segment) gets the built-in 404 page of Next.js. `/post-1%20` opens post 1, and `/post-%ff` returns 500, because Next.js cannot decode it.
- Without JavaScript, when the API keeps failing, an uncached post shows the loading text instead of the error page, with the correct status 500.
- `hreflang` links in the HTML are relative, because the site address is not configured; the `Link` header has the full addresses.
- The not-found page has no language switcher (it does not know its address), a form draft is lost when the language changes, and the comments page has no loading state.
- If you leave the list before the last Show More answers and come back, the focus moves to the first new card.
- e2e tests run only in Chromium; the view transition of long titles is not checked in Safari and Firefox.
- `npm audit` reports three moderate advisories in `minimatch`, a dependency of Stryker, with no fix; production dependencies have none.
- Two `npm run smoke:docker` runs at the same time remove each other's container.

## Next steps

- **Honour `Retry-After`** on 429. Today a 429 gets the usual pause.
- **Animate the loading state into the post** (Suspense reveal), after checking that it keeps status 404.
- **Next major version of Next.js:** Partial Prefetching will always be on, so the status 404 of an unknown post and the view transition need checking again.
- **Circuit breaker**, once there are several external APIs or noticeable traffic.
- **Idempotency key** for comments, once they are stored.
