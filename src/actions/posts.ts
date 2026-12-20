'use server';

import { getPosts } from '@/services/jsonplaceholder';

export async function loadPosts(offset: number) {
  return getPosts(offset);
}
