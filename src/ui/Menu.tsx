import { version } from '../../package.json';
import { LEVELS, type Level } from '../ai/planner';
import { content } from '../content';
import { deckProblems } from '../engine';
import { chosenDeck, type SavedDeck } from '../game/decks';
import { leading, type Choices, type SavedBattle } from '../game/saves';
import { open } from './address';
import { install, takeUpdate, useInstall } from './install';
import { DeckPick, lastName, LeaderPick } from './Picks';

export const LEVEL_NAMES: Record<Level, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

interface Props {
  saved: SavedBattle | null;
  /** There is an online game to go back to. */
  seated: boolean;
  /** What is picked now: at first, what was picked last time. */
  choices: Choices;
  decks: SavedDeck[];
  onChoose: (choices: Choices) => void;
  onContinue: () => void;
  onStart: () => void;
}

export function Menu({ saved, seated, choices, decks, onChoose, onContinue, onStart }: Props) {
  const { you, opponent, level } = choices;
  const device = useInstall();

  const { directive } = content.leaders[you];
  const deck = chosenDeck(you, choices.decks[you], decks);
  const problems = deckProblems(deck.cards, you, content);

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
      {saved && (
        <button type="button" className="primary" onClick={onContinue}>
          Carry on your battle
          <small>{`${lastName(saved.state.players[saved.human].leader)} against ${lastName(saved.state.players[saved.human === 0 ? 1 : 0].leader)} (${LEVEL_NAMES[saved.level]}), turn ${Math.max(1, saved.state.turn)}`}</small>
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
        <fieldset>
          <legend>Difficulty</legend>
          <div className="levels">
            {LEVELS.map((l) => (
              <label key={l} className={level === l ? 'chosen' : ''}>
                <input type="radio" name="Difficulty" value={l} checked={level === l} onChange={() => onChoose({ ...choices, level: l })} />
                {LEVEL_NAMES[l]}
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className={saved ? '' : 'primary'} disabled={problems.length > 0} aria-describedby={problems.length > 0 ? 'deck-problems' : undefined}>
          Start battle
          {saved && <small>Gives up the battle in progress</small>}
        </button>
      </form>
      {!seated && (
        <button type="button" onClick={() => open('#online')}>
          Play online
          <small>Against a friend, or whoever is waiting</small>
        </button>
      )}
      <footer>
        <span>{`Version ${version}`}</span>
        <a href="#bench">Test bench</a>
        {device.install && (
          <button type="button" onClick={install}>
            Install on this device
          </button>
        )}
      </footer>
    </main>
  );
}
