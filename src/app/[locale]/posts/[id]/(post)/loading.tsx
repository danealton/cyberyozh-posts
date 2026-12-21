import { getLocale, getTranslations } from 'next-intl/server';
import { Skeleton } from '@/components/ui/skeleton';

export default async function PostLoading() {
  const locale = await getLocale();
  const t = await getTranslations({ locale, namespace: 'Post' });
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <title>{t('loading')}</title>
      <p role="status" className="sr-only">
        {t('loading')}
      </p>
      <Skeleton className="h-8 w-3/4" />
      <Skeleton className="h-24" />
      <Skeleton className="h-9 w-28" />
    </main>
  );
}
