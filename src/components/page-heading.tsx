'use client';

import { type ReactNode, useEffect, useRef } from 'react';

// Next.js leaves the focus where it was when a page changes, and its route
// announcer stays silent when the title does not change or the page streams in.
// The heading of the next page therefore takes the focus, but only after an
// action on the page: not on the first load, and not after Back or Forward,
// where the browser restores the place. Next.js shows the page of Back before
// `popstate`, so the action keeps its address: a Back while a post is still
// loading shows another address.
let focusTarget: string | null = null;

/** The heading of the page at `path` takes the focus when it renders next. */
export function focusNextPageHeading(path = location.pathname) {
  focusTarget = path;
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', (event) => {
    // With a modifier the link opens in a new tab or window.
    const modified =
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    const link =
      event.target instanceof Element && event.target.closest('a[href]');
    if (!modified && link instanceof HTMLAnchorElement) {
      focusNextPageHeading(link.pathname);
    }
  });
}

export function PageHeading({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const target = focusTarget;
    focusTarget = null;
    if (target === location.pathname) ref.current?.focus();
  }, []);
  return (
    <h1 ref={ref} tabIndex={-1} className="text-2xl font-semibold outline-none">
      {children}
    </h1>
  );
}
