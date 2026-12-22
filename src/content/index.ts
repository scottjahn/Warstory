import type { Card, Content, Leader, RuleNumbers } from '../engine';
import cards from './cards.json';
import decks from './decks.json';
import leaders from './leaders.json';
import rules from './rules.json';

const byId = <T extends { id: string }>(items: T[]): Record<string, T> => {
  const record = Object.fromEntries(items.map((item) => [item.id, item]));
  if (Object.keys(record).length !== items.length) throw new Error('Two cards or leaders share an id');
  return record;
};

/** The real game's leaders, cards and rule numbers. Tests of the rules use `tests/fixture.ts` instead. */
export const content: Content = {
  rules: rules as RuleNumbers,
  cards: byId(cards as unknown as Card[]),
  leaders: byId(leaders as unknown as Leader[]),
};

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
