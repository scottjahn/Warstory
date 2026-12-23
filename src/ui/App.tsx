import { useEffect, useState, useSyncExternalStore } from 'react';
import { content, starterDecks } from '../content';
import type { Level } from '../ai/planner';
import { deckProblems } from '../engine';
import { newBattle, openBattle, type Battle, type BattleOptions } from '../game/battle';
import { chosenDeck, deckBox, type SavedDeck } from '../game/decks';
import { readCode } from '../game/online/protocol';
import { loadSeat } from '../game/online/seat';
import { opponentAt } from '../game/opponent';
import { browserStorage, clearBattle, loadBattle, leading, loadChoices, saveChoices, type Choices } from '../game/saves';
import { goUp, open, useAddress } from './address';
import { BattleScreen } from './battle/BattleScreen';
import { Bench } from './Bench';
import { DeckEditor } from './decks/DeckEditor';
import { LeaderPage } from './decks/LeaderPage';
import { Menu } from './Menu';
import { OnlinePage } from './online/OnlinePage';

interface Props {
  /** Tests play at once and with a known seed. */
  pace?: BattleOptions['pace'];
  seed?: () => number;
}

const anySeed = () => Math.floor(Math.random() * 2 ** 31);

/** Goes to the screen in the address, or to the main menu when it names nothing there is. */
export function App({ pace = 'normal', seed = anySeed }: Props) {
  const address = useAddress();
  const [storage] = useState(browserStorage);
  const [box] = useState(() => deckBox(storage));
  const { decks, kept } = useSyncExternalStore(box.subscribe, box.getSnapshot);
  useEffect(() => {
    document.documentElement.scrollTop = 0;
  }, [address]);

  const [screen, leader, id] = address.slice(1).split('/');
  if (screen === 'bench') return <Bench pace={pace} />;
  // In the address of an invitation the code stands where a leader does for the other screens.
  if (screen === 'online' || screen === 'join') return <OnlinePage code={screen === 'join' ? readCode(leader ?? '') : null} pace={pace} decks={decks} />;
  if (!['leader', 'deck'].includes(screen) || !content.leaders[leader]) return <Game pace={pace} seed={seed} decks={decks} />;
  const deck = screen === 'deck' && decks.find((d) => d.id === id && d.leader === leader);
  if (deck) {
    return (
      <DeckEditor
        key={id}
        deck={deck}
        kept={kept}
        onChange={(part) => box.change(id, part)}
        onDelete={() => {
          goUp(`#leader/${leader}`);
          box.remove(id);
        }}
        onPlay={() => {
          const choices = loadChoices(content, storage);
          saveChoices({ ...leading(choices, leader), decks: { ...choices.decks, [leader]: id } }, storage);
          open('');
        }}
      />
    );
  }
  // Also where a deck was that has since been deleted.
  return <LeaderPage key={leader} leader={leader} decks={decks} box={box} />;
}

function Game({ pace, seed, decks }: Required<Props> & { decks: SavedDeck[] }) {
  const storage = browserStorage();
  const options = (level: Level): BattleOptions => ({ content, opponent: opponentAt(level), storage, pace });
  const [choices, setChoices] = useState(() => loadChoices(content, storage));
  const [battle, setBattle] = useState<{ id: number; battle: Battle } | null>(null);
  // Leaving in any way, such as the device's Back button, stops the battle. It is saved, so it can be carried on.
  useEffect(() => () => battle?.battle.leave(), [battle]);

  const show = (next: Battle) => setBattle({ id: (battle?.id ?? 0) + 1, battle: next });
  function choose(next: Choices): void {
    setChoices(next);
    saveChoices(next, storage);
  }
  function start(): void {
    const { you, opponent, level } = choices;
    const players = [
      { leader: you, deck: chosenDeck(you, choices.decks[you], decks).cards },
      { leader: opponent, deck: starterDecks[opponent].cards },
    ] as Parameters<typeof newBattle>[0]['players'];
    // Back to the menu, which says what is wrong with the deck.
    if (deckProblems(players[0].deck, you, content).length > 0) return setBattle(null);
    clearBattle(storage);
    show(newBattle({ seed: seed(), players, human: 0, level }, options(level)));
  }

  if (battle) return <BattleScreen key={battle.id} battle={battle.battle} onAgain={start} onLeave={() => setBattle(null)} />;
  const saved = loadBattle(content, storage);
  return (
    <Menu
      saved={saved}
      seated={loadSeat(storage) !== null}
      choices={choices}
      decks={decks}
      onChoose={choose}
      onStart={start}
      onContinue={() => {
        if (!saved) return;
        const [you, opponent] = [saved.human, saved.human === 0 ? 1 : 0].map((seat) => saved.state.players[seat].leader);
        choose({ ...choices, you, opponent, level: saved.level });
        show(openBattle(saved, options(saved.level)));
      }}
    />
  );
}
