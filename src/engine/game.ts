import { copyState } from './copy';
import { deckProblems } from './deck';
import { validate } from './legal';
import { attack, draw, endTurn, finish, playCard, swapCards, useDirective, type Play } from './play';
import { nextInt, seedRng, shuffle, type RngState } from './rng';
import type { Command, Content, GameEvent, GameState, PlayerState, RuleError, Seat } from './types';
import { otherSeat } from './units';
import { viewFor } from './view';

export interface PlayerSetup {
  leader: string;
  /** Card ids in any order; the game shuffles them. */
  deck: string[];
}

export interface Step {
  state: GameState;
  events: GameEvent[];
}

/**
 * Where a game's chance begins. A whole number is easy to write down, but someone could try them all until one gives the
 * hand they hold. A game between people who should not know each other's cards takes 128 random bits.
 */
export type Seed = number | RngState;

/** Shuffles both decks, tosses the coin and deals the opening hands. Throws if a deck is not legal. */
export function createGame(setup: { seed: Seed; players: [PlayerSetup, PlayerSetup] }, content: Content): Step {
  const { rules } = content;
  for (const { leader, deck } of setup.players) {
    const problems = deckProblems(deck, leader, content);
    if (problems.length > 0) throw new Error(`Illegal deck: ${problems.join(' ')}`);
  }
  const rng: RngState = typeof setup.seed === 'number' ? seedRng(setup.seed) : [...setup.seed];
  const first = nextInt(rng, 0, 1) as Seat;
  const player = ({ leader, deck }: PlayerSetup): PlayerState => {
    const shuffled = [...deck];
    shuffle(rng, shuffled);
    return {
      leader,
      life: rules.startingLife,
      supply: 0,
      maxSupply: 0,
      directiveUsed: false,
      discounts: [],
      attrition: 0,
      lostUnitOn: 0,
      swapped: false,
      deck: shuffled,
      hand: [],
      units: [],
      nextCard: 1,
    };
  };
  const state: GameState = {
    rules: rules.version,
    rng,
    phase: 'swap',
    turn: 0,
    first,
    active: first,
    players: [player(setup.players[0]), player(setup.players[1])],
    nextUnit: 1,
    result: null,
  };
  const play: Play = { state, events: [], content };
  for (const [order, seat] of [first, otherSeat(first)].entries()) {
    for (let i = 0; i < rules.openingHand[order]; i++) draw(play, seat);
  }
  return { state, events: play.events };
}

/** Carries out one command. The state passed in is left as it was. */
export function apply(state: GameState, seat: Seat, command: Command, content: Content): Step | { error: RuleError } {
  const error = validate(viewFor(state, seat), command, content);
  if (error) return { error };

  const play: Play = { state: copyState(state), events: [], content };
  switch (command.type) {
    case 'swap':
      swapCards(play, seat, command.cards);
      break;
    case 'play':
      playCard(play, seat, command.card, command.target, command.slot);
      break;
    case 'attack':
      attack(play, seat, command.unit, command.target);
      break;
    case 'directive':
      useDirective(play, seat, command.target);
      break;
    case 'endTurn':
      endTurn(play, seat);
      break;
    case 'concede':
      finish(play, otherSeat(seat), command.timeout ? 'timeout' : 'concede');
      break;
  }
  return { state: play.state, events: play.events };
}
