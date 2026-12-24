import { describe, expect, it } from 'vitest';
import { unitStats, viewFor, type GameEvent, type GameState, type Step } from '../src/engine';
import { describeStep } from '../src/game/log';
import { act, fixture, refusal, table } from './fixture';

const play = (target?: string, slot?: number) => ({ type: 'play', card: 'h1', target, slot }) as const;

describe('deploying a unit', () => {
  it('moves the card from hand to the right end of the row, under a new id', () => {
    const { state, events } = act(table({ hand: ['raider'], units: ['grunt'] }), 0, play());
    expect(state.players[0].hand).toEqual([]);
    expect(state.players[0].units.map((u) => u.id)).toEqual(['a1', 'u1']);
    expect(events.map((e) => e.type)).toEqual(['cardPlayed', 'unitDeployed']);
  });

  it('can choose its place in the row', () => {
    const state = table({ hand: ['raider'], units: ['grunt', 'grunt'] });
    expect(act(state, 0, play(undefined, 1)).state.players[0].units.map((u) => u.id)).toEqual(['a1', 'u1', 'a2']);
    for (const slot of [-1, 3, 0.5]) expect(refusal(state, 0, play(undefined, slot))).toBe('badSlot');
  });

  it('is refused when the board is full', () => {
    expect(refusal(table({ hand: ['raider'], units: ['grunt', 'grunt', 'grunt'] }), 0, play())).toBe('boardFull');
  });

  it('is refused for a card that is not in hand', () => {
    expect(refusal(table(), 0, play())).toBe('noSuchCard');
  });
});

describe('Deploy effects', () => {
  it('happen when the unit arrives', () => {
    const { state } = act(table({ hand: ['sapper'] }, { units: ['grunt'] }), 0, play('b1'));
    expect(state.players[1].units[0].damage).toBe(1);
    expect(state.players[0].units).toHaveLength(1);
  });

  it('can be skipped, and are when nothing can be chosen', () => {
    for (const enemy of [['grunt'], []]) {
      const { state } = act(table({ hand: ['sapper'] }, { units: enemy }), 0, play());
      expect(state.players[0].units).toHaveLength(1);
      expect(state.players[1].units.every((u) => u.damage === 0)).toBe(true);
    }
  });

  it('cannot reach what they do not name', () => {
    const state = table({ hand: ['sapper'] });
    expect(refusal(state, 0, play('leader1'))).toBe('badTarget');
    expect(refusal(state, 0, play('b7'))).toBe('badTarget');
    expect(refusal(table({ hand: ['scholar'] }, { units: ['grunt'] }), 0, play('b1'))).toBe('badTarget');
  });

  it('draw into the space the card left in a full hand', () => {
    const { state } = act(table({ hand: ['scholar', 'grunt', 'grunt', 'grunt', 'grunt'] }), 0, play());
    expect(state.players[0].hand).toHaveLength(5);
  });
});

describe('operations', () => {
  it('need their target', () => {
    expect(refusal(table({ hand: ['strike'] }, { units: ['grunt'] }), 0, play())).toBe('needsTarget');
    expect(refusal(table({ hand: ['strike'] }), 0, play())).toBe('needsTarget');
    expect(refusal(table({ hand: ['study'] }), 0, play('leader1'))).toBe('badTarget');
    expect(refusal(table({ hand: ['study'] }), 0, play(undefined, 0))).toBe('badSlot');
  });

  it('that reach everything hit only the group they name', () => {
    const state = table({ hand: ['sweep'], units: ['grunt'] }, { units: ['grunt', 'raider', 'giant'] });
    const { state: after } = act(state, 0, play());
    expect(after.players[0].units[0].damage).toBe(0);
    expect(after.players[1].units.map((u) => [u.id, u.damage])).toEqual([['b1', 2], ['b3', 2]]);
    expect(after.players[1].life).toBe(20);
  });

  it('destroy units together, the active player\'s first', () => {
    const { state, events } = act(table({ hand: ['blast'], units: ['grunt'] }, { units: ['raider', 'grunt'] }), 0, play());
    expect(state.players.map((p) => p.units)).toEqual([[], []]);
    const types = events.map((e) => e.type);
    expect(types.lastIndexOf('damaged')).toBeLessThan(types.indexOf('unitDestroyed'));
    expect(events.flatMap((e) => (e.type === 'unitDestroyed' ? [e.unit] : []))).toEqual(['a1', 'b1', 'b2']);
  });

  it('carry on when the first effect has already destroyed the target', () => {
    const { state, events } = act(table({ hand: ['shoot-twice'] }, { units: ['grunt', 'grunt'] }), 0, play('b1'));
    expect(state.players[1].units.map((u) => [u.id, u.damage])).toEqual([['b2', 0]]);
    expect(events.filter((e) => e.type === 'damaged')).toHaveLength(1);
  });
});

