import { describe, expect, it } from 'vitest';
import { act, refusal, table } from './fixture';

describe('Supply', () => {
  it('grows by 1 each turn and refills, losing what was left over', () => {
    const state = table({}, { supply: 1, maxSupply: 2 });
    const next = act(state, 0, { type: 'endTurn' }).state;
    expect(next.players[1]).toMatchObject({ supply: 3, maxSupply: 3 });
  });

  it('stops growing at the cap', () => {
    const next = act(table({}, { supply: 0, maxSupply: 5 }), 0, { type: 'endTurn' }).state;
    expect(next.players[1]).toMatchObject({ supply: 5, maxSupply: 5 });
  });

  it('pays for cards, and refuses what cannot be paid for', () => {
    const state = table({ hand: ['grunt', 'giant'], supply: 5 });
    const { state: after } = act(state, 0, { type: 'play', card: 'h1' });
    expect(after.players[0].supply).toBe(4);
    expect(refusal(after, 0, { type: 'play', card: 'h2' })).toBe('notEnoughSupply');
  });

  it('gained for one turn is gone the next', () => {
    const state = table({ hand: ['crate'], supply: 2, maxSupply: 2 });
    const gained = act(state, 0, { type: 'play', card: 'h1' }).state;
    expect(gained.players[0]).toMatchObject({ supply: 3, maxSupply: 2 });
    const later = act(act(gained, 0, { type: 'endTurn' }).state, 1, { type: 'endTurn' }).state;
    expect(later.players[0]).toMatchObject({ supply: 3, maxSupply: 3 });
  });
});

describe('turns', () => {
  it('pass to the other player, who draws a card', () => {
    const { state, events } = act(table({}, { deck: ['wall', 'raider'] }), 0, { type: 'endTurn' });
    expect(state).toMatchObject({ active: 1, turn: 10 });
    expect(state.players[1].hand.map((c) => c.card)).toEqual(['raider']);
    expect(events.map((e) => e.type)).toEqual(['turnEnded', 'turnStarted', 'cardDrawn']);
  });

  it('belong to one player at a time', () => {
    expect(refusal(table(), 1, { type: 'endTurn' })).toBe('notYourTurn');
    expect(refusal(table({}, { hand: ['grunt'] }), 1, { type: 'play', card: 'h1' })).toBe('notYourTurn');
  });
});

describe('drawing', () => {
  it('with a full hand shows the card and discards it', () => {
    const state = table({}, { hand: ['grunt', 'grunt', 'grunt', 'grunt', 'grunt'], deck: ['giant'] });
    const { state: after, events } = act(state, 0, { type: 'endTurn' });
    expect(after.players[1].hand).toHaveLength(5);
    expect(after.players[1].deck).toHaveLength(0);
    expect(events).toContainEqual({ type: 'cardDiscarded', seat: 1, card: 'giant' });
  });

  it('from an empty deck costs 1 life, then 2, then 3', () => {
    let state = table({ hand: ['study', 'scholar'], deck: [] });
    state = act(state, 0, { type: 'play', card: 'h1' }).state;
    expect(state.players[0]).toMatchObject({ life: 17, attrition: 2 });
    state = act(state, 0, { type: 'play', card: 'h2' }).state;
    expect(state.players[0]).toMatchObject({ life: 14, attrition: 3 });
  });

  it('from an empty deck can lose the game, and stops there', () => {
    const { state } = act(table({ hand: ['study'], deck: [], life: 1 }), 0, { type: 'play', card: 'h1' });
    expect(state.players[0].life).toBe(0);
    expect(state.result).toEqual({ winner: 1, reason: 'life' });
  });
});

describe('conceding', () => {
  it('is possible on either turn and ends the game', () => {
    for (const seat of [0, 1] as const) {
      const { state } = act(table(), seat, { type: 'concede' });
      expect(state).toMatchObject({ phase: 'over', result: { winner: seat === 0 ? 1 : 0, reason: 'concede' } });
      expect(refusal(state, seat, { type: 'endTurn' })).toBe('gameOver');
      expect(refusal(state, seat, { type: 'concede' })).toBe('gameOver');
    }
  });
});
