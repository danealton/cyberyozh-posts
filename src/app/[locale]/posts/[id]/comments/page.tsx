import type { Metadata } from 'next';
import { cacheLife } from 'next/cache';
import { getLocale, getTranslations } from 'next-intl/server';
import { addComment } from '@/actions/comments';
import { CommentsSection } from '@/components/comments/comments-section';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { NotFoundResponse } from '@/components/not-found-page';
import { PageHeading } from '@/components/page-heading';
import { commentsPath } from '@/domain/routes';
import { alternates } from '@/i18n/alternates';
import { getComments } from '@/services/jsonplaceholder';
import { getCachedPost, readPostId } from '../post-data';

type Props = PageProps<'/[locale]/posts/[id]/comments'>;

async function getCachedComments(postId: number) {
  'use cache';
  cacheLife('api');
  return getComments(postId);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = await readPostId(params);
  const post = id && (await getCachedPost(id));
  const locale = await getLocale();
  const t = await getTranslations({ locale });
  if (!post) return { title: t('NotFound.title') };
  return {
    title: t('Comments.title', { post: post.title }),
    alternates: alternates((locale) => commentsPath(post.id, locale)),
  };
}

export default async function CommentsPage({ params }: Props) {
  const id = await readPostId(params);
  if (!id) return <NotFoundResponse />;
  const [post, comments] = await Promise.all([
    getCachedPost(id),
    getCachedComments(id),
  ]);
  // The API answers with an empty list for a post that does not exist.
  if (!post) return <NotFoundResponse />;
  return (
    <>
      <LocaleSwitcher path={(other) => commentsPath(post.id, other)} />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
        <PageHeading>{post.title}</PageHeading>
        <CommentsSection
          action={addComment.bind(null, post.id)}
          initialComments={comments}
        />
      </main>
    </>
  );
}
