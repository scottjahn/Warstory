import type { Content } from './types';

/** Everything wrong with a deck, in words fit to show the player. Empty when the deck is legal. */
export function deckProblems(deck: string[], leader: string, content: Content): string[] {
  const { deckSize, copies, eliteCopies } = content.rules;
  const problems: string[] = [];
  if (!content.leaders[leader]) return [`There is no leader called "${leader}".`];
  if (deck.length !== deckSize) problems.push(`A deck has ${deckSize} cards; this one has ${deck.length}.`);

  const counts = new Map<string, number>();
  for (const id of deck) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const [id, count] of counts) {
    const card = content.cards[id];
    if (!card) {
      problems.push(`There is no card called "${id}".`);
      continue;
    }
    if (card.pool !== 'common' && card.pool !== leader) problems.push(`${content.leaders[leader].name} cannot use ${card.name}.`);
    const limit = card.elite ? eliteCopies : copies;
    if (count > limit) problems.push(`At most ${limit} of ${card.name}; this deck has ${count}.`);
  }
  return problems;
}
