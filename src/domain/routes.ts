type Locale = 'en' | 'ru';

export function postPath(id: number, _locale?: Locale): string {
  return `/post-${id}`;
}
