import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';
import { settled } from './pages';
import { test } from './stub';

// Posts that no other test opens or prefetches, see post.errors.spec.ts.

for (const { path, id, title } of [
  { path: '/post-90', id: 90, title: 'Something went wrong' },
  { path: '/ru/post-91', id: 91, title: 'Что-то пошло не так' },
]) {
  test(`[NFR-01] axe finds no violations on the error page on ${path}`, async ({
    page,
    stub,
  }) => {
    await stub.fail(`/posts/${id}`, { status: 500 });
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);

    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  });
}

test('[AC-09.2] Back while a post is loading does not move the focus', async ({
  page,
  stub,
}) => {
  // Prefetches would put the posts up to 96 into the cache of the server.
  await page.route('**/post-*', (route) =>
    route.request().headers()['next-router-prefetch']
      ? route.abort()
      : route.continue(),
  );
  await stub.fail('/posts/93', { delayMs: 2000 });
  await page.goto('/');
  for (let shown = 24; shown <= 96; shown += 12) {
    await page.getByRole('button', { name: 'Show more' }).click();
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(
      shown,
    );
  }

  await page
    .getByRole('link', { name: 'Title of post 93', exact: true })
    .click();
  await expect(page.getByRole('status')).toHaveText('Loading…');
  await page.goBack();

  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveText('Posts');
  await settled(page);
  await expect(heading).not.toBeFocused();
});

test('[AC-09.5] the notifications do not move when the system asks for reduced motion', async ({
  page,
  stub,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await stub.fail('/posts?_start=12&_limit=12', { status: 500 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(
    page.getByText('Could not load more posts. Try again.'),
  ).toBeVisible();
  // The list of notifications has no height: its items are positioned.
  const toaster = page.locator('[data-sonner-toaster]');

  const seconds = await toaster.evaluate((node) =>
    Number.parseFloat(getComputedStyle(node).transitionDuration),
  );
  expect(seconds).toBeLessThan(0.001);
});
