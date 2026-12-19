import type { Post } from '@/domain/posts';

export async function getPosts(
  _offset: number,
): Promise<{ posts: Post[]; hasMore: boolean }> {
  throw new Error('Not implemented');
}
