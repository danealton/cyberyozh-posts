const LOCALES = ['en', 'ru'] as const;
type Locale = (typeof LOCALES)[number];
type PostRoute = { locale: Locale; id: number; view: 'post' | 'comments' };

const DEFAULT_LOCALE: Locale = 'en';

const POST_ROUTE = new RegExp(
  `^/(${LOCALES.join('|')})/post-([1-9]\\d*)(-comments)?$`,
);

const LEGACY_POST_ROUTE = new RegExp(
  `^/(${LOCALES.join('|')})/posts/([1-9]\\d*)(/comments)?$`,
);

export function postPath(id: number, locale: Locale = DEFAULT_LOCALE): string {
  const prefix = locale === DEFAULT_LOCALE ? '' : `/${locale}`;
  return `${prefix}/post-${id}`;
}

export function commentsPath(id: number, locale?: Locale): string {
  return `${postPath(id, locale)}-comments`;
}

export function parsePostRoute(path: string): PostRoute | null {
  const match = path.match(POST_ROUTE);
  if (!match) return null;
  const [, locale, id, comments] = match;
  const postId = Number(id);
  if (!Number.isSafeInteger(postId)) return null;
  return {
    locale: locale as Locale,
    id: postId,
    view: comments ? 'comments' : 'post',
  };
}

export function parseLegacyPostRoute(path: string): PostRoute | null {
  const match = path.match(LEGACY_POST_ROUTE);
  if (!match) return null;
  const [, locale, id, comments] = match;
  const postId = Number(id);
  if (!Number.isSafeInteger(postId)) return null;
  return {
    locale: locale as Locale,
    id: postId,
    view: comments ? 'comments' : 'post',
  };
}
