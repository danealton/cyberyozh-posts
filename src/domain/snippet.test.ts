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

  test('[AC-02.5] cuts a first word over the limit by characters when no space precedes it', () => {
    expect(snippet('a'.repeat(101))).toBe(`${'a'.repeat(99)}…`);
  });

  test('[AC-02.5] returns a text of exactly the limit unchanged', () => {
    const text = `${Array(19).fill('word').join(' ')} final`;
    expect(snippet(text)).toBe(text);
  });

  test('[AC-02.5] keeps a word that fits the limit together with the ellipsis', () => {
    const start = Array(20).fill('word').join(' ');
    expect(snippet(`${start} tail`)).toBe(`${start}…`);
  });

  test('[AC-02.5] drops a word that fits the limit only without the ellipsis', () => {
    const start = Array(19).fill('word').join(' ');
    expect(snippet(`${start} final tail`)).toBe(`${start}…`);
  });

  test('[AC-02.5] keeps a first word of one letter before a word over the limit', () => {
    expect(snippet(`a ${'b'.repeat(100)}`)).toBe('a…');
  });

  test('[AC-02.5] replaces a line break with a space', () => {
    expect(snippet('a\nb')).toBe('a b');
  });

  test('[AC-02.5] replaces every run of whitespace with one space', () => {
    expect(snippet('a \n\n b\tc')).toBe('a b c');
  });

  test('[AC-02.5] keeps one space at each end', () => {
    expect(snippet('  a  ')).toBe(' a ');
  });

  test('[AC-02.5] returns an empty text unchanged', () => {
    expect(snippet('')).toBe('');
  });

  test('[AC-02.5] does not cut a text that fits the limit after its whitespace is replaced', () => {
    expect(snippet(`a${' '.repeat(100)}b`)).toBe('a b');
  });

  test('[AC-02.5] cuts a long text by its length after its whitespace is replaced', () => {
    const words = Array(19).fill('word');
    expect(snippet(`${words.join('\r\n')} boundary of the limit`)).toBe(
      `${words.join(' ')}…`,
    );
  });
});
