import { expect, test } from '@playwright/test';

const notFoundPages = {
  en: { title: 'Page not found', text: 'There is no page at this address.' },
  ru: { title: 'Страница не найдена', text: 'По этому адресу ничего нет.' },
};

const missing = [
  ['/post-101', 'en'],
  ['/ru/post-102', 'ru'],
  ['/post-101-comments', 'en'],
  ['/ru/post-102-comments', 'ru'],
  ['/posts/01/comments', 'en'],
  ['/post-abc', 'en'],
  ['/post-01', 'en'],
  ['/post-0', 'en'],
  ['/post-1-commentsx', 'en'],
  ['/post-9007199254740993', 'en'],
  ['/de/post-1', 'en'],
  ['/nope', 'en'],
  ['/ru/nope', 'ru'],
  ['/fr', 'en'],
  ['/posts/01', 'en'],
  ['/posts/1e1', 'en'],
  ['/posts/abc', 'en'],
  ['/ru/posts/01', 'ru'],
  ['/en/posts/5.0', 'en'],
] as const;

for (const javaScriptEnabled of [true, false]) {
  test.describe(`JavaScript: ${javaScriptEnabled}`, () => {
    test.use({ javaScriptEnabled });

    for (const [path, lang] of missing) {
      test(`[AC-01.4, AC-01.5, AC-03.3, AC-04.2, AC-06.2, AC-06.4] ${path} gives status 404 and the not-found page`, async ({
        page,
      }) => {
        const { title, text } = notFoundPages[lang];

        // The second response comes from the cache and must not differ.
        for (const _ of ['first', 'second']) {
          const response = await page.goto(path);

          expect(response?.status()).toBe(404);
          await expect(page.locator('html')).toHaveAttribute('lang', lang);
          await expect(page).toHaveTitle(title);
          await expect(page.getByRole('heading', { level: 1 })).toHaveText(
            title,
          );
          await expect(page.getByText(text)).toBeVisible();
        }
      });
    }
  });
}

for (const [criterion, from, to] of [
  ['AC-01.5', '/posts/1', '/post-1'],
  ['AC-01.5', '/ru/posts/1', '/ru/post-1'],
  ['AC-01.5', '/posts/1/comments', '/post-1-comments'],
  ['AC-01.5', '/ru/posts/1/comments?x=1', '/ru/post-1-comments?x=1'],
  ['AC-01.5', '/posts/1?x=1', '/post-1?x=1'],
  ['AC-01.6', '/en/post-1', '/post-1'],
  ['AC-01.6', '/post-1/', '/post-1'],
]) {
  test(`[${criterion}] ${from} redirects to ${to}`, async ({ request }) => {
    const response = await request.get(from, { maxRedirects: 0 });

    expect([307, 308]).toContain(response.status());
    expect(response.headers().location).toBe(to);
  });
}

test('[AC-01.7] static files are served without rewriting', async ({
  page,
  request,
}) => {
  await page.goto('/post-1');
  const src = await page
    .locator('script[src^="/_next/static/"]')
    .first()
    .getAttribute('src');

  const response = await request.get(String(src));

  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('javascript');
});
