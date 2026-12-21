/**
 * The contract smoke: the service parses the responses of the live
 * JSONPlaceholder with the same schemas as in the app. Outside the gate; run it
 * when a schema changes and before a release: `npm run contract`.
 */
import { beforeAll, expect, test, vi } from 'vitest';
import {
  createComment,
  getComments,
  getPost,
  getPosts,
} from '@/services/jsonplaceholder';

beforeAll(() => {
  // Empty means the live API, even if the shell points to the stub.
  vi.stubEnv('API_BASE_URL', '');
});

test('[NFR-04] GET /posts matches the schema and has X-Total-Count', async () => {
  const { posts, hasMore } = await getPosts(0);

  expect(posts).toHaveLength(12);
  expect(hasMore).toBe(true);
});

test('[NFR-04] GET /posts/{id} matches the schema', async () => {
  expect(await getPost(1)).toMatchObject({ id: 1 });
});

test('[NFR-04] GET /posts/{id} of a missing post responds with 404', async () => {
  expect(await getPost(101)).toBeNull();
});

test('[NFR-04] GET /posts/{id}/comments matches the schema', async () => {
  const comments = await getComments(1);

  expect(comments).not.toEqual([]);
  expect(comments.every((comment) => comment.postId === 1)).toBe(true);
});

test('[NFR-04] POST /posts/{id}/comments matches the schema', async () => {
  const input = { name: 'Contract', email: 'contract@example.com', body: 'Hi' };

  expect(await createComment(1, input)).toMatchObject({ postId: 1, ...input });
});
