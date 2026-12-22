import { useState } from 'react';
import { simpleCommand } from '../ai/simplePlayer';
import { content, testDeck } from '../content';
import { newBattle, openBattle, type Battle, type BattleOptions } from '../game/battle';
import { browserStorage, clearBattle, loadBattle } from '../game/saves';
import { BattleScreen } from './battle/BattleScreen';
import { Menu } from './Menu';

interface Props {
  /** Tests play at once and with a known seed. */
  pace?: BattleOptions['pace'];
  seed?: () => number;
}

const anySeed = () => Math.floor(Math.random() * 2 ** 31);

export function App({ pace = 'normal', seed = anySeed }: Props) {
  const storage = browserStorage();
  const options: BattleOptions = { content, opponent: simpleCommand, storage, pace };
  const [battle, setBattle] = useState<{ id: number; battle: Battle; you: string; opponent: string } | null>(null);

  function show(next: Battle, you: string, opponent: string): void {
    battle?.battle.leave();
    setBattle({ id: (battle?.id ?? 0) + 1, battle: next, you, opponent });
  }
  function start(you: string, opponent: string): void {
    clearBattle(storage);
    const players = [you, opponent].map((leader) => ({ leader, deck: testDeck })) as Parameters<typeof newBattle>[0]['players'];
    show(newBattle({ seed: seed(), players, human: 0 }, options), you, opponent);
  }

  if (battle) {
    return (
      <BattleScreen
        key={battle.id}
        battle={battle.battle}
        onAgain={() => start(battle.you, battle.opponent)}
        onLeave={() => {
          battle.battle.leave();
          setBattle(null);
        }}
      />
    );
  }
  const saved = loadBattle(content, storage);
  return (
    <Menu
      saved={saved}
      onStart={start}
      onContinue={() => {
        if (!saved) return;
        const [mine, theirs] = [saved.human, saved.human === 0 ? 1 : 0].map((seat) => saved.state.players[seat].leader);
        show(openBattle(saved, options), mine, theirs);
      }}
    />
  );
}
