import { describe, expect, test } from 'vitest';
import { mergePosts, type Post } from './posts';

const post1: Post = { id: 1, title: 'First', body: 'First body' };
const post2: Post = { id: 2, title: 'Second', body: 'Second body' };
const post3: Post = { id: 3, title: 'Third', body: 'Third body' };

describe('mergePosts', () => {
  test('[AC-02.2] appends the next page and keeps the order', () => {
    expect(mergePosts([post1, post2], [post3])).toEqual([post1, post2, post3]);
  });

  test('[AC-02.3] keeps the first of two posts with the same ID', () => {
    const duplicate: Post = { ...post2, title: 'Second again' };
    expect(mergePosts([post1, post2], [duplicate, post3])).toEqual([
      post1,
      post2,
      post3,
    ]);
  });

  test('[AC-02.3] returns the same posts when the next page is empty', () => {
    expect(mergePosts([post1, post2], [])).toEqual([post1, post2]);
  });
});
