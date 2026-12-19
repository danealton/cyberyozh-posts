import { describe, expect, test } from 'vitest';
import { postPath } from './routes';

describe('postPath', () => {
  test('[AC-01.3] returns a path without a prefix when no locale is given', () => {
    expect(postPath(1)).toBe('/post-1');
  });
});
