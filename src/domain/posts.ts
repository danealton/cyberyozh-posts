export type Post = { id: number; title: string; body: string };

export function mergePosts(posts: Post[], nextPage: Post[]): Post[] {
  const ids = new Set(posts.map((post) => post.id));
  return [...posts, ...nextPage.filter((post) => !ids.has(post.id))];
}
