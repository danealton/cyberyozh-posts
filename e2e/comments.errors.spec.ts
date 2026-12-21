import { expect } from '@playwright/test';
import { cards } from './pages';
import { test } from './stub';

// Failures of reading need a post that is not cached, see post.errors.spec.ts.
// Sending is never cached, so any post will do.

test('[AC-04.3] an API failure shows the error page, and its button loads the comments after a recovery', async ({
  page,
  stub,
}) => {
  await stub.fail('/posts/80/comments', { status: 500 });

  const response = await page.goto('/post-80-comments');

  expect(response?.status()).toBe(500);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Something went wrong',
  );

  await stub.reset();
  await page.getByRole('button', { name: 'Try again' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Title of post 80',
  );
  await expect(cards(page)).toHaveCount(5);
});

for (const { path, labels, send, failed } of [
  {
    path: '/post-2-comments',
    labels: ['Name', 'Email', 'Comment'],
    send: 'Send',
    failed: 'The comment was not added. Try again.',
  },
  {
    path: '/ru/post-2-comments',
    labels: ['Имя', 'Email', 'Комментарий'],
    send: 'Отправить',
    failed: 'Комментарий не добавлен. Попробуйте ещё раз.',
  },
]) {
  test(`[AC-05.5, AC-05.8] ${path} shows the comment at once and removes it when the API fails`, async ({
    page,
    stub,
  }) => {
    await stub.fail('/posts/2/comments', {
      method: 'POST',
      status: 500,
      delayMs: 1000,
    });
    await page.goto(path);
    const values = ['Ann', 'ann@example.com', 'Hello'];
    const fields = labels.map((name) =>
      page.getByRole('textbox', { name, exact: true }),
    );
    for (const [index, value] of values.entries()) {
      await fields[index].fill(value);
    }
    const button = page.getByRole('button', { name: send });

    await button.click();

    await expect(cards(page)).toHaveCount(6, { timeout: 800 });
    await expect(cards(page).last().getByRole('heading')).toHaveText('Ann');
    await expect(button).toBeDisabled();
    await expect(fields[0]).not.toBeEditable();
    // The disabled button does not stop the Enter key in a field.
    await fields[0].press('Enter');

    await expect(page.getByText(failed)).toBeVisible();
    await expect(cards(page)).toHaveCount(5);
    for (const [index, value] of values.entries()) {
      await expect(fields[index]).toHaveValue(value);
    }
    expect(await stub.requests()).toMatchObject({
      'POST /posts/2/comments': 1,
    });

    await stub.fail('/posts/2/comments', { method: 'POST', delayMs: 1000 });
    await button.click();

    // Before the answer: the notification about the result would replace it.
    await expect(page.getByText(failed)).toBeHidden({ timeout: 800 });
    await expect(button).toBeDisabled();
    await expect(button).toBeEnabled();
    await expect(cards(page)).toHaveCount(6);
    await expect(fields[0]).toHaveValue('');
  });
}

test('[AC-05.5] a lost connection keeps the entered values', async ({
  page,
}) => {
  await page.goto('/post-3-comments');
  const name = page.getByRole('textbox', { name: 'Name', exact: true });
  await name.fill('Ann');
  await page.getByRole('textbox', { name: 'Email' }).fill('ann@example.com');
  await page.getByRole('textbox', { name: 'Comment' }).fill('Hello');
  await page.context().setOffline(true);

  await page.getByRole('button', { name: 'Send' }).click();

  await expect(
    page.getByText('The comment was not added. Try again.'),
  ).toBeVisible();
  await expect(cards(page)).toHaveCount(5);
  await expect(name).toHaveValue('Ann');

  await page.context().setOffline(false);
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(cards(page)).toHaveCount(6);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('[AC-05.6] an API failure shows a message and keeps the values', async ({
    page,
    stub,
  }) => {
    await stub.fail('/posts/4/comments', { method: 'POST', status: 500 });
    await page.goto('/ru/post-4-comments');
    const name = page.getByRole('textbox', { name: 'Имя', exact: true });
    await name.fill('Ann');
    await page.getByRole('textbox', { name: 'Email' }).fill('ann@example.com');
    await page.getByRole('textbox', { name: 'Комментарий' }).fill('Hello');

    await page.getByRole('button', { name: 'Отправить' }).click();

    // `getByText` skips the contents of `noscript`.
    const message = page.locator('form noscript p');
    await expect(message).toBeVisible();
    await expect(message).toHaveText(
      'Комментарий не добавлен. Попробуйте ещё раз.',
    );
    await expect(name).toHaveValue('Ann');
    await expect(cards(page)).toHaveCount(5);
  });
});
