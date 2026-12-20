import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import {
  createComment,
  getComments,
  getPost,
  getPosts,
} from '@/services/jsonplaceholder';
import { createStub } from './stub/server';

const stub = createStub();

beforeAll(async () => {
  // A free port: the default one is busy during `npm run stub` and e2e.
  stub.listen(0, '127.0.0.1');
  await once(stub, 'listening');
  const { port } = stub.address() as AddressInfo;
  vi.stubEnv('API_BASE_URL', `http://127.0.0.1:${port}`);
});

afterAll(async () => {
  vi.unstubAllEnvs();
  stub.close();
  await once(stub, 'close');
});

test('[AC-07.8] returns a full first page and reports a next one', async () => {
  const { posts, hasMore } = await getPosts(0);

  expect(posts).toHaveLength(12);
  expect(hasMore).toBe(true);
});

test('[AC-07.8] returns a post by id', async () => {
  expect(await getPost(1)).toMatchObject({ id: 1 });
});

test('[AC-07.8] returns null for a post that does not exist', async () => {
  expect(await getPost(101)).toBeNull();
});

test('[AC-07.8] returns the comments of a post', async () => {
  expect(await getComments(1)).not.toEqual([]);
});

test('[AC-07.8] returns a created comment with a numeric postId', async () => {
  const input = { name: 'Name', email: 'name@example.com', body: 'Body' };

  expect(await createComment(1, input)).toEqual({
    ...input,
    postId: 1,
    id: 501,
  });
});
