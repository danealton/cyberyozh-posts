type Locale = 'en' | 'ru';
type PostRoute = { locale: Locale; id: number; view: 'post' | 'comments' };

const DEFAULT_LOCALE: Locale = 'en';

export function postPath(id: number, locale: Locale = DEFAULT_LOCALE): string {
  const prefix = locale === DEFAULT_LOCALE ? '' : `/${locale}`;
  return `${prefix}/post-${id}`;
}

export function commentsPath(id: number, locale?: Locale): string {
  return `${postPath(id, locale)}-comments`;
}

export function parsePostRoute(path: string): PostRoute | null {
  const [, locale, id, comments] = path.match(
    /\/(\w+)\/post-(\d+)(-comments)?/,
  ) as RegExpMatchArray;
  return {
    locale: locale as Locale,
    id: Number(id),
    view: comments ? 'comments' : 'post',
  };
}
