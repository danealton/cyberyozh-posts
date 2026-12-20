import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ZodError } from 'zod';
import { addComment } from './comments';
import { type AddCommentState, initialState } from './state';

const API = 'https://jsonplaceholder.typicode.com';

// Like the real API, returns the sent fields and the same id every time.
const echo: typeof fetch = async (_input, init) =>
  Response.json(
    { ...JSON.parse(String(init?.body)), postId: '7', id: 501 },
    { status: 201 },
  );

function stubFetch(respond = echo) {
  const fetchMock = vi.fn(respond);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function formOf(values: Record<string, string | File>): FormData {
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

  test('[AC-05.4] returns the errors and the entered values of an invalid form without calling the API', async () => {
    const fetchMock = stubFetch();
    const comments = [
      { key: 'first', name: 'Ann', email: 'ann@example.com', body: 'Hello' },
    ];
    const values = { name: '', email: 'x', body: '  ' };

    const state = await addComment(
      7,
      { status: 'ok', comments },
      // Without JavaScript, React adds its own hidden fields to the form.
      formOf({ ...values, $ACTION_KEY: 'k1' }),
    );

    expect(state).toEqual({
      status: 'error',
      comments,
      values,
      fieldErrors: {
        name: ['required'],
        email: ['invalid_email'],
        body: ['required'],
      },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each<{ label: string; respond: typeof fetch }>([
    {
      label: 'the API responds with status 503',
      respond: async () => Response.json({}, { status: 503 }),
    },
    {
      label: 'the API is unreachable',
      respond: async () => {
        throw new TypeError('fetch failed');
      },
    },
    {
      label: 'the API returns an unexpected response',
      respond: async () => Response.json({}, { status: 201 }),
    },
  ])(
    '[AC-05.5] returns the entered values after one request when $label',
    async ({ respond }) => {
      const fetchMock = stubFetch(respond);
      const comments = [
        { key: 'first', name: 'Ann', email: 'ann@example.com', body: 'Hello' },
      ];
      const values = { name: ' Bob ', email: 'bob@example.com', body: 'Hi ' };

      const state = await addComment(
        7,
        { status: 'ok', comments },
        formOf(values),
      );

      expect(state).toEqual({
        status: 'error',
        comments,
        values,
        code: 'request_failed',
      });
      expect(fetchMock).toHaveBeenCalledOnce();
    },
  );

  test.each([
    { label: 'a zero post ID', postId: 0 },
    { label: 'a negative post ID', postId: -1 },
    { label: 'a fractional post ID', postId: 1.5 },
    { label: 'NaN as the post ID', postId: Number.NaN },
    { label: 'a post ID in a string', postId: '7' },
  ])('[AC-05.7] rejects $label without calling the API', async ({ postId }) => {
    const fetchMock = stubFetch();
    const values = { name: 'Ann', email: 'ann@example.com', body: 'Hello' };

    await expect(
      addComment(postId as number, initialState, formOf(values)),
    ).rejects.toThrow(ZodError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each([
    { label: 'null', prevState: null },
    {
      label: 'an unknown status',
      prevState: { status: 'unknown', comments: [] },
    },
    {
      label: 'a comment without a key',
      prevState: {
        status: 'ok',
        comments: [{ name: 'Ann', email: 'ann@example.com', body: 'Hello' }],
      },
    },
    {
      label: 'an error without the entered values',
      prevState: { status: 'error', comments: [], code: 'request_failed' },
    },
  ])(
    '[AC-05.7] rejects $label in the previous state without calling the API',
    async ({ prevState }) => {
      const fetchMock = stubFetch();
      const values = { name: 'Ann', email: 'ann@example.com', body: 'Hello' };

      await expect(
        addComment(7, prevState as AddCommentState, formOf(values)),
      ).rejects.toThrow(ZodError);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  test.each<{ label: string; values: Record<string, string | File> }>([
    {
      label: 'a form without the email',
      values: { name: 'Ann', body: 'Hello' },
    },
    {
      label: 'a file instead of the text',
      values: {
        name: 'Ann',
        email: 'ann@example.com',
        body: new File(['Hello'], 'hello.txt'),
      },
    },
    {
      label: 'an empty name in a form without the email',
      values: { name: '', body: 'Hello' },
    },
  ])('[AC-05.7] rejects $label without calling the API', async ({ values }) => {
    const fetchMock = stubFetch();

    await expect(addComment(7, initialState, formOf(values))).rejects.toThrow(
      ZodError,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each([
    { label: 'post ID', postId: 0, prevState: initialState },
    { label: 'previous state', postId: 7, prevState: null },
  ])(
    '[AC-05.7] rejects an invalid $label even when the form is empty',
    async ({ postId, prevState }) => {
      const fetchMock = stubFetch();
      const values = { name: '', email: '', body: '' };

      await expect(
        addComment(postId, prevState as AddCommentState, formOf(values)),
      ).rejects.toThrow(ZodError);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  test('[AC-05.4] accepts a corrected form after an invalid one', async () => {
    stubFetch();
    const first = { name: 'Ann', email: 'ann@example.com', body: 'Hello' };
    const second = { name: 'Bob', email: 'bob@example.com', body: 'Hi' };

    const added = await addComment(7, initialState, formOf(first));
    const invalid = await addComment(7, added, formOf({ ...second, name: '' }));
    const state = await addComment(7, invalid, formOf(second));

    expect(invalid).toHaveProperty('fieldErrors');
    expect(state).toEqual({
      status: 'ok',
      comments: [...added.comments, { key: expect.any(String), ...second }],
    });
  });

  test('[AC-05.5] accepts the same form after an API failure', async () => {
    const first = { name: 'Ann', email: 'ann@example.com', body: 'Hello' };
    const second = { name: 'Bob', email: 'bob@example.com', body: 'Hi' };

    stubFetch();
    const added = await addComment(7, initialState, formOf(first));
    stubFetch(async () => Response.json({}, { status: 503 }));
    const failed = await addComment(7, added, formOf(second));
    stubFetch();
    const state = await addComment(7, failed, formOf(second));

    expect(failed).toHaveProperty('code', 'request_failed');
    expect(state).toEqual({
      status: 'ok',
      comments: [...added.comments, { key: expect.any(String), ...second }],
    });
  });
});
