import { describe, expect, test } from 'vitest';
import { snippet } from './snippet';

describe('snippet', () => {
  test('[AC-02.5] returns a short text unchanged', () => {
    expect(snippet('short text')).toBe('short text');
  });
});
