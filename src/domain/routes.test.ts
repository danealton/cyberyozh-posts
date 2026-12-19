import { describe, expect, test } from 'vitest';
import { postPath } from './routes';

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
