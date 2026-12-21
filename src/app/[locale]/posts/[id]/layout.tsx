import { getPosts } from '@/services/jsonplaceholder';

// For the post and for its comments: the first page of the list.
export async function generateStaticParams() {
  const { posts } = await getPosts(0);
  return posts.map(({ id }) => ({ id: String(id) }));
}

export default async function PostLayout({
  params,
  children,
}: LayoutProps<'/[locale]/posts/[id]'>) {
  // `loading.tsx` is a Suspense boundary. If `params` were awaited only inside
  // it, Next.js would not cache the page and a missing post would get status 200.
  //
  // `loading.tsx` is in the group `(post)`, so it does not cover the comments.
  // React hides a large boundary until a script reveals it, and the answer to a
  // comment sent without JavaScript would stay hidden.
  await params;
  return children;
}
