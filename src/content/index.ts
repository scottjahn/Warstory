import type { Card, Content, Leader, RuleNumbers } from '../engine';
import lives from './biographies.json';
import cards from './cards.json';
import numbers from './codeNumbers.json';
import decks from './decks.json';
import leaders from './leaders.json';
import cardNotes from './notes.json';
import rules from './rules.json';

const byId = <T extends { id: string }>(items: T[]): Record<string, T> => {
  // Without a prototype, so that a made-up id such as "constructor" from a deck or an address finds nothing.
  const record: Record<string, T> = Object.assign(Object.create(null), Object.fromEntries(items.map((item) => [item.id, item])));
  if (Object.keys(record).length !== items.length) throw new Error('Two cards or leaders share an id');
  return record;
};

/** The real game's leaders, cards and rule numbers. Tests of the rules use `tests/fixture.ts` instead. */
export const content: Content = {
  rules: rules as RuleNumbers,
  cards: byId(cards as unknown as Card[]),
  leaders: byId(leaders as unknown as Leader[]),
};

/** Where a fact was checked. */
export interface Source {
  name: string;
  url: string;
}

/** Who a leader was, for their page in the game. Every fact is in its sources. */
export interface Biography {
  years: string;
  role: string;
  /** How they play, in a sentence. */
  style: string;
  text: string[];
  sources: Source[];
}
export const biographies: Record<string, Biography> = lives;

/** The history behind each card, in a sentence or two. Every fact is in its sources. */
export const notes: Record<string, { text: string; sources: Source[] }> = cardNotes;

/**
 * The number of a leader, card or campaign battle in a code is its place in these lists. New ones go at the end, and
 * nothing is ever moved or taken out, or the codes people have sent each other would turn into something else.
 */
export const codeNumbers: { leaders: string[]; cards: string[]; battles: string[] } = numbers;

export interface Deck {
  name: string;
  /** Card ids, one for each copy. */
  cards: string[];
}

/** A ready deck for each leader, so nobody has to build one before playing. */
export const starterDecks: Record<string, Deck> = Object.fromEntries(
  Object.entries(decks as Record<string, { name: string; cards: Record<string, number> }>).map(([leader, { name, cards: counts }]) => [
    leader,
    { name, cards: Object.entries(counts).flatMap(([id, count]) => Array<string>(count).fill(id)) },
  ]),
);
