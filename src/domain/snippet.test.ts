import { describe, expect, test } from 'vitest';
import { snippet } from './snippet';

describe('snippet', () => {
  test('[AC-02.5] returns a short text unchanged', () => {
    expect(snippet('short text')).toBe('short text');
  });

  test('[AC-02.5] cuts a long text after the last whole word and appends an ellipsis', () => {
    const start = Array(19).fill('word').join(' ');
    expect(snippet(`${start} boundary of the limit`)).toBe(`${start}…`);
  });

  test('[AC-02.5] cuts a first word over the limit by characters when a space precedes it', () => {
    expect(snippet(` ${'a'.repeat(100)}`)).toBe(` ${'a'.repeat(98)}…`);
  });
});
