export default async function PostLayout({
  params,
  children,
}: LayoutProps<'/[locale]/posts/[id]'>) {
  // `loading.tsx` is a Suspense boundary. If `params` were awaited only inside
  // it, Next.js would not cache the page and a missing post would get status 200.
  await params;
  return children;
}
