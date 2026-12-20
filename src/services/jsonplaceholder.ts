import 'server-only';
import { z } from 'zod';
import type { Comment } from '@/domain/comments';
import type { Post } from '@/domain/posts';

const DEFAULT_BASE_URL = 'https://jsonplaceholder.typicode.com';
const TIMEOUT_MS = 3000;
const MAX_ATTEMPTS = 3;
const PAUSE_MS = 200;
const TOTAL_LIMIT_MS = 7000;

const digitsSchema = z.string().regex(/^\d+$/).transform(Number);

const postSchema = z.object({
  id: z.number(),
  title: z.string(),
  body: z.string(),
});

const commentResponseSchema = z.object({
  postId: z.union([z.number(), digitsSchema]),
  id: z.number(),
  name: z.string(),
  email: z.string(),
  body: z.string(),
});

class ApiError extends Error {
  override name = 'ApiError';

  constructor(readonly status: number) {
    super(`API responded with status ${status}`);
  }
}

async function attempt<T>(
  path: string,
  handle: (response: Response) => Promise<T>,
  init?: RequestInit,
): Promise<T> {
  const baseUrl = process.env.API_BASE_URL || DEFAULT_BASE_URL;
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException(undefined, 'TimeoutError'));
  }, TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, {
      ...init,
      signal: controller.signal,
    });
    // The await keeps the timer running until the body is read.
    return await handle(response);
  } finally {
    clearTimeout(timer);
  }
}

function isTemporary(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status >= 500 || error.status === 429;
  }
  // A lost connection is a TypeError, in the body too.
  return (
    error instanceof TypeError ||
    (error instanceof Error && error.name === 'TimeoutError')
  );
}

async function request<T>(
  path: string,
  handle: (response: Response) => Promise<T>,
): Promise<T> {
  const start = performance.now();
  for (let number = 1; ; number++) {
    try {
      return await attempt(path, handle);
    } catch (error) {
      if (number === MAX_ATTEMPTS || !isTemporary(error)) throw error;
      const pause = PAUSE_MS * 2 ** (number - 1) + Math.random() * PAUSE_MS;
      const elapsed = performance.now() - start;
      if (elapsed + pause + TIMEOUT_MS > TOTAL_LIMIT_MS) throw error;
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
  }
}

async function read<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  if (!response.ok) throw new ApiError(response.status);
  return schema.parse(await response.json());
}

type PostsPage = { posts: Post[]; hasMore: boolean };

export function getPosts(offset: number): Promise<PostsPage> {
  return request(`/posts?_start=${offset}&_limit=12`, async (response) => {
    const posts = await read(response, postSchema.array());
    const total = digitsSchema.parse(response.headers.get('X-Total-Count'));
    return { posts, hasMore: offset + posts.length < total };
  });
}

export function getPost(id: number): Promise<Post | null> {
  return request(`/posts/${id}`, async (response) => {
    if (response.status === 404) return null;
    return read(response, postSchema);
  });
}

export function getComments(postId: number): Promise<Comment[]> {
  return request(`/posts/${postId}/comments`, (response) =>
    read(response, commentResponseSchema.array()),
  );
}

export function createComment(
  postId: number,
  input: Pick<Comment, 'name' | 'email' | 'body'>,
): Promise<Comment> {
  return attempt(
    `/posts/${postId}/comments`,
    (response) => read(response, commentResponseSchema),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
}
