import Link from 'next/link';
import type { Locale } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { routing } from '@/i18n/routing';

type LocaleSwitcherProps = {
  /** The public address of the current page in a language. */
  path: (locale: Locale) => string;
};

/**
 * Links to the current page in the other languages. Each page passes its own
 * addresses: the proxy rewrites them, so the router knows only internal ones.
 */
export async function LocaleSwitcher({ path }: LocaleSwitcherProps) {
  const locale = await getLocale();
  const t = await getTranslations({ locale, namespace: 'App' });
  const others = routing.locales.filter((other) => other !== locale);
  // Each language is named in itself, by its own dictionary.
  const names = await Promise.all(
    others.map(async (other) =>
      (await getTranslations({ locale: other, namespace: 'App' }))(
        'languageName',
      ),
    ),
  );
  return (
    <header className="mx-auto flex w-full max-w-5xl justify-end px-4 pt-4">
      <nav aria-label={t('language')}>
        <ul className="flex gap-4 text-sm">
          {others.map((other, index) => (
            <li key={other}>
              <Link
                href={path(other)}
                lang={other}
                // The prefetched `/ru` teaches the router that a one-segment
                // address is the list, and the prefetches of `/post-N` get 404.
                prefetch={false}
                className="underline-offset-4 hover:underline"
              >
                {names[index]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
