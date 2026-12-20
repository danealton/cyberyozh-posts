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
