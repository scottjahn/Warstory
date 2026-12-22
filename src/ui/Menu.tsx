import { useState } from 'react';
import { version } from '../../package.json';
import { LEVELS, type Level } from '../ai/planner';
import { content, starterDecks } from '../content';
import type { Choices, SavedBattle } from '../game/saves';
import { NATION_MARKS } from './icons';
import { install, takeUpdate, useInstall } from './install';

const leaders = Object.values(content.leaders);
const lastName = (id: string) => content.leaders[id].name.split(' ').at(-1)!;

export const LEVEL_NAMES: Record<Level, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

interface Props {
  saved: SavedBattle | null;
  /** What was picked last time. */
  last: Choices;
  onContinue: () => void;
  onStart: (choices: Choices) => void;
}

export function Menu({ saved, last, onContinue, onStart }: Props) {
  const [you, setYou] = useState(last.you);
  const [opponent, setOpponent] = useState(last.opponent);
  const [level, setLevel] = useState(last.level);
  const device = useInstall();

  /** Choosing the leader you are facing swaps the two, since people rarely want a mirror match by accident. */
  function chooseYou(id: string): void {
    if (id === opponent) setOpponent(you);
    setYou(id);
  }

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
          onStart({ you, opponent, level });
        }}
      >
        {pick('You lead', you, chooseYou)}
        <p className="directive-text">
          <b>{directive.name}</b> {directive.text}
          <br />
          <b>Deck</b> {starterDecks[you].name}
        </p>
        {pick('Against', opponent, setOpponent)}
        <fieldset>
          <legend>Difficulty</legend>
          <div className="levels">
            {LEVELS.map((l) => (
              <label key={l} className={level === l ? 'chosen' : ''}>
                <input type="radio" name="Difficulty" value={l} checked={level === l} onChange={() => setLevel(l)} />
                {LEVEL_NAMES[l]}
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className={saved ? '' : 'primary'}>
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
