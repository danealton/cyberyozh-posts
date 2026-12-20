import type { Page } from '@playwright/test';

export const homePages = [
  {
    path: '/',
    postPath: '/post-',
    showMore: 'Show more',
    loadFailed: 'Could not load more posts. Try again.',
  },
  {
    path: '/ru',
    postPath: '/ru/post-',
    showMore: 'Показать ещё',
    loadFailed: 'Не удалось загрузить посты. Попробуйте ещё раз.',
  },
];

export function cards(page: Page) {
  return page.getByRole('main').getByRole('listitem');
}

/** The titles of the stub posts from 1 to `count`. */
export function titles(count: number) {
  return Array.from({ length: count }, (_, i) => `Title of post ${i + 1}`);
}
