/** Every case on the test bench comes out the way its note says. */
import { describe, expect, it } from 'vitest';
import { content } from '../src/content';
import { apply, attackTargets, costOf, unitStats, viewFor, type Command, type GameState, type RuleError } from '../src/engine';
import { BENCH_CASES, benchGame, setupFor } from '../src/game/bench';

type Try = (command: Command) => RuleError | null;
interface Table {
  state: () => GameState;
  attempt: Try;
}

function open(name: string): Table {
  let state = benchGame(setupFor(BENCH_CASES.find((c) => c.name === name)!), content);
  return {
    state: () => state,
    attempt(command) {
      const step = apply(state, 0, command, content);
      if ('error' in step) return step.error;
      state = step.state;
      return null;
    },
  };
}
const attack = (unit: string, target: string): Command => ({ type: 'attack', unit, target });
const play = (card: string, target?: string): Command => ({ type: 'play', card, target });

/** Your units are u1, u2... and the enemy's carry on counting. Cards in hand are c100, c101... */
const plays: Record<string, (table: Table) => void> = {
  Ambush: ({ state, attempt }) => {
    attempt(attack('u1', 'u2'));
    expect(state().players.map((p) => p.units.map((u) => u.damage))).toEqual([[], [0]]);
  },
  'Bombard against Ambush': ({ state, attempt }) => {
    attempt(attack('u1', 'u2'));
    expect(state().players.map((p) => p.units.map((u) => u.damage))).toEqual([[0], []]);
  },
  'Dug In': ({ state, attempt }) => {
    attempt(play('c100', 'u1'));
    expect(state().players[1].units[0]).toMatchObject({ damage: 0, lost: ['dugIn'] });
    attempt(play('c101', 'u1'));
    expect(state().players[1].units).toEqual([]);
  },
  'Armor and the last point': ({ state, attempt }) => {
    attempt(attack('u1', 'u2'));
    expect(state().players[1].units[0].damage).toBe(1);
  },
  Overrun: ({ state, attempt }) => {
    attempt(attack('u1', 'u2'));
    expect(state().players[1]).toMatchObject({ life: content.rules.startingLife - 2, units: [] });
  },
  'Guard while Concealed': ({ state }) => {
    expect(attackTargets(viewFor(state(), 0), content)).toEqual(['leader1']);
    expect(unitStats(state().players[1].units[0], state().players[1].units, content).keywords).toEqual(['concealed', 'guard']);
  },
  'Reaching a Concealed unit': ({ state, attempt }) => {
    expect(attempt(play('c100', 'u1'))?.code).toBe('concealed');
    attempt(play('c101'));
    expect(state().players[1].units.map((u) => u.damage)).toEqual([2, 2]);
  },
  Suppressed: ({ state, attempt }) => {
    attempt(play('c100'));
    attempt({ type: 'endTurn' });
    const barred = state().players[1].units.map((u) => {
      const step = apply(state(), 1, attack(u.id, 'leader0'), content);
      return 'error' in step ? step.error.code : 'attacks';
    });
    expect(barred.sort()).toEqual(['attacks', 'suppressed', 'suppressed']);
  },
  'Returning a unit': ({ state, attempt }) => {
    attempt(play('c100', 'u1'));
    expect(costOf(state().players[0].hand[0], [], content)).toBe(2);
    attempt(play('c200'));
    expect(state().players[0].units[0].damage).toBe(0);
  },
  'Attacking again': ({ state, attempt }) => {
    expect(attempt(play('c100', 'u1'))?.code).toBe('needsTarget');
    for (const command of [attack('u1', 'leader1'), play('c100', 'u1'), attack('u1', 'leader1')]) expect(attempt(command)).toBeNull();
    expect(state().players[1].life).toBe(content.rules.startingLife - 6);
  },
  'Always-on effects': ({ state, attempt }) => {
    attempt(play('c100'));
    expect(state().players[0].units.map((u) => unitStats(u, state().players[0].units, content).strength)).toEqual([4, 2, 3]);
    expect(attempt(attack('u3', 'leader1'))).toBeNull();
  },
  'Air, Land and Naval': ({ state }) => {
    const reached = (card: string) => state().players[1].units.map((u) => u.id).filter((target) => !('error' in apply(state(), 0, play(card, target), content)));
    const [stuka, cruiser, ...land] = state().players[1].units.map((u) => u.id);
    expect([reached('c100'), reached('c101'), reached('c102')]).toEqual([[stuka], [cruiser], land]);
  },
  'A waiting discount': ({ state, attempt }) => {
    const cost = (at: number) => costOf(state().players[0].hand[at], state().players[0].discounts, content);
    attempt({ type: 'directive' });
    expect(cost(0)).toBe(1);
    attempt(play('c100'));
    expect(cost(0)).toBe(5);
  },
  'A full board': ({ state, attempt }) => {
    expect(attempt(play('c100'))).toBeNull();
    expect(state().players[0].units.map((u) => u.card)).toEqual(['t-34', 't-34', 't-34', 't-34', 't-34', 'conscript']);
    expect(attempt({ type: 'directive' })?.code).toBe('boardFull');
    expect(state().players[0].supply).toBe(7);
  },
  'More Directive damage': ({ state, attempt }) => {
    attempt({ type: 'directive', target: 'u3' });
    expect(state().players[1].units[0].damage).toBe(2);
  },
  'Until your next turn': ({ state, attempt }) => {
    const strength = () => unitStats(state().players[1].units[0], state().players[1].units, content).strength;
    attempt({ type: 'directive', target: 'u1' });
    attempt({ type: 'endTurn' });
    expect(strength()).toBe(0);
    const theirs = apply(state(), 1, attack('u1', 'leader0'), content);
    expect('error' in theirs && theirs.error.code).toBe('noStrength');
    const next = apply(state(), 1, { type: 'endTurn' }, content);
    expect('state' in next && unitStats(next.state.players[1].units[0], next.state.players[1].units, content).strength).toBe(2);
  },
  'Shooting while Concealed': ({ state, attempt }) => {
    attempt({ type: 'endTurn' });
    expect(state().players[1].units).toEqual([]);
    expect(unitStats(state().players[0].units[0], state().players[0].units, content).keywords).toEqual(['concealed']);
  },
  'A destroyed unit this turn': ({ state, attempt }) => {
    attempt(attack('u1', 'u2'));
    attempt(play('c100'));
    expect(state().players[0].hand).toHaveLength(2);
  },
};

describe('the test bench', () => {
  it.each(BENCH_CASES.map((c) => [c.name]))('%s', (name) => {
    expect(plays[name], 'every case has a check').toBeDefined();
    plays[name](open(name));
  });
});
