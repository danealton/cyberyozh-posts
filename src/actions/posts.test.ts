import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ZodError } from 'zod';
import type { Post } from '@/domain/posts';
import { loadPosts } from './posts';

const API = 'https://jsonplaceholder.typicode.com';

function stubFetch(posts: Post[]) {
  const fetchMock = vi.fn<typeof fetch>(async () =>
    Response.json(posts, { headers: { 'X-Total-Count': '100' } }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.stubEnv('API_BASE_URL', undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('loadPosts', () => {
  test('[AC-02.2] returns the next page and reports one more', async () => {
    const posts = Array.from({ length: 12 }, (_, index) => {
      const id = index + 13;
      return { id, title: `Title ${id}`, body: `Body ${id}` };
    });
    const fetchMock = stubFetch(posts);

    expect(await loadPosts(12)).toEqual({ posts, hasMore: true });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${API}/posts?_start=12&_limit=12`,
    ]);
  });

  test('[AC-02.6] accepts a zero offset', async () => {
    stubFetch([]);

    expect(await loadPosts(0)).toEqual({ posts: [], hasMore: true });
  });

  test('[AC-02.6] returns no posts and no next page at the end of the list', async () => {
    stubFetch([]);

    expect(await loadPosts(100)).toEqual({ posts: [], hasMore: false });
  });

  test.each([
    { label: 'a negative number', offset: -1 },
    { label: 'a fraction', offset: 1.5 },
    { label: 'NaN', offset: Number.NaN },
    { label: 'a string of digits', offset: '12' },
  ])('[AC-02.6] rejects $label without calling the API', async ({ offset }) => {
    const fetchMock = stubFetch([]);

    await expect(loadPosts(offset as number)).rejects.toThrow(ZodError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
