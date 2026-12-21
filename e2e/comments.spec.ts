import { expect, type Page, test } from '@playwright/test';
import { cards, commentPages } from './pages';

type CommentPage = (typeof commentPages)[number];

function field(page: Page, name: string) {
  return page.getByRole('textbox', { name, exact: true });
}

async function fill(page: Page, t: CommentPage, name: string) {
  await field(page, t.name).fill(name);
  await field(page, t.email).fill('ann@example.com');
  await field(page, t.body).fill('First line\nSecond line');
}

for (const t of commentPages) {
  test.describe(`comments on ${t.path}`, () => {
    test('[AC-01.1, AC-01.2, AC-04.1, AC-06.2, AC-06.3, AC-06.4] shows the title of the post, its comments and their number', async ({
      page,
    }) => {
      await page.goto(t.path);

      await expect(page.locator('html')).toHaveAttribute('lang', t.lang);
      await expect(page).toHaveTitle(t.title);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Title of post 1',
      );
      await expect(page.getByText(t.count(5))).toBeVisible();
      await expect(cards(page)).toHaveCount(5);
      for (const [index, card] of (await cards(page).all()).entries()) {
        const id = index + 1;
        await expect(card.getByRole('heading')).toHaveText(
          `Name of comment ${id}`,
        );
        await expect(card.getByText(`author${id}@example.com`)).toBeVisible();
        expect(await card.getByRole('paragraph').last().innerText()).toBe(
          `First line of comment ${id}.\nSecond line of comment ${id}.`,
        );
      }
    });

    test('[AC-05.1, AC-05.2] valid submissions add comments and clear the form', async ({
      page,
    }) => {
      await page.goto(t.path);

      for (const [index, name] of ['Ann', 'Bob'].entries()) {
        await fill(page, t, name);
        await page.getByRole('button', { name: t.send }).click();

        await expect(page.getByText(t.count(6 + index))).toBeVisible();
        // The first notification closes, and only the second one stays.
        await expect(page.locator('[data-sonner-toast]')).toHaveCount(1);
        await page.waitForTimeout(500);
        await expect(page.getByText(t.added)).toBeVisible();
        for (const label of [t.name, t.email, t.body]) {
          await expect(field(page, label)).toHaveValue('');
        }
      }
      await expect(cards(page)).toHaveCount(7);
      await expect(cards(page).getByRole('heading').nth(5)).toHaveText('Ann');
      await expect(cards(page).getByRole('heading').nth(6)).toHaveText('Bob');
    });

    for (const javaScriptEnabled of [true, false]) {
      test.describe(`JavaScript: ${javaScriptEnabled}`, () => {
        test.use({ javaScriptEnabled });

        test('[AC-05.4, AC-05.6] an invalid submission shows the errors and keeps the values', async ({
          page,
        }) => {
          await page.goto(t.path);
          await field(page, t.name).fill('Ann');
          await field(page, t.email).fill('ann');

          await page.getByRole('button', { name: t.send }).click();

          const email = field(page, t.email);
          const body = field(page, t.body);
          await expect(email).toHaveAttribute('aria-invalid', 'true');
          await expect(email).toHaveAccessibleDescription(t.invalidEmail);
          await expect(body).toHaveAttribute('aria-invalid', 'true');
          await expect(body).toHaveAccessibleDescription(t.required);
          await expect(field(page, t.name)).toHaveAttribute(
            'aria-invalid',
            'false',
          );
          await expect(field(page, t.name)).toHaveValue('Ann');
          await expect(email).toHaveValue('ann');
          await expect(cards(page)).toHaveCount(5);
          if (javaScriptEnabled) await expect(email).toBeFocused();
        });

        test('[AC-05.6] a valid submission shows the comment', async ({
          page,
        }) => {
          await page.goto(t.path);
          await fill(page, t, 'Ann');

          await page.getByRole('button', { name: t.send }).click();

          await expect(cards(page)).toHaveCount(6);
          const card = cards(page).last();
          await expect(card.getByRole('heading')).toHaveText('Ann');
          expect(await card.getByRole('paragraph').last().innerText()).toBe(
            'First line\nSecond line',
          );
          await expect(page.getByText(t.count(6))).toBeVisible();
          await expect(page.locator('html')).toHaveAttribute('lang', t.lang);
          await expect(field(page, t.name)).toHaveValue('');
        });
      });
    }
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('[AC-05.6] the longest comment and the next one are visible', async ({
    page,
  }) => {
    const t = commentPages[0];
    const longest = 'word '.repeat(200).trim().padEnd(1000, '!');
    await page.goto(t.path);

    for (const body of [longest, 'Short']) {
      await fill(page, t, 'Ann');
      await field(page, t.body).fill(body);
      await page.getByRole('button', { name: t.send }).click();

      await expect(cards(page).last().getByText(body)).toBeVisible();
    }
  });
});

test('[AC-05.1] the notification does not appear again after a return to the page', async ({
  page,
}) => {
  const t = commentPages[0];
  await page.goto('/post-1');
  await page.getByRole('link', { name: 'Comments' }).click();
  await fill(page, t, 'Ann');
  await page.getByRole('button', { name: t.send }).click();
  await expect(page.getByText(t.added)).toBeVisible();
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0, {
    timeout: 10_000,
  });

  await page.goBack();
  await expect(page.getByRole('link', { name: 'Comments' })).toBeVisible();
  await page.goForward();

  await expect(page.getByText(t.count(6))).toBeVisible();
  await page.waitForTimeout(500);
  // Once, without waiting: a repeated notification disappears by itself.
  expect(await page.locator('[data-sonner-toast]').count()).toBe(0);
});

test('[AC-06.5] the comments page links to both languages with hreflang', async ({
  page,
}) => {
  await page.goto('/ru/post-1-comments');

  for (const [hreflang, href] of [
    ['en', '/post-1-comments'],
    ['ru', '/ru/post-1-comments'],
  ]) {
    await expect(
      page.locator(`link[rel=alternate][hreflang=${hreflang}]`),
    ).toHaveAttribute('href', href);
  }
});
