import { describe, expect, it } from 'vitest';
import { content } from '../src/content';
import { unitStats } from '../src/engine';
import { settle } from '../src/engine/play';
import { act, actWith, fixture, refusal, table } from './fixture';

const attack = (unit: string, target: string) => ({ type: 'attack', unit, target }) as const;

describe('attacking a unit', () => {
  it('deals damage both ways at the same time', () => {
    const { state } = act(table({ units: ['grunt'] }, { units: ['giant'] }), 0, attack('a1', 'b1'));
    // The grunt is destroyed by the giant's 6, and its own 2 still lands.
    expect(state.players[0].units).toEqual([]);
    expect(state.players[1].units[0].damage).toBe(2);
  });

  it('destroys both when both take enough: the example in DESIGN.md', () => {
    const state = table({ units: ['light-tank'] }, { units: ['veteran-infantry'] }, content);
    const { state: after, events } = actWith(content, state, 0, attack('a1', 'b1'));
    expect(after.players.map((p) => p.units)).toEqual([[], []]);
    expect(events.filter((e) => e.type === 'unitDestroyed')).toHaveLength(2);
  });

  it('leaves damage in place on later turns', () => {
    let { state } = act(table({ units: ['grunt'] }, { units: ['wall'] }), 0, attack('a1', 'b1'), { type: 'endTurn' });
    state = act(state, 1, { type: 'endTurn' }).state;
    expect(unitStats(state.players[1].units[0], state.players[1].units, fixture)).toMatchObject({ toughness: 2, maxToughness: 4 });
    expect(act(state, 0, attack('a1', 'b1')).state.players[1].units).toEqual([]);
  });
});

describe('attacking the leader', () => {
  it('costs life and nothing hits back', () => {
    const { state } = act(table({ units: ['grunt'] }, { units: ['grunt'] }), 0, attack('a1', 'leader1'));
    expect(state.players[1].life).toBe(18);
    expect(state.players[0].units[0].damage).toBe(0);
  });

  it('wins the game at 0 life or below', () => {
    const { state, events } = act(table({ units: ['giant'] }, { life: 5 }), 0, attack('a1', 'leader1'));
    expect(state).toMatchObject({ phase: 'over', result: { winner: 0, reason: 'life' } });
    expect(state.players[1].life).toBe(-1);
    expect(events.at(-1)).toEqual({ type: 'gameOver', result: { winner: 0, reason: 'life' } });
  });

  it('is a draw if both leaders have fallen', () => {
    const state = table({ life: 0 }, { life: -2 });
    settle({ state, events: [], content: fixture });
    expect(state.result).toEqual({ winner: 'draw', reason: 'life' });
  });
});

describe('when a unit may attack', () => {
  it('is not on the turn it arrives', () => {
    const { state } = act(table({ hand: ['grunt'] }), 0, { type: 'play', card: 'h1' });
    expect(refusal(state, 0, attack('u1', 'leader1'))).toBe('justDeployed');
    const later = act(act(state, 0, { type: 'endTurn' }).state, 1, { type: 'endTurn' }).state;
    expect(act(later, 0, attack('u1', 'leader1')).state.players[1].life).toBe(18);
  });

  it('is at once with Blitz', () => {
    const { state } = act(table({ hand: ['raider'] }), 0, { type: 'play', card: 'h1' }, attack('u1', 'leader1'));
    expect(state.players[1].life).toBe(17);
  });

  it('is once per turn, even after gaining Blitz', () => {
    const state = table({}, { units: ['grunt'] });
    const theirs = act({ ...state, active: 1 }, 1, attack('b1', 'leader0')).state;
    expect(refusal(theirs, 1, attack('b1', 'leader0'))).toBe('alreadyAttacked');
    const pushed = act(theirs, 1, { type: 'directive', target: 'b1' }).state;
    expect(refusal(pushed, 1, attack('b1', 'leader0'))).toBe('alreadyAttacked');
  });

  it('is never with no Strength', () => {
    expect(refusal(table({ units: ['unarmed'] }), 0, attack('a1', 'leader1'))).toBe('noStrength');
  });

  it('must be aimed at an enemy, with a unit of your own', () => {
    const state = table({ units: ['grunt', 'grunt'] }, { units: ['grunt'] });
    expect(refusal(state, 0, attack('a1', 'a2'))).toBe('badTarget');
    expect(refusal(state, 0, attack('a1', 'leader0'))).toBe('badTarget');
    expect(refusal(state, 0, attack('a1', 'b9'))).toBe('badTarget');
    expect(refusal(state, 0, attack('b1', 'leader0'))).toBe('noSuchUnit');
  });
});

describe('Guard', () => {
  it('must be attacked before anything else', () => {
    const state = table({ units: ['giant', 'grunt'] }, { units: ['grunt', 'wall'] });
    expect(refusal(state, 0, attack('a1', 'leader1'))).toBe('guarded');
    expect(refusal(state, 0, attack('a1', 'b1'))).toBe('guarded');
    // Once the guard has fallen, the rest are open to attack.
    const { state: after } = act(state, 0, attack('a1', 'b2'), attack('a2', 'leader1'));
    expect(after.players[1].life).toBe(18);
  });

  it('leaves a choice between two guards', () => {
    const state = table({ units: ['grunt'] }, { units: ['wall', 'grunt', 'wall'] });
    expect(act(state, 0, attack('a1', 'b1')).state.players[1].units[0].damage).toBe(2);
    expect(act(state, 0, attack('a1', 'b3')).state.players[1].units[2].damage).toBe(2);
  });

  it('is ignored by operations', () => {
    const state = table({ hand: ['strike'] }, { units: ['wall', 'grunt'] });
    expect(act(state, 0, { type: 'play', card: 'h1', target: 'b2' }).state.players[1].units.map((u) => u.id)).toEqual(['b1']);
  });
});
