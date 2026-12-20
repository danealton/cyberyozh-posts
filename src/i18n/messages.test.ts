import { createTranslator } from 'next-intl';
import { describe, expect, test } from 'vitest';
import ru from './messages/ru.json';

describe('Comments.count', () => {
  test.each([
    [1, '1 комментарий'],
    [2, '2 комментария'],
    [5, '5 комментариев'],
    [11, '11 комментариев'],
    [21, '21 комментарий'],
  ])('[AC-06.3] follows Russian plural rules for %i', (count, text) => {
    const t = createTranslator({ locale: 'ru', messages: ru });
    expect(t('Comments.count', { count })).toBe(text);
  });
});
