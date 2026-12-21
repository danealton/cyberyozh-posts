import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { cards, commentPages, homePages, settled } from './pages';

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

for (const path of [
  '/',
  '/ru',
  '/post-1',
  '/ru/post-1',
  '/post-1-comments',
  '/ru/post-1-comments',
  '/nope',
  '/ru/nope',
]) {
  test(`[NFR-01] axe finds no violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await expectNoViolations(page);
  });
}

for (const { path, send } of commentPages) {
  test(`[NFR-01] axe finds no violations on the form with errors on ${path}`, async ({
    page,
  }) => {
    await page.goto(path);
    await page.getByRole('button', { name: send }).click();
    await expect(page.locator('[aria-invalid="true"]')).toHaveCount(3);

    await expectNoViolations(page);
  });
}

test('[AC-09.1, AC-09.2] a link moves the focus to the heading of the next page, Back does not', async ({
  page,
}) => {
  const heading = page.getByRole('heading', { level: 1 });
  await page.goto('/');
  await expect(heading).toHaveText('Posts');
  await settled(page);
  await expect(heading).not.toBeFocused();

  // The language switcher, from the keyboard.
  await page.getByRole('link', { name: 'Русский' }).press('Enter');
  await expect(heading).toHaveText('Посты');
  await expect(heading).toBeFocused();
  await page.getByRole('link', { name: 'English' }).click();
  await expect(heading).toHaveText('Posts');
  await expect(heading).toBeFocused();

  await page
    .getByRole('link', { name: 'Title of post 1', exact: true })
    .click();
  await expect(heading).toHaveText('Title of post 1');
  await expect(heading).toBeFocused();

  await page.getByRole('link', { name: 'Comments' }).click();
  await expect(page).toHaveURL('/post-1-comments');
  await expect(heading).toBeFocused();

  await page.getByRole('link', { name: 'Русский' }).press('Enter');
  await expect(page).toHaveURL('/ru/post-1-comments');
  await expect(page.getByText('5 комментариев')).toBeVisible();
  await expect(heading).toBeFocused();

  await page.goBack();
  await expect(page).toHaveURL('/post-1-comments');
  await expect(page.getByText('5 comments')).toBeVisible();
  await settled(page);
  await expect(heading).not.toBeFocused();

  await page.goBack();
  await expect(page).toHaveURL('/post-1');
  await expect(page.getByRole('link', { name: 'Comments' })).toBeVisible();
  await settled(page);
  await expect(heading).not.toBeFocused();
});

test('[AC-09.2] a link opened in a new tab does not move the focus after Forward to its page', async ({
  page,
}) => {
  const heading = page.getByRole('heading', { level: 1 });
  const link = page.getByRole('link', { name: 'Title of post 1', exact: true });
  await page.goto('/');
  await link.click();
  await expect(heading).toHaveText('Title of post 1');
  await page.goBack();
  await expect(heading).toHaveText('Posts');

  // A background tab, not a popup: it has no opener.
  const tab = page.context().waitForEvent('page');
  await link.click({ modifiers: ['ControlOrMeta'] });
  await (await tab).close();
  await page.goForward();

  await expect(heading).toHaveText('Title of post 1');
  await settled(page);
  await expect(heading).not.toBeFocused();
});

const announcements = [
  {
    page: '12 more posts loaded.',
    last: '4 more posts loaded. All posts are shown.',
  },
  {
    page: 'Загружено ещё 12 постов.',
    last: 'Загружено ещё 4 поста. Показаны все посты.',
  },
];

for (const [index, { path, postPath, showMore }] of homePages.entries()) {
  const { page: pageText, last } = announcements[index];

  test(`[AC-09.3, AC-09.4, NFR-01] Show More on ${path} announces the new posts and keeps the focus`, async ({
    page,
  }) => {
    // A prefetched post stays in the cache of the server, see list.spec.ts.
    await page.route(`**${postPath}*`, (route) => route.abort());
    await page.goto(path);
    const button = page.getByRole('button', { name: showMore });
    const status = page.getByRole('main').getByRole('status');
    await expect(status).toHaveText('');

    for (let shown = 24; shown <= 96; shown += 12) {
      const previous = await status.locator('span').elementHandle();
      await button.press('Enter');
      await expect(cards(page)).toHaveCount(shown);
      await expect(status).toHaveText(pageText);
      // The same text again must be a new node, or a screen reader may skip it.
      expect(await previous?.evaluate((node) => node.isConnected)).toBe(false);
      await expect(button).toBeFocused();
    }

    await button.press('Enter');
    await expect(cards(page)).toHaveCount(100);
    await expect(status).toHaveText(last);
    await expect(
      page.getByRole('link', { name: 'Title of post 97', exact: true }),
    ).toBeFocused();
    // The text that replaces the button.
    await expectNoViolations(page);
  });
}
