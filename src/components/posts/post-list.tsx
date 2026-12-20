'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { loadPosts } from '@/actions/posts';
import { PostCard } from '@/components/posts/post-card';
import { Button } from '@/components/ui/button';
import { mergePosts, type Post } from '@/domain/posts';

const ERROR_TOAST = 'load-posts-error';

type PostListProps = { initialPosts: Post[]; initialHasMore: boolean };

export function PostList({ initialPosts, initialHasMore }: PostListProps) {
  const t = useTranslations('Posts');
  const [posts, setPosts] = useState(initialPosts);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [isPending, startTransition] = useTransition();

  function showMore() {
    toast.dismiss(ERROR_TOAST);
    startTransition(async () => {
      try {
        const page = await loadPosts(posts.length);
        // React needs a new transition for updates after an await.
        startTransition(() => {
          setPosts((current) => mergePosts(current, page.posts));
          setHasMore(page.hasMore);
        });
      } catch {
        toast.error(t('loadFailed'), { id: ERROR_TOAST });
      }
    });
  }

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <li key={post.id}>
            <PostCard post={post} />
          </li>
        ))}
      </ul>
      {hasMore && (
        <Button
          variant="outline"
          size="lg"
          className="self-center data-disabled:opacity-50"
          disabled={isPending}
          // Otherwise the button loses the keyboard focus while it loads.
          focusableWhenDisabled
          onClick={showMore}
        >
          {t('showMore')}
        </Button>
      )}
    </>
  );
}
