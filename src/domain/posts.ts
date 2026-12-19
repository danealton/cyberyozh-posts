export type Post = { id: number; title: string; body: string };

export function mergePosts(posts: Post[], nextPage: Post[]): Post[] {
  throw new Error(
    `Not implemented: ${posts.length} and ${nextPage.length} posts`,
  );
}
