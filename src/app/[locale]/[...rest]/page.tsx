import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { NotFoundResponse } from '@/components/not-found-page';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations({ locale, namespace: 'NotFound' });
  return { title: t('title') };
}

// Without this page an unknown address gets the built-in page of Next.js.
export default function UnknownPage() {
  return <NotFoundResponse />;
}
