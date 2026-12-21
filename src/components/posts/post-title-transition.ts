/**
 * The name that pairs the title of a card with the heading of its post, so the
 * title moves from one to the other (AC-03.8).
 */
export function postTitleTransition(id: number) {
  return `post-title-${id}`;
}

/**
 * The type of the navigation from a card to its post: only it moves the title.
 * Without it every navigation between pages with the pair would, the language
 * switcher included.
 */
export const OPEN_POST = 'open-post';
