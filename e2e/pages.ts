import type { Page } from '@playwright/test';

export const homePages = [
  {
    path: '/',
    postPath: '/post-',
    showMore: 'Show more',
    allLoaded: 'All posts are shown.',
    loadFailed: 'Could not load more posts. Try again.',
  },
  {
    path: '/ru',
    postPath: '/ru/post-',
    showMore: 'Показать ещё',
    allLoaded: 'Показаны все посты.',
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

export const commentPages = [
  {
    path: '/post-1-comments',
    lang: 'en',
    title: 'Comments on “Title of post 1”',
    count: (n: number) => `${n} comments`,
    name: 'Name',
    email: 'Email',
    body: 'Comment',
    send: 'Send',
    added: 'Comment added',
    required: 'Fill in this field.',
    invalidEmail: 'Enter an email like name@example.com.',
  },
  {
    path: '/ru/post-1-comments',
    lang: 'ru',
    title: 'Комментарии к посту «Title of post 1»',
    count: (n: number) => `${n} комментариев`,
    name: 'Имя',
    email: 'Email',
    body: 'Комментарий',
    send: 'Отправить',
    added: 'Комментарий добавлен',
    required: 'Заполните это поле.',
    invalidEmail: 'Введите email вида name@example.com.',
  },
];

/**
 * Waits until React has run the effects of the last render, which happen
 * after paint: a check that the focus did not move is meaningful only then.
 */
export async function settled(page: Page) {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
}
