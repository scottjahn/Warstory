import { useState } from 'react';
import { content } from '../content';
import type { SavedBattle } from '../game/saves';
import { NATION_MARKS } from './icons';

const leaders = Object.values(content.leaders);
const lastName = (id: string) => content.leaders[id].name.split(' ').at(-1)!;

interface Props {
  saved: SavedBattle | null;
  onContinue: () => void;
  onStart: (you: string, opponent: string) => void;
}

export function Menu({ saved, onContinue, onStart }: Props) {
  const [you, setYou] = useState('churchill');
  const [opponent, setOpponent] = useState('rommel');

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
      {saved && (
        <button type="button" className="primary" onClick={onContinue}>
          Carry on your battle
          <small>{`${lastName(saved.state.players[saved.human].leader)} against ${lastName(saved.state.players[saved.human === 0 ? 1 : 0].leader)}, turn ${Math.max(1, saved.state.turn)}`}</small>
        </button>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onStart(you, opponent);
        }}
      >
        {pick('You lead', you, chooseYou)}
        <p className="directive-text">
          <b>{directive.name}</b> {directive.text}
        </p>
        {pick('Against', opponent, setOpponent)}
        <button type="submit" className={saved ? '' : 'primary'}>
          Start battle
          {saved && <small>Gives up the battle in progress</small>}
        </button>
      </form>
    </main>
  );
}
