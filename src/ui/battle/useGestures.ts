/** Dragging and long presses. Plain taps are ordinary clicks, so keyboards and screen readers work without this. */
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import type { TargetId } from '../../engine';

/** `card:c5`, `unit:u1` or `directive`. */
export type Source = string;

export interface Drag {
  source: Source;
  from: { x: number; y: number };
  x: number;
  y: number;
}

export interface Drop {
  source: Source;
  /** The unit or leader let go on, if any. Anywhere on a leader's bar counts as the leader. */
  target: TargetId | null;
  /** Let go over the player's own row or the space around it. */
  onBoard: boolean;
  /** Where in the player's row, counted from the left. */
  slot: number;
}

interface Handlers {
  /** Whether something may be dragged right now. */
  canDrag: (source: Source) => boolean;
  onPick: (source: Source) => void;
  onDrop: (drop: Drop) => void;
  onLook: (what: string) => void;
}

const DRAG_AFTER = 10;
const LONG_PRESS = 450;

export function useGestures({ canDrag, onPick, onDrop, onLook }: Handlers) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const press = useRef<{ id: number; x: number; y: number; source: Source | null; dragging: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The browser may send a click after a drag or long press; that one must not count as a tap. */
  const swallowClick = useRef(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  const end = () => {
    clearTimeout(timer.current);
    press.current = null;
    setDrag(null);
  };

  function onPointerDown(e: PointerEvent<HTMLElement>): void {
    if (e.button !== 0 || !e.isPrimary) return;
    swallowClick.current = false;
    const at = e.target as Element;
    const source = at.closest<HTMLElement>('[data-source]')?.dataset.source ?? null;
    const look = at.closest<HTMLElement>('[data-look]')?.dataset.look;
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, source, dragging: false };
    clearTimeout(timer.current);
    if (look) {
      timer.current = setTimeout(() => {
        swallowClick.current = true;
        end();
        onLook(look);
      }, LONG_PRESS);
    }
  }

  function onPointerMove(e: PointerEvent<HTMLElement>): void {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.dragging) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_AFTER) return;
      clearTimeout(timer.current);
      if (!p.source || !canDrag(p.source)) {
        press.current = null;
        return;
      }
      p.dragging = true;
      swallowClick.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      onPick(p.source);
    }
    setDrag({ source: p.source!, from: { x: p.x, y: p.y }, x: e.clientX, y: e.clientY });
  }

  function onPointerUp(e: PointerEvent<HTMLElement>): void {
    const p = press.current;
    if (p?.dragging && p.id === e.pointerId) {
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const row = [...e.currentTarget.querySelectorAll('.row.mine .unit')].map((u) => u.getBoundingClientRect());
      onDrop({
        source: p.source!,
        target: under?.closest<HTMLElement>('[data-target]')?.dataset.target ?? under?.closest<HTMLElement>('[data-leader]')?.dataset.leader ?? null,
        onBoard: under?.closest('.row, .desk') != null,
        slot: row.filter((r) => r.left + r.width / 2 < e.clientX).length,
      });
    }
    end();
    // That click comes at once if it comes at all. Later ones are real, even from a keyboard with no press before them.
    setTimeout(() => (swallowClick.current = false), 100);
  }

  return {
    drag,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: end,
      onContextMenu: (e: MouseEvent) => e.preventDefault(),
      onClickCapture: (e: MouseEvent) => {
        if (!swallowClick.current) return;
        swallowClick.current = false;
        e.stopPropagation();
        e.preventDefault();
      },
    },
  };
}
