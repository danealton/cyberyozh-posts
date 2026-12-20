import { defineRouting } from 'next-intl/routing';
import { DEFAULT_LOCALE, LOCALES } from '@/domain/routes';

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: 'as-needed',
  // The URL alone selects the language, not `Accept-Language` or a cookie.
  localeDetection: false,
  localeCookie: false,
});
