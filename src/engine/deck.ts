import type { Card, Content } from './types';

/** Whether a leader may have this card in a deck at all. */
export const canUse = (leader: string, card: Card): boolean => card.pool === 'common' || card.pool === leader;

export const copiesAllowed = (card: Card, { rules }: Content): number => (card.elite ? rules.eliteCopies : rules.copies);

/** Whether one more copy of a card fits in a deck that is being built. */
export const canAdd = (deck: string[], leader: string, card: Card, content: Content): boolean =>
  deck.length < content.rules.deckSize && canUse(leader, card) && deck.filter((id) => id === card.id).length < copiesAllowed(card, content);

/**
 * Everything wrong with a deck, in words fit to show the player. Empty when the deck is legal. With `anyDeck` it may be
 * of any size and hold any number of copies.
 */
export function deckProblems(deck: string[], leader: string, content: Content, anyDeck = false): string[] {
  const { deckSize } = content.rules;
  const problems: string[] = [];
  if (!content.leaders[leader]) return [`There is no leader called "${leader}".`];
  if (!anyDeck && deck.length !== deckSize) problems.push(`A deck has ${deckSize} cards; this one has ${deck.length}.`);

  const counts = new Map<string, number>();
  for (const id of deck) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const [id, count] of counts) {
    const card = content.cards[id];
    if (!card) {
      problems.push(`There is no card called "${id}".`);
      continue;
    }
    if (!canUse(leader, card)) problems.push(`${content.leaders[leader].name} cannot use ${card.name}.`);
    const limit = copiesAllowed(card, content);
    if (!anyDeck && count > limit) problems.push(`At most ${limit} of ${card.name}; this deck has ${count}.`);
  }
  return problems;
}
