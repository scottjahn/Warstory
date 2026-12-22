import { describe, expect, it } from 'vitest';
import { deckProblems, otherSeat, type GameState, type Seat } from '../src/engine';
import { act, fixture, gruntDeck, newGame, refusal } from './fixture';

const mixed = ['grunt', 'giant', 'wall', 'raider', 'sapper', 'scholar', 'strike', 'sweep', 'blast', 'mend', 'study', 'brace'];
const opening = (state: GameState, seat: Seat) => state.players[seat].hand.map((c) => c.id);

describe('setting up a game', () => {
  it('deals 2 cards to the first player and 3 to the second', () => {
    const { state } = newGame();
    expect(state.phase).toBe('swap');
    expect(state.players[state.first].hand).toHaveLength(2);
    expect(state.players[otherSeat(state.first)].hand).toHaveLength(3);
    expect(state.players.map((p) => p.life)).toEqual([20, 20]);
  });

  it('lets either player go first, by the coin toss', () => {
    const firsts = new Set(Array.from({ length: 30 }, (_, seed) => newGame(seed).state.first));
    expect(firsts).toEqual(new Set([0, 1]));
  });

  it('shuffles the decks', () => {
    const orders = Array.from({ length: 5 }, (_, seed) => newGame(seed, [mixed, mixed]).state.players[0].deck.join());
    expect(new Set(orders).size).toBe(5);
  });

  it('waits for both players, then starts the first turn with 1 Supply and a card', () => {
    const { state } = newGame();
    const [first, second] = [state.first, otherSeat(state.first)];
    const waiting = act(state, second, { type: 'swap', cards: [] }).state;
    expect(waiting.phase).toBe('swap');
    expect(refusal(waiting, first, { type: 'endTurn' })).toBe('notNow');
    const { state: started } = act(waiting, first, { type: 'swap', cards: [] });
    expect(started).toMatchObject({ phase: 'main', turn: 1, active: first });
    expect(started.players[first]).toMatchObject({ supply: 1, maxSupply: 1 });
    expect(started.players[first].hand).toHaveLength(3);
  });

  it('gives the second player the extra card, after swapping', () => {
    const { state } = newGame();
    const second = otherSeat(state.first);
    const started = act(act(state, second, { type: 'swap', cards: [] }).state, state.first, { type: 'swap', cards: [] }).state;
    expect(started.players[second].hand.map((c) => c.card)).toEqual(['grunt', 'grunt', 'grunt', 'crate']);
    expect(started.players[state.first].hand.map((c) => c.card)).not.toContain('crate');
  });

  it('swaps chosen cards for others and shuffles them back in', () => {
    const { state } = newGame(3, [mixed, mixed]);
    const before = state.players[0].hand;
    const { state: after, events } = act(state, 0, { type: 'swap', cards: [before[0].id] });
    const { hand, deck } = after.players[0];
    expect(hand).toHaveLength(before.length);
    expect(hand.map((c) => c.id)).not.toContain(before[0].id);
    // One copy of each card, so a card straight back in hand would show here.
    expect(hand.map((c) => c.card)).not.toContain(before[0].card);
    expect(deck).toContain(before[0].card);
    expect([...deck, ...hand.map((c) => c.card)].sort()).toEqual([...mixed].sort());
    expect(events[0]).toEqual({ type: 'cardsSwapped', seat: 0, count: 1 });
  });

  it('puts swapped cards anywhere in the deck, not on top', () => {
    const places = Array.from({ length: 20 }, (_, seed) => {
      const { state } = newGame(seed, [mixed, mixed]);
      const [{ id, card }] = state.players[0].hand;
      return act(state, 0, { type: 'swap', cards: [id] }).state.players[0].deck.indexOf(card);
    });
    expect(new Set(places).size).toBeGreaterThan(3);
  });

  it('allows one swap each, of cards actually held', () => {
    const { state } = newGame();
    const [card] = opening(state, 0);
    expect(refusal(state, 0, { type: 'swap', cards: ['c99'] })).toBe('badSwap');
    expect(refusal(state, 0, { type: 'swap', cards: [card, card] })).toBe('badSwap');
    const once = act(state, 0, { type: 'swap', cards: [card] }).state;
    expect(refusal(once, 0, { type: 'swap', cards: [] })).toBe('notNow');
  });
});

describe('decks', () => {
  it('accepts a legal deck', () => {
    expect(deckProblems(gruntDeck, 'grey', fixture)).toEqual([]);
    expect(deckProblems(['champion', 'secret', ...gruntDeck.slice(2)], 'grey', fixture)).toEqual([]);
  });

  it('names each problem', () => {
    const rules = { ...fixture.rules, copies: 2 };
    const strict = { ...fixture, rules };
    expect(deckProblems(gruntDeck.slice(1), 'grey', fixture)).toEqual(['A deck has 12 cards; this one has 11.']);
    expect(deckProblems(['secret', ...gruntDeck.slice(1)], 'brown', fixture)).toEqual(['Marshal Brown cannot use secret.']);
    expect(deckProblems(['crate', ...gruntDeck.slice(1)], 'grey', fixture)).toEqual(['General Grey cannot use crate.']);
    expect(deckProblems(['nonsense', ...gruntDeck.slice(1)], 'grey', fixture)).toEqual(['There is no card called "nonsense".']);
    expect(deckProblems(['champion', 'champion', ...gruntDeck.slice(2)], 'grey', fixture)).toEqual(['At most 1 of champion; this deck has 2.']);
    expect(deckProblems(gruntDeck, 'grey', strict)).toEqual(['At most 2 of grunt; this deck has 12.']);
    expect(deckProblems(gruntDeck, 'nobody', fixture)).toEqual(['There is no leader called "nobody".']);
  });

  it('cannot start a game with an illegal deck', () => {
    expect(() => newGame(1, [gruntDeck, ['grunt']])).toThrow('Illegal deck');
  });
});
