import 'server-only';
import { z } from 'zod';
import type { Comment } from '@/domain/comments';
import type { Post } from '@/domain/posts';

const DEFAULT_BASE_URL = 'https://jsonplaceholder.typicode.com';

const postSchema = z.object({
  id: z.number(),
  title: z.string(),
  body: z.string(),
});

const totalCountSchema = z.string().regex(/^\d+$/).transform(Number);

const commentResponseSchema = z.object({
  postId: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  id: z.number(),
  name: z.string(),
  email: z.string(),
  body: z.string(),
});

class ApiError extends Error {
  override name = 'ApiError';

  constructor(status: number) {
    super(`API responded with status ${status}`);
  }
}

function request(path: string, init?: RequestInit): Promise<Response> {
  const baseUrl = process.env.API_BASE_URL || DEFAULT_BASE_URL;
  return fetch(`${baseUrl.replace(/\/$/, '')}${path}`, init);
}

async function read<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  if (!response.ok) throw new ApiError(response.status);
  return schema.parse(await response.json());
}

type PostsPage = { posts: Post[]; hasMore: boolean };

export async function getPosts(offset: number): Promise<PostsPage> {
  const response = await request(`/posts?_start=${offset}&_limit=12`);
  const posts = await read(response, postSchema.array());
  const total = totalCountSchema.parse(response.headers.get('X-Total-Count'));
  return { posts, hasMore: offset + posts.length < total };
}

export async function getPost(id: number): Promise<Post | null> {
  const response = await request(`/posts/${id}`);
  if (response.status === 404) return null;
  return read(response, postSchema);
}

export async function getComments(postId: number): Promise<Comment[]> {
  const response = await request(`/posts/${postId}/comments`);
  return read(response, commentResponseSchema.array());
}

export async function createComment(
  postId: number,
  input: Pick<Comment, 'name' | 'email' | 'body'>,
): Promise<Comment> {
  const response = await request(`/posts/${postId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return read(response, commentResponseSchema);
}
