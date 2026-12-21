import type { Metadata } from 'next';
import { cacheLife } from 'next/cache';
import { getLocale, getTranslations } from 'next-intl/server';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { PostList } from '@/components/posts/post-list';
import { DEFAULT_LOCALE } from '@/domain/routes';
import { getPosts } from '@/services/jsonplaceholder';

async function getFirstPosts() {
  'use cache';
  cacheLife('api');
  return getPosts(0);
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations({ locale, namespace: 'Posts' });
  return { title: t('title'), description: t('description') };
}

export default async function Home() {
  const locale = await getLocale();
  const t = await getTranslations({ locale, namespace: 'Posts' });
  const { posts, hasMore } = await getFirstPosts();
  return (
    <>
      <LocaleSwitcher
        path={(other) => (other === DEFAULT_LOCALE ? '/' : `/${other}`)}
      />
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <PostList initialPosts={posts} initialHasMore={hasMore} />
      </main>
    </>
  );
}
