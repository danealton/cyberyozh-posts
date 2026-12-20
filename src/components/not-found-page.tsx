import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

export async function NotFoundPage() {
  const locale = await getLocale();
  const t = await getTranslations({ locale, namespace: 'NotFound' });
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p>{t('description')}</p>
    </main>
  );
}

function StatusNotFound(): never {
  notFound();
}

/**
 * Responds with status 404 and the not-found page. `notFound()` alone leaves
 * the page out of the HTML, and only JavaScript adds it. The HTML does contain
 * the fallback of a Suspense boundary, so the page is the fallback here.
 *
 * The status is 404 only if Next.js renders the whole route before it responds:
 * a dynamic route must await `params` outside Suspense, see `posts/[id]/layout`.
 */
export function NotFoundResponse() {
  return (
    <Suspense fallback={<NotFoundPage />}>
      <StatusNotFound />
    </Suspense>
  );
}
