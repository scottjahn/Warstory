/** Puts the models under the battle screen. They are fetched when first wanted, and without them the flat board stays. */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { GameEvent, Seat } from '../../../engine';
import { withoutModels } from '../currentBoard';
import type { ModelBoard } from './board';
import type { BoardUnit } from './world';

interface Props {
  battle: RefObject<HTMLElement | null>;
  nations: { mine: string; theirs: string };
  seat: Seat;
  units: BoardUnit[];
  events: GameEvent[];
  coming: GameEvent[];
  frame: number;
  /** Whether there are models to see now. */
  onReady: (ready: boolean) => void;
}

export function Models({ battle, nations: { mine, theirs }, seat, units, events, coming, frame, onReady }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const [board, setBoard] = useState<ModelBoard | null>(null);

  useEffect(() => {
    let open: ModelBoard | null = null;
    let left = false;
    const [page, place] = [battle.current, holder.current];
    // A device may take its graphics memory back while the game is out of sight, and return it later.
    const lost = () => onReady(false);
    const back = () => onReady(true);
    place?.addEventListener('webglcontextlost', lost, true);
    place?.addEventListener('webglcontextrestored', back, true);
    import('./board').then(({ openBoard }) => {
      if (left || !page || !place) return;
      open = openBoard(page, place, { mine, theirs });
      setBoard(open);
      onReady(true);
    }).catch(() => {
      // The battle goes on without them, and without waiting for them.
      withoutModels();
      onReady(false);
    });
    return () => {
      left = true;
      place?.removeEventListener('webglcontextlost', lost, true);
      place?.removeEventListener('webglcontextrestored', back, true);
      open?.close();
      setBoard(null);
      onReady(false);
    };
  }, [battle, mine, theirs, onReady]);

  // After every drawing of the page, because any of them can move the units.
  useLayoutEffect(() => board?.sync(units));
  useLayoutEffect(() => {
    board?.play(events, coming, seat);
  }, [board, frame, events, coming, seat]);

  return (
    <>
      <div className="ground theirs" />
      <div className="ground mine" />
      <div ref={holder} className="models-canvas" aria-hidden="true" />
    </>
  );
}
