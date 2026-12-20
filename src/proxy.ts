import createMiddleware from 'next-intl/middleware';
import { routing } from '@/i18n/routing';

export default createMiddleware(routing);

export const config = {
  // Everything except the files of Next.js and paths with a dot.
  matcher: '/((?!_next|.*\\..*).*)',
};
