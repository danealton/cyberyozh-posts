# Requirements: CyberYozh Posts

A website that shows posts and comments from JSONPlaceholder and lets a visitor add a comment.

Every acceptance criterion has a stable ID. At least one test must name each ID.

---

## 1. Context

The site has three pages: a list of posts, a post and its comments. All data comes from the [JSONPlaceholder](https://jsonplaceholder.typicode.com/) API, which the server calls; the browser never does. The page URLs are fixed by the assignment: `/`, `/post-{id}` and `/post-{id}-comments`.

### Terms

| Term          | Meaning                                                          |
| :------------ | :--------------------------------------------------------------- |
| API           | JSONPlaceholder, or the local stub that replaces it in e2e tests |
| Snippet       | The shortened text of a post on its card                         |
| Added comment | A comment the visitor has submitted on the current page          |
| Attempt       | One HTTP request to the API; the first request is attempt 1      |
| Retry         | Any attempt after the first                                      |
| Legacy path   | `/posts/{id}` or `/posts/{id}/comments`                          |

### Guarantees

- **Reads** are retried after temporary failures, within a total time limit.
- **Writes** are sent at most once per submission and are never retried automatically.
- **Durability:** none. The API accepts a comment but does not store it, so an added comment is visible until the page is reloaded.

### Non-goals

- Translating posts and comments: only the interface is translated.
- Storing comments, or editing and deleting them.
- Authentication.
- A circuit breaker.
- Honouring `Retry-After`.

---

## 2. Functional requirements

### [REQ-ROUTES-01] Page addresses

- **[AC-01.1]** `/`, `/post-{id}` and `/post-{id}-comments` open the list, the post and its comments in English, without a locale prefix.
- **[AC-01.2]** `/ru`, `/ru/post-{id}` and `/ru/post-{id}-comments` open the same pages in Russian.
- **[AC-01.3]** Links to posts and comments use the same format: no prefix for English, `/ru` for Russian.
- **[AC-01.4]** An unknown or malformed address returns status 404 and the not-found page: `/nope`, `/post-0`, `/post-01`, `/post-abc`, `/post-1-commentsx`, `/de/post-1`, or an ID above `Number.MAX_SAFE_INTEGER`. Its text and language are in the HTML from the server, so it works without JavaScript. Exception: an address without a locale and with a dot in its first segment, such as `/foo.bar`, looks like a file and gets the built-in page of Next.js, also with status 404.
- **[AC-01.5]** A valid legacy path redirects to the matching page and keeps the locale and the query: `/ru/posts/1/comments?x=1` → `/ru/post-1-comments?x=1`. A malformed legacy path returns 404.
- **[AC-01.6]** `/en/post-1` and `/post-1/` redirect to `/post-1`.
- **[AC-01.7]** Static files under `/_next` are served without rewriting.

### [REQ-LIST-02] List of posts

- **[AC-02.1]** The home page shows the first 12 posts as cards with a title, a snippet and a link to the post.
- **[AC-02.2]** Show More appends the next 12 posts and keeps the order. The button disappears when all posts are shown.
- **[AC-02.3]** No post appears twice. The button is disabled while a page is loading, so a double click loads one page.
- **[AC-02.4]** When loading more posts fails, a notification appears, the loaded posts stay and the button remains available.
- **[AC-02.5]** A snippet is at most 100 characters long, including the `…`, and ends with a whole word unless its first word alone exceeds the limit. Shorter text is unchanged. Line breaks become spaces. The exact rule is in [the contracts](02-contracts.md#4-snippet).
- **[AC-02.6]** A request for more posts with an offset that is not a non-negative integer is rejected without calling the API. An offset at the end of the list returns no posts and no next page.
- **[AC-02.7]** When all posts are shown, a text in place of the button says so.

### [REQ-POST-03] Post

- **[AC-03.1]** The page shows the title and the full text of the post with its line breaks.
- **[AC-03.2]** A button leads to the comments page of the same post in the same language.
- **[AC-03.3]** A post that does not exist returns status 404 and the not-found page.
- **[AC-03.4]** The document title contains the title of the post.
- **[AC-03.5]** When the API keeps failing, an error page with a retry button appears. Once the API has recovered, the button shows the post.
- **[AC-03.6]** A post that was not prerendered is served from the route cache from the second request on.
- **[AC-03.7]** After a click on a link to a post that is not ready yet, a loading state appears before the API answers.
- **[AC-03.8]** After a click on a card whose post page has already been loaded in the background, the title of the card moves into the heading of the post. When the post is not ready and the loading state of AC-03.7 appears first, the page switches without it, as do the language switcher, Back and Forward in the browser and browsers without the View Transitions API. Show More adds the cards without it.

### [REQ-COMMENTS-04] List of comments

- **[AC-04.1]** The page shows the title of the post and all its comments: name, email and text. It also shows the number of comments in the list, added ones included.
- **[AC-04.2]** The comments page of a post that does not exist returns status 404, although the API answers with an empty list.
- **[AC-04.3]** When the API keeps failing, the page shows the same error page with a retry button as in AC-03.5.

### [REQ-FORM-05] Add a comment

- **[AC-05.1]** After a valid submission the comment appears in the list, the form is cleared and a success notification is shown.
- **[AC-05.2]** A second submission adds a second comment; the first one stays.
- **[AC-05.3]** Spaces around each value are removed before validation, and a line break counts as one character. An empty field gives `required`, a malformed email gives `invalid_email`, a value over its limit gives `too_long`. An empty email gives only `required`.
- **[AC-05.4]** After an invalid submission each wrong field has `aria-invalid` and a message in the interface language, the entered values stay in the form, and nothing is sent to the API.
- **[AC-05.5]** When the API or the application itself fails, is unreachable or returns an unexpected response, the optimistic comment disappears, a notification says that the comment was not added, and the entered values stay in the form. The comment is sent once.
- **[AC-05.6]** Without JavaScript, a valid submission shows the comment, an invalid one shows the field errors, and an API failure shows a message and keeps the entered values. Keeping several added comments is not promised in this mode.
- **[AC-05.7]** A submission with an invalid post ID, a malformed previous state, or a form field that is missing or is not a string is rejected with an exception, without calling the API.
- **[AC-05.8]** With JavaScript, the comment appears in the list before the API answers.

### [REQ-I18N-06] Languages

- **[AC-06.1]** The URL alone selects the language: `/post-1` opens in English with any `Accept-Language`.
- **[AC-06.2]** The Russian pages have a fully Russian interface. The English and Russian dictionaries contain the same keys.
- **[AC-06.3]** The number of comments follows Russian plural rules: 1 комментарий, 2 комментария, 5 комментариев, 11 комментариев, 21 комментарий.
- **[AC-06.4]** `<html lang>` matches the language of the page.
- **[AC-06.5]** Each post page and each comments page links to its `en` and `ru` versions with `hreflang`.
- **[AC-06.6]** The list, the post page and the comments page have a language switcher. It opens the same page in the other language. The not-found page has none: it does not know its address.

### [REQ-API-07] API client

- **[AC-07.1]** A page of posts is requested by offset and limit. `X-Total-Count` determines whether there is a next page.
- **[AC-07.2]** A missing or non-numeric `X-Total-Count` is an error, not the end of the list.
- **[AC-07.3]** A post is requested by ID and its line breaks are preserved. Status 404 gives `null`.
- **[AC-07.4]** Comments are requested by post ID; an empty list is valid.
- **[AC-07.5]** A new comment is sent as JSON. The string `postId` in the response is converted to a number.
- **[AC-07.6]** Any other unsuccessful status is an API error. A response that does not match its schema is a validation error.
- **[AC-07.7]** The API address comes from `API_BASE_URL`. An unset or empty variable means the public API; a trailing slash is ignored.
- **[AC-07.8]** The responses of the local stub match the same schemas as the responses of the public API.

### [REQ-RETRY-08] Temporary API failures

The numbers are in [the contracts](02-contracts.md#6-timeouts-and-retries).

- **[AC-08.1]** An attempt that exceeds its timeout is aborted, whether it is waiting for the headers or the body. No timer is left after a completed request.
- **[AC-08.2]** A read is retried after a 5xx or 429 response, a network error or a timeout.
- **[AC-08.3]** After three failed attempts the last error reaches the caller.
- **[AC-08.4]** Writes, other 4xx responses and responses that fail validation are not retried.
- **[AC-08.5]** The pause before a retry grows exponentially and has a random part.
- **[AC-08.6]** All attempts and pauses together fit in the total time limit.
- **[AC-08.7]** A retry that might not fit in the remaining time is not started, and the last error reaches the caller.

### [REQ-A11Y-09] Focus, announcements and motion

- **[AC-09.1]** After a click on a link inside the site or on the retry button, the keyboard focus moves to the main heading of the page that opens: the list, a post, the comments or the error page. If a loading state comes first, the focus moves when the heading appears. The language switcher is such a link.
- **[AC-09.2]** On the first load of a page and after Back or Forward in the browser, the focus stays where the browser puts it.
- **[AC-09.3]** After Show More, a screen reader announces how many posts were added; after the last ones, also that all posts are shown.
- **[AC-09.4]** After Show More the focus stays on the button. When the last posts load and the button disappears, the focus moves to the first new card.
- **[AC-09.5]** When the system asks for reduced motion, the pages have no animations or transitions.

---

## 3. Non-functional requirements

| ID                                  | Requirement                                                                                                                               | Check                                                                                                 |
| :---------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------- |
| **[NFR-01]** Accessibility          | axe finds no violations, in both languages, on the three pages, the comment form with field errors, the error page and the not-found page | e2e                                                                                                   |
| **[NFR-02]** Layer boundaries       | The linter rejects every import and global forbidden by [the layer rules](03-layer-boundaries.md)                                         | Test that runs the linter on violating files                                                          |
| **[NFR-03]** Container              | `docker build .` needs no arguments; the container runs as a non-root user, becomes healthy and serves the three pages                    | Smoke script                                                                                          |
| **[NFR-04]** API compatibility      | The public API matches the response schemas                                                                                               | Smoke test outside the gate, run when a schema changes and before a release                           |
| **[NFR-05]** Server-only API client | No module of `src/services` can reach the browser                                                                                         | Unit test that every file has the `server-only` marker; the production build fails on a client import |

---

## 4. Failure behaviour

| Failure                                            | Behaviour                                                                                                                                 | Criteria         |
| :------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- | :--------------- |
| The API fails briefly during a read                | The read is retried and the page opens                                                                                                    | AC-08.2          |
| The API keeps failing on a page that is not cached | Error page with a retry button                                                                                                            | AC-03.5, AC-04.3 |
| The API fails on Show More                         | Notification; the loaded posts stay                                                                                                       | AC-02.4          |
| The API fails on a comment                         | Notification; the entered values stay; no automatic retry                                                                                 | AC-05.5          |
| The API accepts a comment but the response is lost | The same notification, which stays true: the comment is not on the page. A repeated submission may send it twice; the page shows one copy | AC-05.5          |
| The API hangs                                      | Each attempt is aborted; a read ends within the total limit                                                                               | AC-08.1, AC-08.6 |
| The API changes its response format                | Validation error instead of wrong data                                                                                                    | AC-07.6          |
