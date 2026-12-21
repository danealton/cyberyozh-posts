import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ViewTransition } from 'react';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { NotFoundResponse } from '@/components/not-found-page';
import { PageHeading } from '@/components/page-heading';
import {
  OPEN_POST,
  postTitleTransition,
} from '@/components/posts/post-title-transition';
import { buttonVariants } from '@/components/ui/button';
import { commentsPath, postPath } from '@/domain/routes';
import { alternates } from '@/i18n/alternates';
import { getCachedPost, readPostId } from '../post-data';

type Props = PageProps<'/[locale]/posts/[id]'>;

async function findPost(params: Props['params']) {
  const id = await readPostId(params);
  return id && getCachedPost(id);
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
    alternates: alternates((locale) => postPath(post.id, locale)),
  };
}

export default async function PostPage({ params }: Props) {
  const post = await findPost(params);
  if (!post) return <NotFoundResponse />;
  const locale = await getLocale();
  const t = await getTranslations({ locale, namespace: 'Post' });
  return (
    <>
      <LocaleSwitcher path={(other) => postPath(post.id, other)} />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
        <PageHeading>
          <ViewTransition
            name={postTitleTransition(post.id)}
            share={{ [OPEN_POST]: 'morph', default: 'none' }}
            default="none"
          >
            <span>{post.title}</span>
          </ViewTransition>
        </PageHeading>
        <p className="whitespace-pre-line">{post.body}</p>
        <Link
          href={commentsPath(post.id, locale)}
          className={buttonVariants({ size: 'lg', className: 'self-start' })}
        >
          {t('comments')}
        </Link>
      </main>
    </>
  );
}
