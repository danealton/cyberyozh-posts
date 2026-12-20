export const LOCALES = ['en', 'ru'] as const;
type Locale = (typeof LOCALES)[number];
type PostRoute = { locale: Locale; id: number; view: 'post' | 'comments' };

export const DEFAULT_LOCALE: Locale = 'en';

const LOCALE_GROUP = `(${LOCALES.join('|')})`;
const ID_GROUP = '([1-9]\\d*)';
const POST_ROUTE = new RegExp(
  `^/${LOCALE_GROUP}/post-${ID_GROUP}(-comments)?$`,
);
const LEGACY_POST_ROUTE = new RegExp(
  `^/${LOCALE_GROUP}/posts/${ID_GROUP}(/comments)?$`,
);

export function postPath(id: number, locale: Locale = DEFAULT_LOCALE): string {
  const prefix = locale === DEFAULT_LOCALE ? '' : `/${locale}`;
  return `${prefix}/post-${id}`;
}

export function commentsPath(id: number, locale?: Locale): string {
  return `${postPath(id, locale)}-comments`;
}

export function parsePostRoute(path: string): PostRoute | null {
  return parseRoute(path, POST_ROUTE);
}

export function parseLegacyPostRoute(path: string): PostRoute | null {
  return parseRoute(path, LEGACY_POST_ROUTE);
}

function parseRoute(path: string, pattern: RegExp): PostRoute | null {
  const match = path.match(pattern);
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
