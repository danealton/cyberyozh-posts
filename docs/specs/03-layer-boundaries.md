# Layer boundaries: CyberYozh Posts

Layers of the application and the dependency rules enforced by the linter.

---

## 1. Layers

Dependencies point only towards the domain:

```text
src/app, src/components, src/i18n, src/lib, src/proxy.ts     presentation and routing
                      ▼
src/actions                                                  Server Actions
                      ▼
src/services                                                 API client
                      ▼
src/domain                                                   pure rules
```

A layer may skip the one below it: pages call `services` directly.

1. **Domain** (`src/domain`):
   - URL format and the list of locales, snippet, merging of post pages, comment form schema, `Post` and `Comment` types;
   - pure TypeScript and Zod; no interface texts, only error codes.
2. **Services** (`src/services`):
   - HTTP client, response schemas, API errors, timeouts and retries;
   - the only place that reads `API_BASE_URL`;
   - server only: every file starts with `import 'server-only'`.
3. **Actions** (`src/actions`):
   - `posts.ts` (`loadPosts`) and `comments.ts` (`addComment`) have the `'use server'` directive;
   - `state.ts` has no directive and holds the type, the schema and the initial value of the `addComment` state. A `'use server'` file can export only async functions.
4. **Presentation** (`src/app`, `src/components`, `src/i18n`, `src/lib`, `src/proxy.ts`):
   - pages, components, dictionaries, caching and translation of error codes;
   - `src/lib` holds only the class name helper of shadcn/ui;
   - `proxy.ts` runs the next-intl middleware, then rewrites or redirects. It does not parse URLs itself: the domain does.

---

## 2. Rules

| Layer                            | May import                                                     | Must not import                                                                          |
| :------------------------------- | :------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| `domain`                         | `zod`, `domain`                                                | `react`, `react-dom`, `next`, `next-intl`, every other layer                             |
| `services`                       | `zod`, `server-only`, `domain`, `services`                     | `react`, `react-dom`, `next`, `next-intl`, `actions`, `app`, `components`, `i18n`, `lib` |
| `actions`                        | `zod`, `domain`, `services`, `actions`                         | `react`, `react-dom`, `next`, `next-intl`, `app`, `components`, `i18n`, `lib`            |
| `components`                     | `domain`, `actions`, `i18n`, `lib`, `components`, UI libraries | `app`; `services`: components get data from pages and actions                            |
| `app`, `i18n`, `lib`, `proxy.ts` | Everything                                                     | —                                                                                        |

- The rules cover both aliases (`@/services/…`) and relative paths (`../services/…`). In layers with restrictions every path with `..` is forbidden (`..`, `./../x`, `@/domain/../x`), even inside the layer: use the alias.
- A folder or file of `src` that is not listed above follows the rules of `domain`, and only layers without restrictions may import it. To add or rename a layer, change the table and the linter configuration together.
- `domain` must not use the globals `fetch`, `window`, `document`, `process` and `Date`. Its functions depend only on their arguments.

---

## 3. Enforcement

- Biome checks the rules in the fast gate: `noRestrictedImports` and `noRestrictedGlobals`. The `domain` rules apply to the whole of `src`, and `overrides` loosen them for each listed layer. A new folder, a renamed layer or a typo in `overrides` therefore gets the strictest rules instead of none.
- A test runs Biome with the project configuration on files that break each rule and expects a diagnostic for every violation **[NFR-02]**. One of the files is in an unlisted folder: it proves that the rules apply by default.
- `import 'server-only'` in every file of `services` makes the build fail if the file reaches the browser, even through other modules or a file in `actions` that lacks `'use server'` **[NFR-05]**. The push gate therefore runs a production build. Without the marker the mistake would be silent: Next.js replaces `API_BASE_URL` with an empty string in the browser, and the client would call the public API.
- A unit test checks that every file of `services` has the marker, because a forgotten one breaks nothing visible **[NFR-05]**.

---

## 4. Test scope

| Code                                           | Check                                                                         |
| :--------------------------------------------- | :---------------------------------------------------------------------------- |
| `domain`, `services`, `actions`                | Unit tests with 100% coverage, mutation testing with no surviving mutants     |
| Dictionaries                                   | Unit tests: equal keys, plural forms                                          |
| `app`, `components`, `i18n`, `lib`, `proxy.ts` | e2e tests against a production build and the local API stub; manual mutations |
| API stub                                       | Unit test against the response schemas                                        |

Presentation is excluded from coverage and mutation testing: its behaviour depends on Next.js and the browser, so e2e tests check it. Both tools take the whole of `src` and list only these exclusions, so a new folder needs unit tests by default.
