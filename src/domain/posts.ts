export type Post = { id: number; title: string; body: string };

export function mergePosts(posts: Post[], nextPage: Post[]): Post[] {
  return [...posts, ...nextPage];
}
