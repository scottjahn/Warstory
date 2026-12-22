import type { Card, Content, Leader, RuleNumbers } from '../engine';
import cards from './cards.json';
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

/** Two of each common card: the deck used until real decks arrive in milestone 3. */
export const testDeck: string[] = Object.values(content.cards)
  .filter((card) => card.pool === 'common')
  .flatMap((card) => [card.id, card.id]);
