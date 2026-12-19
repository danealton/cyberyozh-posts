import { describe, expect, test } from 'vitest';
import {
  commentsPath,
  parseLegacyPostRoute,
  parsePostRoute,
  postPath,
} from './routes';

describe('postPath', () => {
  test('[AC-01.3] returns a path without a prefix when no locale is given', () => {
    expect(postPath(1)).toBe('/post-1');
  });

  test('[AC-01.3] returns a path without a prefix when the locale is the default', () => {
    expect(postPath(1, 'en')).toBe('/post-1');
  });

  test('[AC-01.3] returns a path with a prefix when the locale is not the default', () => {
    expect(postPath(1, 'ru')).toBe('/ru/post-1');
  });
});

describe('commentsPath', () => {
  test.each<{ args: Parameters<typeof commentsPath>; path: string }>([
    { args: [1], path: '/post-1-comments' },
    { args: [7, 'ru'], path: '/ru/post-7-comments' },
  ])('[AC-01.3] returns $path for the arguments $args', ({ args, path }) => {
    expect(commentsPath(...args)).toBe(path);
  });
});

describe('parsePostRoute', () => {
  test('[AC-01.1] returns the locale, the ID and the view for the path of a post', () => {
    expect(parsePostRoute('/en/post-1')).toEqual({
      locale: 'en',
      id: 1,
      view: 'post',
    });
  });

  test('[AC-01.2] returns the locale, the ID and the view for the path of comments', () => {
    expect(parsePostRoute('/ru/post-100-comments')).toEqual({
      locale: 'ru',
      id: 100,
      view: 'comments',
    });
  });

  test.each([
    '/en/post-0',
    '/en/post-01',
    '/en/post-abc',
    '/en/post-',
    '/en/post-1-commentsx',
    '/en/post-1/comments',
    '/en/de/post-1',
    '/en/ru/post-1',
    '/fr/post-1',
    '/en/posts/1',
    '/en/post-99999999999999999999',
  ])('[AC-01.4] returns null for the malformed path %s', (path) => {
    expect(parsePostRoute(path)).toBeNull();
  });
});

describe('parseLegacyPostRoute', () => {
  test.each([
    { path: '/en/posts/1', route: { locale: 'en', id: 1, view: 'post' } },
    {
      path: '/ru/posts/12/comments',
      route: { locale: 'ru', id: 12, view: 'comments' },
    },
  ])(
    '[AC-01.5] returns the locale, the ID and the view for $path',
    ({ path, route }) => {
      expect(parseLegacyPostRoute(path)).toEqual(route);
    },
  );

  test.each([
    '/en/posts/01',
    '/en/posts/0',
    '/en/posts/abc',
    '/fr/posts/1',
    '/en/posts/1/x',
    '/en/post-1',
    '/en/ru/posts/1',
    '/en/posts/99999999999999999999',
  ])('[AC-01.5] returns null for the malformed path %s', (path) => {
    expect(parseLegacyPostRoute(path)).toBeNull();
  });
});
