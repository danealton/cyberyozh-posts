import { type NextRequest, NextResponse } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import {
  commentsPath,
  parseLegacyPostRoute,
  parsePostRoute,
  postPath,
} from '@/domain/routes';
import { routing } from '@/i18n/routing';

const handleLocale = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const response = handleLocale(request);
  if (!response.ok) return response;

  const url = request.nextUrl.clone();
  const { pathname } = new URL(
    response.headers.get('x-middleware-rewrite') ?? request.url,
  );

  const legacy = parseLegacyPostRoute(pathname);
  if (legacy) {
    const { id, locale, view } = legacy;
    url.pathname =
      view === 'comments' ? commentsPath(id, locale) : postPath(id, locale);
    return NextResponse.redirect(url);
  }

  // A folder cannot be named `post-[id]`, so the pages live in `posts/[id]`.
  const route = parsePostRoute(pathname);
  if (route) {
    const { id, locale, view } = route;
    url.pathname = `/${locale}/posts/${id}${view === 'comments' ? '/comments' : ''}`;
    // The headers of next-intl include `Link` with the other languages.
    return NextResponse.rewrite(url, { headers: response.headers });
  }

  return response;
}

export const config = {
  // Everything except the files of Next.js and paths with a dot.
  matcher: '/((?!_next|.*\\..*).*)',
};
