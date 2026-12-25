import { useEffect, useRef } from 'react';

/**
 * Tells a screen reader that another screen has opened, by moving to its heading, and names the window after it. Not at
 * the start, when the page is read from the top anyway.
 */
export function useArrival(...place: unknown[]): void {
  const first = useRef(true);
  useEffect(() => {
    const heading = document.querySelector<HTMLElement>('main h1');
    const name = heading?.textContent ?? '';
    document.title = !name || name === 'Warstory' ? 'Warstory' : `${name} · Warstory`;
    const inside = document.activeElement?.closest('main, [role="dialog"]');
    if (!first.current && heading && !inside) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    first.current = false;
    // The place is a list of plain values, which is what React wants here.
  }, place);
}
