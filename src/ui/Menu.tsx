import { useState } from 'react';
import { version } from '../../package.json';
import { content } from '../content';
import { campaigns, findBattle } from '../content/campaigns';
import { deckProblems } from '../engine';
import { chosenDeck, type SavedDeck } from '../game/decks';
import type { Progress } from '../game/progress';
import { leading, type Choices, type SavedBattle } from '../game/saves';
import { open } from './address';
import { wonOf } from './campaign/wonOf';
import { BoardSwitch } from './battle/BoardSwitch';
import { currentBoard } from './battle/currentBoard';
import { install, takeUpdate, useInstall } from './install';
import { DeckPick, lastName, LeaderPick, LEVEL_NAMES, LevelPick } from './Picks';

interface Props {
  saved: SavedBattle | null;
  /** There is an online game to go back to. */
  seated: boolean;
  /** What is picked now: at first, what was picked last time. */
  choices: Choices;
  decks: SavedDeck[];
  progress: Progress;
  /** They have played before, so the lessons need not come first. */
  learned: boolean;
  onChoose: (choices: Choices) => void;
  onContinue: () => void;
  onStart: () => void;
}

/** Who is fighting whom, or where, how hard and for how long. */
export function describeSaved({ state, human, level, campaign }: SavedBattle): string {
  const [you, enemy] = [human, human === 0 ? 1 : 0].map((seat) => lastName(state.players[seat].leader));
  const battle = findBattle(campaign)?.battle.name;
  return `${battle ? `${you}: ${battle}` : `${you} against ${enemy}`} (${LEVEL_NAMES[level]}), turn ${Math.max(1, state.turn)}`;
}

export function Menu({ saved, seated, choices, decks, progress, learned, onChoose, onContinue, onStart }: Props) {
  const { you, opponent, level } = choices;
  const device = useInstall();
  const [board, setBoard] = useState(currentBoard);

  const { directive } = content.leaders[you];
  const deck = chosenDeck(you, choices.decks[you], decks);
  const problems = deckProblems(deck.cards, you, content);

  const lessons = (
    <button type="button" className={learned ? '' : 'primary'} onClick={() => open('#learn')}>
      Learn to play
      <small>{learned ? 'A first battle with lessons' : 'New here? Start with a short battle that explains itself'}</small>
    </button>
  );

  return (
    <main className="menu-page">
      <h1>Warstory</h1>
      {device.update && (
        <button type="button" className="news" onClick={takeUpdate}>
          New version ready
          <small>Tap to update</small>
        </button>
      )}
      {seated && (
        <button type="button" className="primary" onClick={() => open('#online')}>
          Back to your online game
          <small>The clock keeps running without you</small>
        </button>
      )}
      {!learned && lessons}
      {saved && (
        <button type="button" className="primary" onClick={onContinue}>
          Carry on your battle
          <small>{describeSaved(saved)}</small>
        </button>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onStart();
        }}
      >
        <LeaderPick label="You lead" value={you} onPick={(id) => onChoose(leading(choices, id))} />
        <p className="directive-text">
          <b>{directive.name}</b> {directive.text}
        </p>
        <DeckPick leader={you} value={'id' in deck ? deck.id : ''} decks={decks} problems={problems} onPick={(id) => onChoose({ ...choices, decks: { ...choices.decks, [you]: id } })}>
          <button type="button" onClick={() => open(`#leader/${you}`)}>Leader and decks</button>
        </DeckPick>
        <LeaderPick label="Against" value={opponent} onPick={(id) => onChoose({ ...choices, opponent: id })} />
        <LevelPick value={level} onPick={(level) => onChoose({ ...choices, level })} />
        <button type="submit" className={saved || !learned ? '' : 'primary'} disabled={problems.length > 0} aria-describedby={problems.length > 0 ? 'deck-problems' : undefined}>
          Start battle
          {saved && <small>Gives up the battle in progress</small>}
        </button>
      </form>
      <button type="button" onClick={() => open('#campaign')}>
        Campaign
        <small>{wonOf(campaigns, progress)}</small>
      </button>
      {!seated && (
        <button type="button" onClick={() => open('#online')}>
          Play online
          <small>Against a friend, or whoever is waiting</small>
        </button>
      )}
      {learned && lessons}
      <footer>
        <span>{`Version ${version}`}</span>
        <a href="#bench">Test bench</a>
        <BoardSwitch board={board} onChange={setBoard} />
        {device.install && (
          <button type="button" onClick={install}>
            Install on this device
          </button>
        )}
      </footer>
    </main>
  );
}
