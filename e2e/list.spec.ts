import { expect, test } from '@playwright/test';
import { cards, homePages, titles } from './pages';

const SNIPPET =
  'First line of post 1, long enough to be shortened on a card. Second line of post 1, visible only on…';

for (const { path, postPath, showMore, allLoaded } of homePages) {
  test.describe(`list on ${path}`, () => {
    test.beforeEach(async ({ page }) => {
      // A prefetched post stays in the cache of the server. The tests of the
      // cache and of the API failures need posts that are not there yet.
      await page.route(`**${postPath}*`, (route) => route.abort());
    });

    test('[AC-01.1, AC-01.2, AC-01.3, AC-02.1] shows 12 cards with a title, a snippet and a link', async ({
      page,
    }) => {
      await page.goto(path);

      await expect(cards(page).getByRole('heading')).toHaveText(titles(12));
      await expect(cards(page).first().getByRole('paragraph')).toHaveText(
        SNIPPET,
      );
      const links = cards(page).getByRole('link');
      await expect(links).toHaveCount(12);
      for (const [index, link] of (await links.all()).entries()) {
        await expect(link).toHaveAttribute('href', `${postPath}${index + 1}`);
      }
    });

    test('[AC-02.2, AC-02.7] appends pages in order until all posts are shown', async ({
      page,
    }) => {
      await page.goto(path);
      const button = page.getByRole('button', { name: showMore });
      // Not the hidden announcement, which also contains this text.
      const endMark = page.locator('p:not([role="status"])', {
        hasText: allLoaded,
      });

      for (const count of [24, 36, 48, 60, 72, 84, 96, 100]) {
        await expect(endMark).toBeHidden();
        await button.click();
        await expect(cards(page).getByRole('heading')).toHaveText(
          titles(count),
        );
      }
      await expect(button).toBeHidden();
      await expect(endMark).toBeVisible();
    });

    test('[AC-02.2] the button keeps the keyboard focus after loading', async ({
      page,
    }) => {
      await page.goto(path);
      const button = page.getByRole('button', { name: showMore });

      await button.press('Enter');
      await expect(cards(page).getByRole('heading')).toHaveText(titles(24));
      await expect(button).toBeFocused();

      await page.keyboard.press('Enter');
      await expect(cards(page).getByRole('heading')).toHaveText(titles(36));
    });

    test('[AC-02.3] a double click loads one page', async ({ page }) => {
      await page.goto(path);

      await page.getByRole('button', { name: showMore }).dblclick();

      await expect(cards(page).getByRole('heading')).toHaveText(titles(24));
    });
  });
}
