# Contracts: CyberYozh Posts

URL format, API, data schemas, Server Actions, timeouts, configuration and caching.

---

## 1. URL format

| Page     | Public path                                     | Internal path                   |
| :------- | :---------------------------------------------- | :------------------------------ |
| List     | `/`, `/ru`                                      | `/{locale}`                     |
| Post     | `/post-{id}`, `/ru/post-{id}`                   | `/{locale}/posts/{id}`          |
| Comments | `/post-{id}-comments`, `/ru/post-{id}-comments` | `/{locale}/posts/{id}/comments` |

- `locale` is `en` (default) or `ru`.
- `id` matches `[1-9]\d*` and does not exceed `Number.MAX_SAFE_INTEGER`. A larger number would lose precision and point to another post.

`src/domain/routes` is the only source of this format:

```ts
type PostRoute = { locale: Locale; id: number; view: 'post' | 'comments' };

postPath(id: number, locale?: Locale): string;
commentsPath(id: number, locale?: Locale): string;
parsePostRoute(path: string): PostRoute | null;
parseLegacyPostRoute(path: string): PostRoute | null;
```

Both parsers receive a path that already has a locale, for example `/en/post-1` or `/en/posts/1`. They return `null` for anything that does not match completely.

---

## 2. API

| Request                                | Success                                                      | Other responses                 |
| :------------------------------------- | :----------------------------------------------------------- | :------------------------------ |
| `GET /posts?_start={offset}&_limit=12` | `200`, `Post[]`, header `X-Total-Count`                      | error                           |
| `GET /posts/{id}`                      | `200`, `Post`                                                | `404` → `null`; otherwise error |
| `GET /posts/{id}/comments`             | `200`, `Comment[]`; `[]` also for a post that does not exist | error                           |
| `POST /posts/{id}/comments`            | `201`, the sent fields with `postId` and `id`                | error                           |

- There is a next page when `offset + posts.length < X-Total-Count`.
- The `POST` request has `Content-Type: application/json` and the body `{ name, email, body }`.
- The `POST` response has `postId` as a string and always `id: 501`. The comment is not stored.

---

## 3. Data schemas

### API responses

| Schema          | Fields                                                                                             |
| :-------------- | :------------------------------------------------------------------------------------------------- |
| `Post`          | `id`: number, `title`: string, `body`: string                                                      |
| `Comment`       | `postId`: number, converted from a string if needed; `id`: number; `name`, `email`, `body`: string |
| `X-Total-Count` | Non-negative integer in a string                                                                   |

Unknown fields, such as `userId`, are dropped. The limits of the form do not apply to API responses.

### Comment form

Values are normalized first: `\r\n` becomes `\n`, then the ends are trimmed. Browsers submit a line break as `\r\n` but count it as one character in `maxlength`. Errors are codes; the interface translates them.

| Field   | Limit, characters  | Error codes                             |
| :------ | :----------------- | :-------------------------------------- |
| `name`  | 1–100              | `required`, `too_long`                  |
| `email` | 1–254, valid email | `required`, `invalid_email`, `too_long` |
| `body`  | 1–1000             | `required`, `too_long`                  |

The inputs have a `maxlength` equal to the upper limit. The server checks the limits regardless. An email over the limit gives only `too_long`, even if it is malformed.

---

## 4. Snippet

Limit: 100 characters, counted as `String.length`. The `…` is part of the limit.

1. Replace every run of whitespace with one space. The ends are not trimmed.
2. Return text of up to 100 characters unchanged.
3. Otherwise take the first 100 characters, cut them at the last space and append `…`.
4. If there is no space, or only a leading one, take the first 99 characters and append `…`.

---

## 5. Server Actions

A Server Action is a public entry point, so it validates every argument. A broken invariant throws an exception; a visitor's mistake or an API failure in the form becomes state.

### `loadPosts(offset)`

