import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ZodError } from 'zod';
import type { Comment } from '@/domain/comments';
import type { Post } from '@/domain/posts';
import {
  createComment,
  getComments,
  getPost,
  getPosts,
} from './jsonplaceholder';

const API = 'https://jsonplaceholder.typicode.com';

// The body of a Response is read once, so every call needs a new one.
function stubFetch(respond: () => Response) {
  const fetchMock = vi.fn<typeof fetch>(async () => respond());
  vi.stubGlobal('fetch', fetchMock);
  const sent = () =>
    fetchMock.mock.calls.map(([input, init]) => new Request(input, init));
  return {
    sent,
    requests: () => sent().map(({ method, url }) => `${method} ${url}`),
  };
}

type Attempt = { headersMs: number; bodyMs: number; status?: number };

// Like the real fetch, rejects with the abort reason while it waits for the
// headers or the body. The last attempt describes all the following ones.
function stubSlowFetch(data: unknown, attempts: [Attempt, ...Attempt[]]) {
  let current = attempts[0];
  const start = Date.now();
  const sentAt: number[] = [];
  const abortedAt: number[] = [];
  const wait = (ms: number, signal?: AbortSignal | null) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, ms);
      signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(signal.reason);
      });
    });
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (_input, init) => {
      sentAt.push(Date.now() - start);
      current = attempts.shift() ?? current;
      const { headersMs, bodyMs, status } = current;
      init?.signal?.addEventListener('abort', () => {
        abortedAt.push(Date.now() - start);
      });
      await wait(headersMs, init?.signal);
      const body = new ReadableStream({
        async start(controller) {
          await wait(bodyMs, init?.signal);
          controller.enqueue(new TextEncoder().encode(JSON.stringify(data)));
          controller.close();
        },
      });
      return new Response(body, {
        status,
        headers: { 'X-Total-Count': '100' },
      });
    }),
  );
  return { sentAt, abortedAt };
}

function postsFrom(firstId: number, count: number): Post[] {
  return Array.from({ length: count }, (_, index) => {
    const id = firstId + index;
    return { id, title: `Title ${id}`, body: `Body ${id}` };
  });
}

const calls = {
  getPosts: () => getPosts(0),
  getPost: () => getPost(1),
  getComments: () => getComments(1),
  createComment: () =>
    createComment(1, {
      name: 'Name',
      email: 'name@example.com',
      body: 'Body',
    }),
};

