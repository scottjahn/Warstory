import type { ReactNode } from 'react';
import { LEVELS, type Level } from '../ai/planner';
import { content } from '../content';
import { deckProblems } from '../engine';
import type { SavedDeck } from '../game/decks';
import { NATION_MARKS } from './icons';

export const LEVEL_NAMES: Record<Level, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

const leaders = Object.values(content.leaders);
export const lastName = (id: string): string => content.leaders[id].name.split(' ').at(-1)!;

export function LeaderPick({ label, value, onPick }: { label: string; value: string; onPick: (id: string) => void }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="leaders">
        {leaders.map((l) => (
          <label key={l.id} className={value === l.id ? 'chosen' : ''}>
            <input type="radio" name={label} value={l.id} checked={value === l.id} onChange={() => onPick(l.id)} />
            <span className="mark">{NATION_MARKS[l.id]}</span>
            <span className="who">{lastName(l.id)}</span>
            <span className="nation">{l.nation}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function LevelPick({ value, onPick }: { value: Level; onPick: (level: Level) => void }) {
  return (
    <fieldset>
      <legend>Difficulty</legend>
      <div className="levels">
        {LEVELS.map((l) => (
          <label key={l} className={value === l ? 'chosen' : ''}>
            <input type="radio" name="Difficulty" value={l} checked={value === l} onChange={() => onPick(l)} />
            {LEVEL_NAMES[l]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface DeckPickProps {
  leader: string;
  /** The deck picked now, or an empty id for the starter deck. */
  value: string;
  decks: SavedDeck[];
  problems: string[];
  onPick: (id: string) => void;
  /** Goes beside the list. */
  children?: ReactNode;
}

/** The leader's decks, and under them what is wrong with the one that is picked. */
export function DeckPick({ leader, value, decks, problems, onPick, children }: DeckPickProps) {
  return (
    <>
      <div className="deck-choice">
        <label>
          Deck
          <select value={value} onChange={(e) => onPick(e.target.value)}>
            <option value="">Starter deck</option>
            {decks.filter((deck) => deck.leader === leader).map(({ id, name, cards }) => (
              <option key={id} value={id}>{`${name || 'No name'}${deckProblems(cards, leader, content).length > 0 ? ' (not finished)' : ''}`}</option>
            ))}
          </select>
        </label>
        {children}
      </div>
      {problems.length > 0 && (
        <div id="deck-problems">
          {problems.map((problem) => <p key={problem} className="problem">{problem}</p>)}
        </div>
      )}
    </>
  );
}