describe('restoring', () => {
  it('never goes above the maximum', () => {
    const state = table({ hand: ['mend'], life: 18, units: [{ card: 'giant', damage: 5 }, { card: 'grunt', damage: 1 }] });
    expect(act(state, 0, play('leader0')).state.players[0].life).toBe(20);
    expect(act(state, 0, play('a1')).state.players[0].units[0].damage).toBe(2);
    expect(act(state, 0, play('a2')).state.players[0].units[1].damage).toBe(0);
  });
});

describe('buffs', () => {
  it('for this turn end with the turn', () => {
    const { state } = act(table({ hand: ['brace'], units: ['grunt'] }), 0, play('a1'));
    expect(unitStats(state.players[0].units[0], state.players[0].units, fixture)).toMatchObject({ strength: 3, toughness: 5, maxToughness: 5 });
    const later = act(state, 0, { type: 'endTurn' }).state;
    expect(unitStats(later.players[0].units[0], later.players[0].units, fixture)).toMatchObject({ strength: 2, toughness: 3, maxToughness: 3 });
  });

  it('can leave a damaged unit destroyed when they end', () => {
    const state = table({ hand: ['brace'], units: ['grunt'] }, { units: ['raider'] });
    const { state: fought } = act(state, 0, play('a1'), { type: 'attack', unit: 'a1', target: 'b1' });
    expect(fought.players[0].units[0].damage).toBe(3);
    expect(act(fought, 0, { type: 'endTurn' }).state.players[0].units).toEqual([]);
  });

  it('never count Strength as less than 0', () => {
    const weak = { card: 'grunt', buffs: [{ strength: -5, toughness: 0, keywords: [], lasts: 'forGood' as const }] };
    const state = table({ units: ['grunt'] }, { units: [weak] });
    expect(act(state, 0, { type: 'attack', unit: 'a1', target: 'b1' }).state.players[0].units[0].damage).toBe(0);
  });
});

describe('Directives', () => {
  it('cost Supply and work once a turn', () => {
    const { state } = act(table({ supply: 5 }), 0, { type: 'directive' });
    expect(state.players[0]).toMatchObject({ supply: 3, directiveUsed: true });
    expect(state.players[0].hand).toHaveLength(1);
    expect(refusal(state, 0, { type: 'directive' })).toBe('directiveUsed');
    const later = act(act(state, 0, { type: 'endTurn' }).state, 1, { type: 'endTurn' }).state;
    expect(later.players[0].directiveUsed).toBe(false);
  });

  it('are refused without the Supply or a target', () => {
    expect(refusal(table({ supply: 1 }), 0, { type: 'directive' })).toBe('notEnoughSupply');
    const theirs = { ...table(), active: 1 as const };
    expect(refusal(theirs, 1, { type: 'directive' })).toBe('needsTarget');
    expect(refusal({ ...table({ units: ['grunt'] }, { units: ['grunt'] }), active: 1 }, 1, { type: 'directive', target: 'a1' })).toBe('badTarget');
  });
});

describe('what a unit does by itself', () => {
  const types = (events: GameEvent[]) => events.map((e) => e.type);
  const lines = (before: GameState, { state, events }: Step) => describeStep(events, viewFor(before, 0), viewFor(state, 0), fixture);

  it('says whose Deploy it is, just before what comes of it', () => {
    const before = table({ hand: ['sapper'] }, { units: ['grunt'] });
    const step = act(before, 0, play('b1'));
    expect(types(step.events)).toEqual(['cardPlayed', 'unitDeployed', 'abilityUsed', 'damaged']);
    expect(step.events[2]).toEqual({ type: 'abilityUsed', seat: 0, unit: 'u1', card: 'sapper', when: 'deploy' });
    // The line above already says who was played.
    expect(lines(before, step)).toHaveLength(2);
  });

  it('says nothing when nothing comes of it', () => {
    expect(types(act(table({ hand: ['sapper'] }), 0, play()).events)).toEqual(['cardPlayed', 'unitDeployed']);
    // Already at full Toughness.
    expect(types(act(table({ units: ['phoenix'] }), 0, { type: 'endTurn' }).events)).not.toContain('abilityUsed');
  });

  it('says so at the end of a turn and for a Last Stand, in the log too', () => {
    const ending = table({ units: ['sniper'] }, { units: ['giant'] });
    const ended = act(ending, 0, { type: 'endTurn' });
    expect(ended.events.slice(0, 2)).toMatchObject([{ type: 'abilityUsed', unit: 'a1', when: 'endOfTurn' }, { type: 'damaged', target: 'b1' }]);
    expect(lines(ending, ended).join(' ')).toContain('sniper acts at the end of the turn');

    const falling = table({ units: ['giant'] }, { units: ['mine'] });
    const fallen = act(falling, 0, { type: 'attack', unit: 'a1', target: 'b1' });
    const [died, last] = [types(fallen.events).indexOf('unitDestroyed'), types(fallen.events).indexOf('abilityUsed')];
    expect(last).toBe(died + 1);
    expect(fallen.events[last]).toEqual({ type: 'abilityUsed', seat: 1, unit: 'b1', card: 'mine', when: 'lastStand' });
    expect(lines(falling, fallen).join(' ')).toContain('mine makes a Last Stand');
  });
});
