import { expect, type Page, test } from '@playwright/test';
import { recordTransitions, transitionCount } from './transitions';

// A detail of the implementation, kept apart from the main scenarios: the title
// moves through the View Transitions API (AC-03.8).

/** Opens a page once the router has loaded the pages of its links. */
async function open(page: Page, path: string) {
  await page.goto(path);
  // Only a page loaded in the background renders together with the
  // navigation, and only then the two titles form a pair.
  await page.waitForLoadState('networkidle');
}

async function openPost(page: Page, id: number) {
  const title = `Title of post ${id}`;
  await page.getByRole('link', { name: title, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
}

test('[AC-03.8] a click on a card whose post is loaded moves its title into the heading of the post', async ({
  page,
}) => {
  await recordTransitions(page);
  await open(page, '/');

  await openPost(page, 1);

  await expect
    .poll(() => page.evaluate(() => window.transitions))
    .toEqual([
      expect.objectContaining({
        pseudoElements: expect.arrayContaining([
          '::view-transition-group(post-title-1)',
        ]),
      }),
    ]);
});

test('[AC-03.8] Back and Forward in the browser switch without a transition', async ({
  page,
}) => {
  await recordTransitions(page);
  await open(page, '/');
  await openPost(page, 1);
  expect(await transitionCount(page)).toBe(1);

  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Posts');
  expect(await transitionCount(page)).toBe(1);

  await page.goForward();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Title of post 1',
  );
  expect(await transitionCount(page)).toBe(1);
});

for (const { path, heading } of [
  { path: '/', heading: 'Посты' },
  { path: '/post-1', heading: 'Title of post 1' },
]) {
  test(`[AC-03.8] the language switcher on ${path} switches without a transition`, async ({
    page,
  }) => {
    await recordTransitions(page);
    await open(page, path);

    // A full reload would clear the records and pass the check for nothing.
    await page.evaluate(() => Object.assign(window, { sameDocument: true }));

    await page.getByRole('link', { name: 'Русский' }).click();

    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    expect(await page.evaluate(() => 'sameDocument' in window)).toBe(true);
    expect(await transitionCount(page)).toBe(0);
  });
}

test('[AC-03.8] Show More adds the cards without a transition', async ({
  page,
}) => {
  await recordTransitions(page);
  await open(page, '/');

  await page.getByRole('button', { name: 'Show more' }).click();

  await expect(
    page.getByRole('link', { name: 'Title of post 24', exact: true }),
  ).toBeVisible();
  expect(await transitionCount(page)).toBe(0);
});

test('[AC-03.8, AC-09.5] the title moves without motion when asked', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await recordTransitions(page);
  await open(page, '/');

  await openPost(page, 1);

  // The animations are recorded once the transition is ready.
  await expect
    .poll(() => page.evaluate(() => window.transitions[0]?.durations.length))
    .toBeGreaterThan(0);
  const transitions = await page.evaluate(() => window.transitions);
  expect(transitions).toHaveLength(1);
  // In milliseconds.
  for (const duration of transitions[0].durations) {
    expect(duration).toBeLessThan(1);
  }
});
