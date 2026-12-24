/** With models on the board, a unit's card appears beside it while the mouse rests on it. On a touch screen, holding it does more. */
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { content } from '../../content';
import { unitCard, type Unit } from '../../engine';
import { FullCard } from './cards';

const AFTER = 350;
const [WIDTH, HEIGHT] = [184, 230];

interface Resting {
  id: string;
  left: number;
  top: number;
}

export function useHover() {
  const [at, setAt] = useState<Resting | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const over = useRef<string | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function rest(id: string | undefined, tile?: Element | null): void {
    if (id === over.current) return;
    over.current = id;
    clearTimeout(timer.current);
    setAt(null);
    if (!id || !tile) return;
    timer.current = setTimeout(() => {
      const box = tile.getBoundingClientRect();
      const right = box.right + 8 + WIDTH < innerWidth;
      setAt({ id, left: right ? box.right + 8 : Math.max(4, box.left - 8 - WIDTH), top: Math.max(4, Math.min(box.top, innerHeight - HEIGHT - 4)) });
    }, AFTER);
  }

  return {
    at,
    handlers: {
      onPointerOver: (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        const tile = (e.target as Element).closest<HTMLElement>('.unit');
        rest(tile?.dataset.id, tile);
      },
      onPointerLeave: () => rest(undefined),
    },
  };
}

export function HoverCard({ units, at }: { units: Unit[]; at: Resting }) {
  const unit = units.find((u) => u.id === at.id);
  return unit ? (
    <div className="hover-card" style={{ left: at.left, top: at.top, width: WIDTH }} aria-hidden="true">
      <FullCard card={unitCard(unit, content)} />
    </div>
  ) : null;
}
