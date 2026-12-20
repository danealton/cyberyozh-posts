import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { addComment } from './comments';
import { initialState } from './state';

const API = 'https://jsonplaceholder.typicode.com';

// Like the real API, returns the sent fields and the same id every time.
function stubFetch() {
  const fetchMock = vi.fn<typeof fetch>(async (_input, init) =>
    Response.json(
      { ...JSON.parse(String(init?.body)), postId: '7', id: 501 },
      { status: 201 },
    ),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function formOf(values: Record<string, string>): FormData {
  const formData = new FormData();
  for (const [name, value] of Object.entries(values)) {
    formData.set(name, value);
  }
  return formData;
}

beforeEach(() => {
  vi.stubEnv('API_BASE_URL', undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('addComment', () => {
  test('[AC-05.1] sends a valid comment without the spaces around it and adds it to the state', async () => {
    const fetchMock = stubFetch();
    const comment = { name: 'Ann', email: 'ann@example.com', body: 'Hello' };

    const state = await addComment(
      7,
      initialState,
      formOf({ name: ' Ann ', email: ' ann@example.com ', body: ' Hello ' }),
    );

    expect(state).toEqual({
      status: 'ok',
      comments: [{ key: expect.any(String), ...comment }],
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(`${init?.method} ${url}`).toBe(`POST ${API}/posts/7/comments`);
    expect(JSON.parse(String(init?.body))).toEqual(comment);
  });

  test('[AC-05.2] adds a second comment after the first one with its own key', async () => {
    stubFetch();
    const first = { name: 'Ann', email: 'ann@example.com', body: 'Hello' };
    const second = { name: 'Bob', email: 'bob@example.com', body: 'Hi' };

    const state = await addComment(7, initialState, formOf(first));
    const { comments } = await addComment(7, state, formOf(second));

    expect(comments).toEqual([
      { key: expect.any(String), ...first },
      { key: expect.any(String), ...second },
    ]);
    expect(comments[0].key).not.toBe(comments[1].key);
  });
});
