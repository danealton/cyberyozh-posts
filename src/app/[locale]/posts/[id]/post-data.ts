import { cacheLife } from 'next/cache';
import { parseLegacyPostRoute } from '@/domain/routes';
import { getPost } from '@/services/jsonplaceholder';

export async function getCachedPost(id: number) {
  'use cache';
  cacheLife('api');
  return getPost(id);
}

/** Returns `null` for a malformed ID: `Number('01')` would open post 1. */
export async function readPostId(
  params: Promise<{ locale: string; id: string }>,
) {
  const { locale, id } = await params;
  return parseLegacyPostRoute(`/${locale}/posts/${id}`)?.id ?? null;
}
