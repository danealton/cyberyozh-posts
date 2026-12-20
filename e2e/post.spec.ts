import { expect, test } from '@playwright/test';

const BODY = [
  'First line of post 1, long enough to be shortened on a card.',
  'Second line of post 1, visible only on the page of the post.',
  'Last line of post 1.',
].join('\n');

for (const { path, lang, comments } of [
  { path: '/post-1', lang: 'en', comments: 'Comments' },
  { path: '/ru/post-1', lang: 'ru', comments: 'Комментарии' },
]) {
  test.describe(`post on ${path}`, () => {
    test('[AC-01.1, AC-01.2, AC-03.1, AC-03.2, AC-03.4, AC-06.4] shows the post and a link to its comments', async ({
      page,
    }) => {
      await page.goto(path);

      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page).toHaveTitle('Title of post 1');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Title of post 1',
      );
      // `innerText` keeps only the line breaks that are visible.
      await expect
        .poll(() => page.getByRole('main').getByRole('paragraph').innerText())
        .toBe(BODY);
      await page.getByRole('link', { name: comments, exact: true }).click();
      await expect(page).toHaveURL(`${path}-comments`);
    });

    test('[AC-06.5] links to both languages with hreflang', async ({
      page,
    }) => {
      await page.goto(path);

      for (const [hreflang, href] of [
        ['en', '/post-1'],
        ['ru', '/ru/post-1'],
      ]) {
        await expect(
          page.locator(`link[rel=alternate][hreflang=${hreflang}]`),
        ).toHaveAttribute('href', href);
      }
    });
  });
}

test.describe('with a Russian browser', () => {
  test.use({ locale: 'ru-RU' });

  test('[AC-06.1] /post-1 stays English', async ({ page }) => {
    const response = await page.goto('/post-1');

    expect(response?.request().redirectedFrom()).toBeNull();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('link', { name: 'Comments' })).toBeVisible();
  });
});

test('[AC-03.6] a post that was not prerendered is cached after the first request', async ({
  request,
}) => {
  const first = await request.get('/post-50');
  expect(first.status()).toBe(200);
  expect(first.headers()['x-nextjs-cache']).toBe('MISS');

  await expect
    .poll(async () => {
      const next = await request.get('/post-50');
      return next.headers()['x-nextjs-cache'];
    })
    .toBe('HIT');
});
