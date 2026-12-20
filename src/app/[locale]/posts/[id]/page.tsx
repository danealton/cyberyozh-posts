import type { Metadata } from 'next';
import { cacheLife } from 'next/cache';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { NotFoundResponse } from '@/components/not-found-page';
import { buttonVariants } from '@/components/ui/button';
import { commentsPath, parseLegacyPostRoute, postPath } from '@/domain/routes';
import { routing } from '@/i18n/routing';
import { getPost, getPosts } from '@/services/jsonplaceholder';

type Props = PageProps<'/[locale]/posts/[id]'>;

async function getCachedPost(id: number) {
  'use cache';
  cacheLife('api');
  return getPost(id);
}

async function findPost(params: Props['params']) {
  const { locale, id } = await params;
  // `/posts/01` reaches this page too, and `Number('01')` would open post 1.
  const route = parseLegacyPostRoute(`/${locale}/posts/${id}`);
  return route && getCachedPost(route.id);
}

export async function generateStaticParams() {
  const { posts } = await getPosts(0);
  return posts.map(({ id }) => ({ id: String(id) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await findPost(params);
  if (!post) {
    const locale = await getLocale();
    const t = await getTranslations({ locale, namespace: 'NotFound' });
    return { title: t('title') };
  }
  return {
    title: post.title,
    alternates: {
      languages: Object.fromEntries(
        routing.locales.map((locale) => [locale, postPath(post.id, locale)]),
      ),
    },
  };
}

export default async function PostPage({ params }: Props) {
  const post = await findPost(params);
  if (!post) return <NotFoundResponse />;
  const locale = await getLocale();
  const t = await getTranslations({ locale, namespace: 'Post' });
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-semibold">{post.title}</h1>
      <p className="whitespace-pre-line">{post.body}</p>
      <Link
        href={commentsPath(post.id, locale)}
        className={buttonVariants({ size: 'lg', className: 'self-start' })}
      >
        {t('comments')}
      </Link>
    </main>
  );
}
