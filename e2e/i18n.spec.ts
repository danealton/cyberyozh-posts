import { expect, test } from '@playwright/test';

for (const { path, lang, title } of [
  { path: '/', lang: 'en', title: 'Posts' },
  { path: '/ru', lang: 'ru', title: 'Посты' },
]) {
  test(`[AC-06.4] ${path} has <html lang="${lang}"> and a title in that language`, async ({
    page,
  }) => {
    await page.goto(path);

    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page).toHaveTitle(title);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  });
}

test.describe('with a Russian browser', () => {
  test.use({ locale: 'ru-RU' });

  test('[AC-06.1] / stays English', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveURL('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});

for (const [en, ru] of [
  ['/', '/ru'],
  ['/post-1', '/ru/post-1'],
  ['/post-1-comments', '/ru/post-1-comments'],
] as const) {
  test(`[AC-06.6] the language switcher connects ${en} and ${ru}`, async ({
    page,
  }) => {
    await page.goto(en);
    const toRussian = page
      .getByRole('navigation', { name: 'Language' })
      .getByRole('link', { name: 'Русский' });
    await expect(toRussian).toHaveAttribute('href', ru);
    // A screen reader reads the name of a language in that language.
    await expect(toRussian).toHaveAttribute('lang', 'ru');

    await toRussian.click();

    await expect(page).toHaveURL(ru);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    const toEnglish = page
      .getByRole('navigation', { name: 'Язык' })
      .getByRole('link', { name: 'English' });
    // The public address: the proxy shows the router an internal one.
    await expect(toEnglish).toHaveAttribute('href', en);
    await toEnglish.click();
    await expect(page).toHaveURL(en);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
}

test('[AC-06.6] the switcher does not break the prefetching of posts', async ({
  page,
}) => {
  const failed: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400) failed.push(response.url());
  });
  const prefetched = page.waitForResponse(
    (response) => new URL(response.url()).pathname === '/post-12',
  );

  await page.goto('/');
  await prefetched;

  expect(failed).toEqual([]);
});

test('[AC-01.2, AC-01.3, AC-03.2] the Russian pages link to Russian pages', async ({
  page,
}) => {
  await page.goto('/ru');

  await page
    .getByRole('link', { name: 'Title of post 1', exact: true })
    .click();
  await expect(page).toHaveURL('/ru/post-1');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');

  await page.getByRole('link', { name: 'Комментарии' }).click();
  await expect(page).toHaveURL('/ru/post-1-comments');
  await expect(page.getByText('5 комментариев')).toBeVisible();
});
