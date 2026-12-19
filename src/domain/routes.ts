type Locale = 'en' | 'ru';

const DEFAULT_LOCALE: Locale = 'en';

export function postPath(id: number, locale: Locale = DEFAULT_LOCALE): string {
  const prefix = locale === DEFAULT_LOCALE ? '' : `/${locale}`;
  return `${prefix}/post-${id}`;
}

export function commentsPath(id: number, locale?: Locale): string {
  return `${postPath(id, locale)}-comments`;
}
