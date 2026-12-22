import { useState, useSyncExternalStore } from 'react';
import { content, starterDecks } from '../content';
import type { Level } from '../ai/planner';
import { newBattle, openBattle, type Battle, type BattleOptions } from '../game/battle';
import { opponentAt } from '../game/opponent';
import { browserStorage, clearBattle, loadBattle, loadChoices, saveChoices, type Choices } from '../game/saves';
import { BattleScreen } from './battle/BattleScreen';
import { Bench } from './Bench';
import { Menu } from './Menu';

interface Props {
  /** Tests play at once and with a known seed. */
  pace?: BattleOptions['pace'];
  seed?: () => number;
}

const anySeed = () => Math.floor(Math.random() * 2 ** 31);

const onAddress = (changed: () => void) => {
  window.addEventListener('hashchange', changed);
  return () => window.removeEventListener('hashchange', changed);
};

export function App({ pace = 'normal', seed = anySeed }: Props) {
  const address = useSyncExternalStore(onAddress, () => location.hash);
  return address === '#bench' ? <Bench pace={pace} /> : <Game pace={pace} seed={seed} />;
}

function Game({ pace, seed }: Required<Props>) {
  const storage = browserStorage();
  const options = (level: Level): BattleOptions => ({ content, opponent: opponentAt(level), storage, pace });
  const [battle, setBattle] = useState<{ id: number; battle: Battle; choices: Choices } | null>(null);

  function show(next: Battle, choices: Choices): void {
    battle?.battle.leave();
    setBattle({ id: (battle?.id ?? 0) + 1, battle: next, choices });
  }
  function start(choices: Choices): void {
    clearBattle(storage);
    saveChoices(choices, storage);
    const { you, opponent, level } = choices;
    const players = [you, opponent].map((leader) => ({ leader, deck: starterDecks[leader].cards })) as Parameters<typeof newBattle>[0]['players'];
    show(newBattle({ seed: seed(), players, human: 0, level }, options(level)), choices);
  }

  if (battle) {
    return (
      <BattleScreen
        key={battle.id}
        battle={battle.battle}
        onAgain={() => start(battle.choices)}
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
      last={loadChoices(content, storage)}
      onStart={start}
      onContinue={() => {
        if (!saved) return;
        const [mine, theirs] = [saved.human, saved.human === 0 ? 1 : 0].map((seat) => saved.state.players[seat].leader);
        show(openBattle(saved, options(saved.level)), { you: mine, opponent: theirs, level: saved.level });
      }}
    />
  );
}
