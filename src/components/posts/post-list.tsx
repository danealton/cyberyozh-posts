'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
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
  const [announcement, setAnnouncement] = useState({ text: '', key: 0 });
  const listRef = useRef<HTMLUListElement>(null);
  // The button disappears after the last page, and its focus would go to the
  // body: the first new card takes it instead.
  const focusFrom = useRef<number | null>(null);

  useEffect(() => {
    const index = focusFrom.current;
    if (index === null || index >= posts.length) return;
    focusFrom.current = null;
    listRef.current?.children[index]?.querySelector('a')?.focus();
  }, [posts]);

  function showMore() {
    toast.dismiss(ERROR_TOAST);
    startTransition(async () => {
      try {
        const page = await loadPosts(posts.length);
        const added = mergePosts(posts, page.posts).length - posts.length;
        const loaded = t('loaded', { count: added });
        if (!page.hasMore) focusFrom.current = posts.length;
        // React needs a new transition for updates after an await.
        startTransition(() => {
          setPosts((current) => mergePosts(current, page.posts));
          setHasMore(page.hasMore);
          setAnnouncement(({ key }) => ({
            text: page.hasMore ? loaded : `${loaded} ${t('allLoaded')}`,
            // A new node: a screen reader may skip a text that did not change.
            key: key + 1,
          }));
        });
      } catch {
        toast.error(t('loadFailed'), { id: ERROR_TOAST });
      }
    });
  }

  return (
    <>
      <ul ref={listRef} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <li key={post.id}>
            <PostCard post={post} />
          </li>
        ))}
      </ul>
      <p role="status" className="sr-only">
        <span key={announcement.key}>{announcement.text}</span>
      </p>
      {hasMore ? (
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
      ) : (
        <p className="self-center text-muted-foreground">{t('allLoaded')}</p>
      )}
    </>
  );
}
