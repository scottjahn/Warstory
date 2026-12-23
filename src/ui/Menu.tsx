import { version } from '../../package.json';
import { LEVELS, type Level } from '../ai/planner';
import { content } from '../content';
import { deckProblems } from '../engine';
import { chosenDeck, type SavedDeck } from '../game/decks';
import { leading, type Choices, type SavedBattle } from '../game/saves';
import { open } from './address';
import { NATION_MARKS } from './icons';
import { install, takeUpdate, useInstall } from './install';

const leaders = Object.values(content.leaders);
const lastName = (id: string) => content.leaders[id].name.split(' ').at(-1)!;

export const LEVEL_NAMES: Record<Level, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

interface Props {
  saved: SavedBattle | null;
  /** What is picked now: at first, what was picked last time. */
  choices: Choices;
  decks: SavedDeck[];
  onChoose: (choices: Choices) => void;
  onContinue: () => void;
  onStart: () => void;
}

export function Menu({ saved, choices, decks, onChoose, onContinue, onStart }: Props) {
  const { you, opponent, level } = choices;
  const device = useInstall();

  const pick = (label: string, value: string, choose: (id: string) => void) => (
    <fieldset>
      <legend>{label}</legend>
      <div className="leaders">
        {leaders.map((l) => (
          <label key={l.id} className={value === l.id ? 'chosen' : ''}>
            <input type="radio" name={label} value={l.id} checked={value === l.id} onChange={() => choose(l.id)} />
            <span className="mark">{NATION_MARKS[l.id]}</span>
            <span className="who">{lastName(l.id)}</span>
            <span className="nation">{l.nation}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
  const { directive } = content.leaders[you];
  const mine = decks.filter((deck) => deck.leader === you);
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
        {pick('You lead', you, (id) => onChoose(leading(choices, id)))}
        <p className="directive-text">
          <b>{directive.name}</b> {directive.text}
        </p>
        <div className="deck-choice">
          <label>
            Deck
            <select value={'id' in deck ? deck.id : ''} onChange={(e) => onChoose({ ...choices, decks: { ...choices.decks, [you]: e.target.value } })}>
              <option value="">Starter deck</option>
              {mine.map(({ id, name, cards }) => (
                <option key={id} value={id}>{`${name || 'No name'}${deckProblems(cards, you, content).length > 0 ? ' (not finished)' : ''}`}</option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => open(`#leader/${you}`)}>Leader and decks</button>
        </div>
        {problems.length > 0 && (
          <div id="deck-problems">
            {problems.map((problem) => <p key={problem} className="problem">{problem}</p>)}
          </div>
        )}
        {pick('Against', opponent, (id) => onChoose({ ...choices, opponent: id }))}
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