Returns `{ posts: Post[]; hasMore: boolean }`. Throws if `offset` is not a non-negative integer or the API fails. The result is not cached.

### `addComment(postId, prevState, formData)`

```ts
type AddedComment = { key: string; name: string; email: string; body: string };
type CommentValues = { name: string; email: string; body: string };
type FieldErrors = Partial<Record<keyof CommentValues, string[]>>;

type AddCommentState =
  | { status: 'idle'; comments: AddedComment[] }
  | { status: 'ok'; comments: AddedComment[] }
  | {
      status: 'error';
      comments: AddedComment[];
      values: CommentValues;
      fieldErrors: FieldErrors;
    }
  | {
      status: 'error';
      comments: AddedComment[];
      values: CommentValues;
      code: 'request_failed';
    };
```

| From | To                                    | Trigger                                                            |
| :--- | :------------------------------------ | :----------------------------------------------------------------- |
| —    | `idle`, no comments                   | The page opens                                                     |
| Any  | `ok`, the new comment is appended     | The API accepted the comment                                       |
| Any  | `error` with `fieldErrors`            | The form is invalid; the API is not called                         |
| Any  | `error` with `code: 'request_failed'` | Network error, timeout, unsuccessful status or unexpected response |

- `comments` holds all added comments and is never shortened by an error.
- `key` comes from `crypto.randomUUID()`, because the API returns the same `id` for every comment.
- `values` holds the submitted values. React resets the form after an action, so the fields take their default values from here.
- An invalid `postId`, a malformed `prevState`, or a form field that is missing or is not a string (for example, a file) throws an exception; the API is not called.

---

## 6. Timeouts and retries

| Parameter              | Value                                                                                        |
| :--------------------- | :------------------------------------------------------------------------------------------- |
| Timeout of one attempt | 3000 ms, from sending the request to the end of reading the body                             |
| Attempts for `GET`     | Up to 3                                                                                      |
| Attempts for `POST`    | 1                                                                                            |
| Pause before a retry   | `200 · 2ⁿ + random · 200` ms, where `n` is 0 for the first retry and `random` is in `[0, 1)` |
| Total limit for `GET`  | 7000 ms, from the start of the first attempt, including all attempts and pauses              |

**Retried:** 5xx, 429, network error, timeout. The last two include failures while reading the body.

**Not retried:** `POST`, other 4xx, malformed JSON, a response that does not match its schema.

A retry starts only if `elapsed + pause + 3000 ≤ 7000`. Otherwise the last error is thrown at once, without the pause. Every attempt therefore has its full timeout, and the total limit always holds.

| Scenario                     | Time                                                                                    | Attempts |
| :--------------------------- | :-------------------------------------------------------------------------------------- | :------: |
| Three immediate failures     | Pauses only: 600–1000 ms                                                                |    3     |
| Timeout, then a slow success | At most 3000 + 400 + 3000 = 6400 ms                                                     |    2     |
| Only timeouts                | At most 6400 ms; a third attempt could end after at least 9600 ms, so it is not started |    2     |

---

## 7. Configuration

| Variable       | Default                                | Description                                                                                                                     |
| :------------- | :------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------ |
| `API_BASE_URL` | `https://jsonplaceholder.typicode.com` | API address, read on the server during the build and at run time. An empty value means the default; a trailing slash is removed |

---

## 8. Caching

Pages read the list, a post and its comments through `'use cache'` with one `cacheLife` profile, `api`, defined in `next.config.ts`:

| Property     | Value     | Reason                                                                                                     |
| :----------- | :-------- | :--------------------------------------------------------------------------------------------------------- |
| `stale`      | 5 minutes | The Next.js default for the client cache                                                                   |
| `revalidate` | 1 day     | The API itself allows 12 hours (`max-age=43200`) and its data rarely changes                               |
| `expire`     | 1 year    | After this period a request waits for the API and fails with it, so a short value would expose API outages |

`loadPosts` and `addComment` are not cached.