beforeEach(() => {
  vi.stubEnv('API_BASE_URL', undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('getPosts', () => {
  test('[AC-07.1] requests the first page and reports a next one', async () => {
    const posts = postsFrom(1, 12);
    const api = stubFetch(() =>
      Response.json(
        posts.map((post) => ({ ...post, userId: 1 })),
        { headers: { 'X-Total-Count': '100' } },
      ),
    );

    expect(await getPosts(0)).toEqual({ posts, hasMore: true });
    expect(api.requests()).toEqual([`GET ${API}/posts?_start=0&_limit=12`]);
  });

  test('[AC-07.1] requests the last page and reports no next one', async () => {
    const posts = postsFrom(97, 4);
    const api = stubFetch(() =>
      Response.json(posts, { headers: { 'X-Total-Count': '100' } }),
    );

    expect(await getPosts(96)).toEqual({ posts, hasMore: false });
    expect(api.requests()).toEqual([`GET ${API}/posts?_start=96&_limit=12`]);
  });

  test('[AC-07.1] reports a next page when one post is left', async () => {
    const posts = postsFrom(97, 3);
    stubFetch(() =>
      Response.json(posts, { headers: { 'X-Total-Count': '100' } }),
    );

    expect(await getPosts(96)).toEqual({ posts, hasMore: true });
  });

  test('[AC-07.1] accepts an empty list', async () => {
    stubFetch(() => Response.json([], { headers: { 'X-Total-Count': '0' } }));

    expect(await getPosts(0)).toEqual({ posts: [], hasMore: false });
  });

  test.each([null, '', 'x', '-1', '1.5', '7x'])(
    '[AC-07.2] rejects a response with X-Total-Count %j',
    async (total) => {
      stubFetch(() =>
        Response.json(postsFrom(1, 12), {
          headers: total === null ? {} : { 'X-Total-Count': total },
        }),
      );

      await expect(getPosts(0)).rejects.toBeInstanceOf(ZodError);
    },
  );
});

describe('getPost', () => {
  test('[AC-07.3] requests a post by id', async () => {
    const post: Post = { id: 1, title: 'Title 1', body: 'Body 1' };
    const api = stubFetch(() => Response.json({ ...post, userId: 1 }));

    expect(await getPost(1)).toEqual(post);
    expect(api.requests()).toEqual([`GET ${API}/posts/1`]);
  });

  test('[AC-07.3] preserves line breaks in the body', async () => {
    const post: Post = {
      id: 100,
      title: 'Title 100',
      body: 'First line\nSecond line',
    };
    const api = stubFetch(() => Response.json({ ...post, userId: 10 }));

    expect(await getPost(100)).toEqual(post);
    expect(api.requests()).toEqual([`GET ${API}/posts/100`]);
  });

  test('[AC-07.3] returns null for a post that does not exist', async () => {
    const api = stubFetch(() => Response.json({}, { status: 404 }));

    expect(await getPost(101)).toBeNull();
    expect(api.requests()).toEqual([`GET ${API}/posts/101`]);
  });
});

describe('getComments', () => {
  test('[AC-07.4] returns the comments of a post unchanged', async () => {
    // The limits and the trimming of the form do not apply to API responses.
    const comments: Comment[] = [
      {
        postId: 1,
        id: 1,
        name: 'Name 1',
        email: 'first@example.com',
        body: 'a'.repeat(1001),
      },
      {
        postId: 1,
        id: 2,
        name: `${'n'.repeat(100)} `,
        email: 'not an email ',
        body: 'Body 2 ',
      },
    ];
    const api = stubFetch(() =>
      Response.json(comments.map((comment) => ({ ...comment, userId: 1 }))),
    );

    expect(await getComments(1)).toEqual(comments);
    expect(api.requests()).toEqual([`GET ${API}/posts/1/comments`]);
  });

  test('[AC-07.4] accepts an empty list', async () => {
    const api = stubFetch(() => Response.json([]));

    expect(await getComments(101)).toEqual([]);
    expect(api.requests()).toEqual([`GET ${API}/posts/101/comments`]);
  });
});

describe('createComment', () => {
  const input = {
    name: 'Name',
    email: 'name@example.com',
    body: 'First line\nSecond line',
  };

  test('[AC-07.5] sends a comment as JSON and converts postId to a number', async () => {
    const api = stubFetch(() =>
      Response.json({ ...input, postId: '12', id: 501 }, { status: 201 }),
    );

    expect(await createComment(12, input)).toEqual({
      ...input,
      postId: 12,
      id: 501,
    });
    expect(api.requests()).toEqual([`POST ${API}/posts/12/comments`]);
    const [request] = api.sent();
    expect(request?.headers.get('content-type')).toBe('application/json');
    expect(await request?.json()).toEqual(input);
  });

  test.each([null, '', 'x7', '7x'])(
    '[AC-07.6] rejects a response with postId %j',
    async (postId) => {
      stubFetch(() =>
        Response.json({ ...input, postId, id: 501 }, { status: 201 }),
      );

      await expect(createComment(12, input)).rejects.toBeInstanceOf(ZodError);
    },
  );
});

describe('API errors', () => {
  test.each([
    ['getPosts', 500],
    ['getPosts', 404],
    ['getPost', 500],
    ['getPost', 400],
    ['getComments', 500],
    ['getComments', 404],
    ['createComment', 500],
    ['createComment', 404],
  ] as const)('[AC-07.6] %s rejects status %i', async (name, status) => {
    vi.useFakeTimers();
    stubFetch(() => new Response('Not JSON', { status }));

    await Promise.all([
      expect(calls[name]()).rejects.toMatchObject({
        name: 'ApiError',
        message: `API responded with status ${status}`,
      }),
      vi.runAllTimersAsync(),
    ]);
  });

  const post = { id: '1', title: 'Title 1', body: 'Body 1' };
  const comment = {
    postId: 1,
    id: '1',
    name: 'Name',
    email: 'name@example.com',
    body: 'Body',
  };

  test.each([
    ['getPosts', [post]],
    ['getPost', post],
    ['getComments', [comment]],
    ['createComment', comment],
  ] as const)('[AC-07.6] %s rejects a string id', async (name, response) => {
    stubFetch(() =>
      Response.json(response, { headers: { 'X-Total-Count': '100' } }),
    );

    await expect(calls[name]()).rejects.toBeInstanceOf(ZodError);
  });
});

describe('timeout', () => {
  const item = {
    postId: 1,
    id: 1,
    title: 'Title 1',
    name: 'Name',
    email: 'name@example.com',
    body: 'Body',
  };

  // Both responses take 4000 ms in total.
  test.each([
    ['getPosts', 'headers', 4000, 0, [item]],
    ['getPosts', 'body', 2000, 2000, [item]],
    ['getPost', 'headers', 4000, 0, item],
    ['getPost', 'body', 2000, 2000, item],
    ['getComments', 'headers', 4000, 0, [item]],
    ['getComments', 'body', 2000, 2000, [item]],
    ['createComment', 'headers', 4000, 0, item],
    ['createComment', 'body', 2000, 2000, item],
  ] as const)(
    '[AC-08.1] %s aborts an attempt that still waits for the %s at 3000 ms',
    async (name, _part, headersMs, bodyMs, data) => {
      vi.useFakeTimers();
      const api = stubSlowFetch(data, [{ headersMs, bodyMs }]);

      await Promise.all([
        expect(calls[name]()).rejects.toMatchObject({ name: 'TimeoutError' }),
        vi.runAllTimersAsync(),
      ]);
      expect(api.abortedAt[0]).toBe(3000);
    },
  );

  test.each([
    ['getPost', 200],
    ['getPost', 404],
    ['createComment', 500],
  ] as const)(
    '[AC-08.1] %s leaves no timer after status %i',
    async (name, status) => {
      vi.useFakeTimers();
      stubFetch(() => Response.json(item, { status }));

      await Promise.allSettled([calls[name]()]);

      expect(vi.getTimerCount()).toBe(0);
    },
  );
});

describe('retries', () => {
  const post: Post = { id: 1, title: 'Title 1', body: 'Body 1' };
  const comment: Comment = {
    postId: 1,
    id: 1,
    name: 'Name',
    email: 'name@example.com',
    body: 'Body',
  };

  test.each([
    ['getPosts', 503, [post], { posts: [post], hasMore: true }],
    ['getPost', 500, post, post],
    ['getPost', 503, post, post],
    ['getPost', 429, post, post],
    ['getComments', 503, [comment], [comment]],
  ] as const)(
    '[AC-08.2] %s repeats the request after status %i',
    async (name, status, data, expected) => {
      vi.useFakeTimers();
      const responses = [
        new Response('Not JSON', { status }),
        Response.json(data, { headers: { 'X-Total-Count': '100' } }),
      ];
      const api = stubFetch(() => responses.shift() ?? Response.error());

      await Promise.all([
        expect(calls[name]()).resolves.toEqual(expected),
        vi.runAllTimersAsync(),
      ]);
      const [first, second, ...rest] = api.requests();
      expect(second).toBe(first);
      expect(rest).toEqual([]);
    },
  );

  test.each([
    [
      'a network error',
      () => {
        throw new TypeError('fetch failed');
      },
    ],
    [
      'a connection lost in the body',
      () =>
        new Response(
          new ReadableStream({
            start: (controller) =>
              controller.error(new TypeError('terminated')),
          }),
        ),
    ],
  ])('[AC-08.2] repeats the request after %s', async (_failure, fail) => {
    vi.useFakeTimers();
    const responses = [fail, () => Response.json(post)];
    const api = stubFetch(() => responses.shift()?.() ?? Response.error());

    await Promise.all([
      expect(getPost(1)).resolves.toEqual(post),
      vi.runAllTimersAsync(),
    ]);
    expect(api.requests()).toEqual([
      `GET ${API}/posts/1`,
      `GET ${API}/posts/1`,
    ]);
  });

  test.each([
    ['headers', 4000, 0],
    ['body', 2000, 2000],
  ])(
    '[AC-08.2] repeats the request after a timeout of the %s',
    async (_part, headersMs, bodyMs) => {
      vi.useFakeTimers();
      const api = stubSlowFetch(post, [
        { headersMs, bodyMs },
        { headersMs: 0, bodyMs: 0 },
      ]);

      await Promise.all([
        expect(getPost(1)).resolves.toEqual(post),
        vi.runAllTimersAsync(),
      ]);
      expect(api.abortedAt).toEqual([3000]);
    },
  );

  test.each([
    [
      'getPost',
      'status 400',
      'ApiError',
      () => new Response('', { status: 400 }),
    ],
    [
      'getPost',
      'status 499',
      'ApiError',
      () => new Response('', { status: 499 }),
    ],
    [
      'getComments',
      'status 404',
      'ApiError',
      () => new Response('', { status: 404 }),
    ],
    ['getPost', 'malformed JSON', 'SyntaxError', () => new Response('{"id":')],
    [
      'getPost',
      'a string id',
      'ZodError',
      () => Response.json({ ...post, id: '1' }),
    ],
  ] as const)(
    '[AC-08.4] %s does not repeat the request after %s',
    async (name, _failure, error, respond) => {
      vi.useFakeTimers();
      const api = stubFetch(respond);

      await Promise.all([
        expect(calls[name]()).rejects.toMatchObject({ name: error }),
        vi.runAllTimersAsync(),
      ]);
      expect(api.requests()).toHaveLength(1);
    },
  );

  test.each([
    ['status 503', 'ApiError', () => new Response('Not JSON', { status: 503 })],
    [
      'a network error',
      'TypeError',
      () => {
        throw new TypeError('fetch failed');
      },
    ],
  ])(
    '[AC-08.4] createComment rejects at once, without a retry, after %s',
    async (_failure, error, respond) => {
      vi.useFakeTimers();
      const start = Date.now();
      const api = stubFetch(respond);

      await Promise.all([
        expect(calls.createComment()).rejects.toMatchObject({ name: error }),
        vi.runAllTimersAsync(),
      ]);
      expect(api.requests()).toEqual([`POST ${API}/posts/1/comments`]);
      expect(Date.now() - start).toBe(0);
    },
  );

  test('[AC-08.4] createComment does not repeat the request after a timeout', async () => {
    vi.useFakeTimers();
    const api = stubSlowFetch(comment, [{ headersMs: 4000, bodyMs: 0 }]);

    await Promise.all([
      expect(calls.createComment()).rejects.toMatchObject({
        name: 'TimeoutError',
      }),
      vi.runAllTimersAsync(),
    ]);
    expect(api.abortedAt).toEqual([3000]);
  });

  test('[AC-08.3] returns the post from the third attempt', async () => {
    vi.useFakeTimers();
    const statuses = [503, 503, 200];
    const api = stubFetch(() =>
      Response.json(post, { status: statuses.shift() }),
    );

    await Promise.all([
      expect(getPost(1)).resolves.toEqual(post),
      vi.runAllTimersAsync(),
    ]);
    expect(api.requests()).toHaveLength(3);
  });

  test('[AC-08.3] rejects with the last error after three attempts', async () => {
    vi.useFakeTimers();
    const statuses = [500, 502, 503, 200];
    const api = stubFetch(() =>
      Response.json(post, { status: statuses.shift() }),
    );

    await Promise.all([
      expect(getPost(1)).rejects.toMatchObject({
        name: 'ApiError',
        status: 503,
      }),
      vi.runAllTimersAsync(),
    ]);
    expect(api.requests()).toHaveLength(3);
  });

  test.each([
    { random: [0, 0], sentAt: [0, 200, 600] },
    // 0.995 keeps the pauses whole: a fake timer drops the fraction.
    { random: [0.995, 0.995], sentAt: [0, 399, 998] },
    { random: [0.5, 0], sentAt: [0, 300, 700] },
  ])(
    '[AC-08.5] sends the attempts at $sentAt ms when the random parts are $random',
    async ({ random, sentAt }) => {
      vi.useFakeTimers();
      vi.spyOn(Math, 'random').mockImplementation(() => random.shift() ?? 0);
      const start = Date.now();
      const actual: number[] = [];
      stubFetch(() => {
        actual.push(Date.now() - start);
        return new Response('Not JSON', { status: 503 });
      });

      await Promise.all([
        expect(getPost(1)).rejects.toMatchObject({ status: 503 }),
        vi.runAllTimersAsync(),
      ]);
      expect(actual).toEqual(sentAt);
      // No pause follows the last attempt.
      expect(Date.now() - start).toBe(sentAt.at(-1));
    },
  );

  test.each([
    {
      failure: 'timeouts',
      attempt: { headersMs: 4000, bodyMs: 0 },
      error: 'TimeoutError',
      sentAt: [0, 3200],
    },
    {
      failure: 'slow errors',
      attempt: { headersMs: 2900, bodyMs: 0, status: 503 },
      error: 'ApiError',
      sentAt: [0, 3100],
    },
  ])(
    '[AC-08.6] gives up within 7000 ms after $failure',
    async ({ attempt, error, sentAt }) => {
      vi.useFakeTimers();
      vi.spyOn(Math, 'random').mockReturnValue(0);
      // performance.now() starts from 0, which would hide a wrong start time.
      vi.advanceTimersByTime(1000);
      const start = Date.now();
      const api = stubSlowFetch(post, [attempt]);

      await Promise.all([
        expect(getPost(1)).rejects.toMatchObject({ name: error }),
        vi.runAllTimersAsync(),
      ]);
      expect(api.sentAt).toEqual(sentAt);
      expect(Date.now() - start).toBeLessThanOrEqual(7000);
    },
  );

  // With the second pause of 400 ms, 3400 ms are left for two failures.
  test.each([
    {
      name: 'starts an attempt that just fits',
      secondMs: 1700,
      error: 'TimeoutError',
      sentAt: [0, 1900, 4000],
      finishedAt: 7000,
    },
    {
      name: 'rejects at once when 1 ms is missing',
      secondMs: 1701,
      error: 'ApiError',
      sentAt: [0, 1900],
      finishedAt: 3601,
    },
  ])('[AC-08.7] $name', async ({ secondMs, error, sentAt, finishedAt }) => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const start = Date.now();
    const api = stubSlowFetch(post, [
      { headersMs: 1700, bodyMs: 0, status: 503 },
      { headersMs: secondMs, bodyMs: 0, status: 503 },
      { headersMs: 4000, bodyMs: 0 },
    ]);

    await Promise.all([
      expect(getPost(1)).rejects.toMatchObject({ name: error }),
      vi.runAllTimersAsync(),
    ]);
    expect(api.sentAt).toEqual(sentAt);
    expect(Date.now() - start).toBe(finishedAt);
  });

  test('[AC-08.1] gives a repeated request its own timeout', async () => {
    vi.useFakeTimers();
    // Each attempt fits in 3000 ms, both together do not.
    stubSlowFetch(post, [
      { headersMs: 2000, bodyMs: 0, status: 503 },
      { headersMs: 2000, bodyMs: 0 },
    ]);

    await Promise.all([
      expect(getPost(1)).resolves.toEqual(post),
      vi.runAllTimersAsync(),
    ]);
  });
});

describe('API_BASE_URL', () => {
  const post: Post = { id: 1, title: 'Title 1', body: 'Body 1' };
  const input = { name: 'Name', email: 'name@example.com', body: 'Body' };

  test.each([
    {
      name: 'getPosts',
      call: () => getPosts(0),
      response: [post],
      request: 'GET http://stub/posts?_start=0&_limit=12',
    },
    {
      name: 'getPost',
      call: () => getPost(1),
      response: post,
      request: 'GET http://stub/posts/1',
    },
    {
      name: 'getComments',
      call: () => getComments(1),
      response: [],
      request: 'GET http://stub/posts/1/comments',
    },
    {
      name: 'createComment',
      call: () => createComment(1, input),
      response: { ...input, postId: '1', id: 501 },
      request: 'POST http://stub/posts/1/comments',
    },
  ])(
    '[AC-07.7] $name sends the request to the configured address',
    async ({ call, response, request }) => {
      vi.stubEnv('API_BASE_URL', 'http://stub');
      const api = stubFetch(() =>
        Response.json(response, { headers: { 'X-Total-Count': '1' } }),
      );

      await call();

      expect(api.requests()).toEqual([request]);
    },
  );

  test('[AC-07.7] ignores a trailing slash in the address', async () => {
    vi.stubEnv('API_BASE_URL', 'http://stub/');
    const api = stubFetch(() => Response.json(post));

    await getPost(1);

    expect(api.requests()).toEqual(['GET http://stub/posts/1']);
  });

  test.each([undefined, ''])(
    '[AC-07.7] uses the public API when the address is %j',
    async (address) => {
      vi.stubEnv('API_BASE_URL', address);
      const api = stubFetch(() => Response.json(post));

      await getPost(1);

      expect(api.requests()).toEqual([`GET ${API}/posts/1`]);
    },
  );
});
