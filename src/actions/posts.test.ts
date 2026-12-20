import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { loadPosts } from './posts';

const API = 'https://jsonplaceholder.typicode.com';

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
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Response.json(posts, { headers: { 'X-Total-Count': '100' } }),
    );
    vi.stubGlobal('fetch', fetchMock);

    expect(await loadPosts(12)).toEqual({ posts, hasMore: true });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${API}/posts?_start=12&_limit=12`,
    ]);
  });
});
