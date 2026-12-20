import { createTranslator } from 'next-intl';
import { describe, expect, test } from 'vitest';
import en from './messages/en.json';
import ru from './messages/ru.json';

test('[AC-06.2] the English and Russian dictionaries have the same keys', () => {
  const keys = keyPaths(en);

  expect(keys).not.toEqual([]);
  expect(keyPaths(ru)).toEqual(keys);
});

describe('Comments.count', () => {
  test.each([
    [0, '0 комментариев'],
    [1, '1 комментарий'],
    [2, '2 комментария'],
    [5, '5 комментариев'],
    [11, '11 комментариев'],
    [21, '21 комментарий'],
  ])('[AC-06.3] follows Russian plural rules for %i', (count, text) => {
    const t = createTranslator({ locale: 'ru', messages: ru });
    expect(t('Comments.count', { count })).toBe(text);
  });

  test.each([
    [1, '1 comment'],
    [2, '2 comments'],
  ])('[AC-04.1] follows English plural rules for %i', (count, text) => {
    const t = createTranslator({ locale: 'en', messages: en });
    expect(t('Comments.count', { count })).toBe(text);
  });
});

function keyPaths(messages: object, prefix = ''): string[] {
  return Object.entries(messages)
    .flatMap(([key, value]) =>
      typeof value === 'string'
        ? `${prefix}${key}`
        : keyPaths(value, `${prefix}${key}.`),
    )
    .sort();
}
