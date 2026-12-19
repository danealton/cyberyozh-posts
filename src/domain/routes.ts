type Locale = 'en' | 'ru';

const DEFAULT_LOCALE: Locale = 'en';

export function postPath(id: number, locale: Locale = DEFAULT_LOCALE): string {
  const prefix = locale === DEFAULT_LOCALE ? '' : `/${locale}`;
  return `${prefix}/post-${id}`;
}

export function commentsPath(_id: number, _locale?: Locale): string {
  throw new Error('Not implemented');
}
