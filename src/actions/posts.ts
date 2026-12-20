'use server';

import { z } from 'zod';
import { getPosts } from '@/services/jsonplaceholder';

const offsetSchema = z.number().int().nonnegative();

export async function loadPosts(offset: number) {
  return getPosts(offsetSchema.parse(offset));
}
