/**
 * Playing without a pointer. Tab and Enter work by themselves, because everything is a button. This adds the arrow keys,
 * takes the focus on to what can be done with a card or unit once it is picked up, and keeps it from getting lost when
 * the thing it was on is gone.
 */
import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';

/** From the top of the screen down. The arrows go along one of these and from one to the next. */
const GROUPS = ['.bar.theirs button', '.row.theirs .unit', '.desk button', '.row.mine .unit', '.bar.mine button', '.hand .hand-card'];
const DESK = 2;

const inDialog = (at: Element): boolean => at.closest('[role="dialog"]') !== null;

export function useKeys(root: RefObject<HTMLElement | null>, source: string | null, onBack: () => void) {
  /** Where the focus was last, or null for someone who uses a pointer. */
  const last = useRef<{ group: number; index: number } | null>(null);
  const items = (group: number) => [...(root.current?.querySelectorAll<HTMLButtonElement>(GROUPS[group]) ?? [])].filter((b) => !b.disabled);
  const place = (at: Element) => {
    const group = GROUPS.findIndex((selector) => at.closest(selector));
    return group < 0 ? { group: DESK, index: 0 } : { group, index: items(group).indexOf(at.closest(GROUPS[group])!) };
  };

  // On to the first target, or to the button that plays what has no target.
  useEffect(() => {
    if (source && last.current) root.current?.querySelector<HTMLElement>('.unit.aim, .leader.aim, .desk .play')?.focus();
  }, [source, root]);

  // A card that was played or a unit that fell takes the focus with it. Its neighbour gets it, never a button that does
  // something at once: whoever presses Enter twice must not end their turn by it.
  useEffect(() => {
    const now = document.activeElement as HTMLButtonElement | null;
    if (!last.current || (now && now !== document.body && !now.disabled)) return;
    const { group, index } = last.current;
    const near = group === DESK ? [] : items(group);
    (near[Math.min(index, near.length - 1)] ?? root.current?.querySelector<HTMLElement>('.desk'))?.focus();
  });

  return {
    onPointerDown: () => {
      last.current = null;
    },
    onFocus: (at: Element) => {
      // A tap gives a button the focus too, but then nobody is steering with it.
      if (!inDialog(at) && last.current) last.current = place(at);
    },
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      const at = e.target as HTMLElement;
      if (inDialog(at)) return;
      const { group, index } = (last.current = place(at));
      if (e.key === 'Escape') {
        if (source) root.current?.querySelector<HTMLElement>(`[data-source="${source}"]`)?.focus();
        return onBack();
      }
      const along = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      const across = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (!along && !across) return;
      e.preventDefault();
      if (along) return items(group)[index + along]?.focus();
      let to = group + across!;
      while (GROUPS[to] && items(to).length === 0) to += across!;
      const next = GROUPS[to] ? items(to) : [];
      const share = index / Math.max(1, items(group).length - 1);
      next[Math.round(Math.min(1, Math.max(0, share)) * (next.length - 1))]?.focus();
    },
  };
}
