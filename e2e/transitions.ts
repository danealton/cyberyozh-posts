import type { Page } from '@playwright/test';

type Transition = { pseudoElements: string[]; durations: number[] };

declare global {
  interface Window {
    transitions: Transition[];
  }
}

/**
 * Records every view transition of the page and its animations once they
 * start, in `window.transitions`. Call before the first `goto`: a navigation
 * inside the site keeps the document and the records.
 */
export async function recordTransitions(page: Page) {
  await page.addInitScript(() => {
    window.transitions = [];
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (update) => {
      const transition = start(update);
      const record: Transition = { pseudoElements: [], durations: [] };
      window.transitions.push(record);
      transition.ready.then(() => {
        for (const animation of document.getAnimations()) {
          const effect = animation.effect as KeyframeEffect | null;
          if (!effect?.pseudoElement?.startsWith('::view-transition')) continue;
          record.pseudoElements.push(effect.pseudoElement);
          record.durations.push(Number(effect.getComputedTiming().duration));
        }
      });
      return transition;
    };
  });
}

export function transitionCount(page: Page) {
  return page.evaluate(() => window.transitions.length);
}
