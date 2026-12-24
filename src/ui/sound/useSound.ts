import { useEffect, useRef } from 'react';
import type { BattleSnapshot } from '../../game/stage';
import { cuesFor, shakes } from './cues';
import { hush, play, setMusic, vibrate } from './player';

/** What is heard and felt in a battle. `over` is false until everything has been shown. */
export function useBattleSound({ view, events, coming, frame }: BattleSnapshot, modelled: boolean, over: boolean): void {
  const seen = useRef(-1);
  useEffect(() => {
    // The same frame can be drawn twice.
    if (seen.current === frame) return;
    seen.current = frame;
    play(cuesFor(events, coming, view, modelled));
    vibrate(shakes(events, view));
  }, [frame, events, coming, view, modelled]);

  const won = view.result?.winner === view.seat;
  const start = useRef(over);
  useEffect(() => {
    setMusic(over ? null : 'battle');
    // Not for a battle that was over when it was opened.
    if (over && !start.current) play([{ sound: won ? 'victory' : 'defeat', at: 150 }]);
  }, [over, won]);
  useEffect(() => () => {
    hush();
    setMusic('menu');
  }, []);
}
