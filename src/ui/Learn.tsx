/** The lessons, at `#learn`: a first battle that teaches the game. */
import { useEffect, useState } from 'react';
import { content } from '../content';
import type { BattleOptions } from '../game/battle';
import { browserStorage } from '../game/saves';
import { newTutorial } from '../game/tutorial';
import { goUp } from './address';
import { BattleScreen } from './battle/BattleScreen';
import { boardTiming } from './battle/currentBoard';

const begin = (pace: BattleOptions['pace']) => newTutorial({ content, storage: browserStorage(), pace, timing: boardTiming });

export function Learn({ pace }: { pace: BattleOptions['pace'] }) {
  const [{ id, battle, guide }, setGame] = useState(() => ({ id: 0, ...begin(pace) }));
  useEffect(() => () => battle.leave(), [battle]);
  return <BattleScreen key={id} battle={battle} guide={guide} onAgain={() => setGame({ id: id + 1, ...begin(pace) })} onLeave={() => goUp('')} exit="Main menu" />;
}
