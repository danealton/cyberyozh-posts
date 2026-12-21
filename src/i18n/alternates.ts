import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { routing } from '@/i18n/routing';

/** The `hreflang` links to the same page in every language. */
export function alternates(
  path: (locale: Locale) => string,
): Metadata['alternates'] {
  return {
    languages: Object.fromEntries(
      routing.locales.map((locale) => [locale, path(locale)]),
    ),
  };
}
