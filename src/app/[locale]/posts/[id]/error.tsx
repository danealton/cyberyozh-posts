'use client';

import { useTranslations } from 'next-intl';
import { focusNextPageHeading, PageHeading } from '@/components/page-heading';
import { Button } from '@/components/ui/button';

export default function PostError({ retry }: { retry: () => void }) {
  const t = useTranslations('Error');
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <title>{t('title')}</title>
      <PageHeading>{t('title')}</PageHeading>
      <p role="alert">{t('description')}</p>
      <Button
        size="lg"
        className="self-start"
        onClick={() => {
          focusNextPageHeading();
          retry();
        }}
      >
        {t('retry')}
      </Button>
    </main>
  );
}
