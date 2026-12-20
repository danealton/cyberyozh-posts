import { getLocale, getTranslations } from 'next-intl/server';

export default async function Home() {
  const locale = await getLocale();
  const t = await getTranslations({ locale, namespace: 'Posts' });
  return (
    <main>
      <h1>{t('title')}</h1>
    </main>
  );
}
