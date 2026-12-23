/** Decks for test games. */
import { content, starterDecks } from '../content';
import { campaigns, enemySetup } from '../content/campaigns';
import { canUse, copiesAllowed, nextInt, seedRng, shuffle, type BattleRules, type PlayerSetup } from '../engine';

export const starter = (leader: string): PlayerSetup => ({ leader, deck: starterDecks[leader].cards });

/** Any legal deck, so that cards left out of the starter decks are played too. */
export function randomDeck(leader: string, seed: number): PlayerSetup {
  const rng = seedRng(seed);
  const { deckSize } = content.rules;
  const deck = Object.values(content.cards)
    .filter((card) => canUse(leader, card))
    .flatMap((card) => Array<string>(nextInt(rng, 0, 1) === 0 ? 0 : copiesAllowed(card, content)).fill(card.id));
  shuffle(rng, deck);
  // Too few cards: try again with other dice.
  return deck.length < deckSize ? randomDeck(leader, seed + 1_000_003) : { leader, deck: deck.slice(0, deckSize) };
}

const battles = campaigns.flatMap(({ leader, battles }) => battles.map((battle) => ({ leader, battle })));

/** A game for a seed. Every fourth is a campaign battle, each in turn, half of them with any legal deck. */
export function gameFor(seed: number): { players: [PlayerSetup, PlayerSetup]; special?: BattleRules } {
  if (seed % 4 !== 0) return { players: playersFor(seed) };
  const turn = seed / 4;
  const { leader, battle } = battles[turn % battles.length];
  const you = Math.floor(turn / battles.length) % 2 === 0 ? starter(leader) : randomDeck(leader, seed);
  return { players: [you, enemySetup(battle)], special: battle.rules };
}

/** Two players for a seed: every pairing in turn, mirror matches included, with starter decks for half of the games. */
export function playersFor(seed: number): [PlayerSetup, PlayerSetup] {
  const leaders = Object.keys(content.leaders);
  const pick = [leaders[seed % leaders.length], leaders[Math.floor(seed / leaders.length) % leaders.length]];
  const starters = Math.floor(seed / leaders.length ** 2) % 2 === 0;
  return [starters ? starter(pick[0]) : randomDeck(pick[0], seed), starters ? starter(pick[1]) : randomDeck(pick[1], seed + 500_000)];
}
