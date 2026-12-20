'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

export default function PostError({ retry }: { retry: () => void }) {
  const t = useTranslations('Error');
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <title>{t('title')}</title>
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p role="alert">{t('description')}</p>
      <Button size="lg" className="self-start" onClick={retry}>
        {t('retry')}
      </Button>
    </main>
  );
}
