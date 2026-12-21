import { expect } from '@playwright/test';
import { homePages, settled } from './pages';
import { test } from './stub';
import { recordTransitions, transitionCount } from './transitions';

// The server caches posts, so every test needs a post that no other test opens
// or prefetches: the lists in the `errors` project show the posts up to 48.

test('[AC-08.2] a short API failure does not reach the visitor', async ({
  page,
  stub,
}) => {
  await stub.fail('/posts/60', { status: 503, times: 1 });

  const response = await page.goto('/post-60');

  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Title of post 60',
  );
  expect(await stub.requests()).toMatchObject({ 'GET /posts/60': 2 });
});

for (const { path, id, title, text, retry } of [
  {
    path: '/post-70',
    id: 70,
    title: 'Something went wrong',
    text: 'Could not load the page. Try again.',
    retry: 'Try again',
  },
  {
    path: '/ru/post-71',
    id: 71,
    title: 'Что-то пошло не так',
    text: 'Не удалось загрузить страницу. Попробуйте ещё раз.',
    retry: 'Попробовать ещё раз',
  },
]) {
  test(`[AC-03.5, AC-09.1, AC-09.2] ${path} shows an error page, and its button loads the post after a recovery`, async ({
    page,
    stub,
  }) => {
    await stub.fail(`/posts/${id}`, { status: 500 });

    const response = await page.goto(path);

    expect(response?.status()).toBe(500);
    await expect(page).toHaveTitle(title);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page.getByText(text)).toBeVisible();
    // The first load leaves the focus alone.
    await settled(page);
    await expect(page.getByRole('heading', { level: 1 })).not.toBeFocused();

    // A failed retry shows a new error page and focuses its heading.
    await page.getByRole('button', { name: retry }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);

    await stub.reset();
    await page.getByRole('button', { name: retry }).click();

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      `Title of post ${id}`,
    );
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(page).toHaveTitle(`Title of post ${id}`);
  });
}

const loadingPosts = [
  { id: 30, loading: 'Loading…' },
  { id: 40, loading: 'Загрузка…' },
];

for (const [index, { path, showMore }] of homePages.entries()) {
  const { id, loading } = loadingPosts[index];

  test(`[AC-03.7, AC-03.8, AC-09.1, AC-09.5] a click on ${path} shows a loading state until the post is ready, without motion when asked`, async ({
    page,
    stub,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await recordTransitions(page);
    await stub.fail(`/posts/${id}`, { delayMs: 2000 });
    await page.goto(path);
    const link = page.getByRole('link', {
      name: `Title of post ${id}`,
      exact: true,
    });
    for (let shown = 12; shown < id; shown += 12) {
      await page.getByRole('button', { name: showMore }).click();
      await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(
        shown + 12,
      );
    }

    await link.click();

    await expect(page.getByRole('status')).toHaveText(loading, {
      timeout: 1000,
    });
    await expect(page).toHaveTitle(loading, { timeout: 1000 });
    const pulse = await page
      .locator('[data-slot="skeleton"]')
      .first()
      .evaluate((node) => {
        const style = getComputedStyle(node);
        return {
          duration: style.animationDuration,
          count: style.animationIterationCount,
        };
      });
    expect(Number.parseFloat(pulse.duration)).toBeLessThan(0.001);
    // Otherwise an endless animation repeats every 0.01 ms.
    expect(pulse.count).toBe('1');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      `Title of post ${id}`,
    );
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(page).toHaveTitle(`Title of post ${id}`);
    await expect(page.getByRole('status')).toBeHidden();
    // Neither Show More nor a click on a post that is not ready yet runs a
    // view transition (AC-03.8).
    expect(await transitionCount(page)).toBe(0);
  });
}
