import { expect } from '@playwright/test';
import { cards, homePages, titles } from './pages';
import { test } from './stub';

const SECOND_PAGE = '/posts?_start=12&_limit=12';

for (const { path, showMore, loadFailed } of homePages) {
  test.describe(`list on ${path}`, () => {
    test('[AC-02.3] the button is disabled while a page is loading', async ({
      page,
      stub,
    }) => {
      await stub.fail(SECOND_PAGE, { delayMs: 1000 });
      await page.goto(path);
      const button = page.getByRole('button', { name: showMore });

      await button.dblclick();

      await expect(button).toBeDisabled();
      await expect(cards(page)).toHaveCount(12);
      await expect(cards(page).getByRole('heading')).toHaveText(titles(24));
      await expect(button).toBeEnabled();
      expect(await stub.requests()).toMatchObject({
        [`GET ${SECOND_PAGE}`]: 1,
      });
    });

    test('[AC-02.4] a failure shows a notification and keeps the posts and the button', async ({
      page,
      stub,
    }) => {
      // Without `times` every attempt fails, so the retries do not help.
      await stub.fail(SECOND_PAGE, { status: 500 });
      await page.goto(path);
      const button = page.getByRole('button', { name: showMore });

      await button.click();

      await expect(page.getByText(loadFailed)).toBeVisible();
      expect(await stub.requests()).toMatchObject({
        [`GET ${SECOND_PAGE}`]: 3,
      });
      await expect(cards(page).getByRole('heading')).toHaveText(titles(12));
      await expect(button).toBeEnabled();

      await stub.reset();
      await button.click();

      await expect(cards(page).getByRole('heading')).toHaveText(titles(24));
      // Sooner than the notification would disappear by itself.
      await expect(page.getByText(loadFailed)).toBeHidden({ timeout: 1500 });
    });
  });
}
