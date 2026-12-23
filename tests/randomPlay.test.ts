/** Whole random games with the real cards, looking for anything the rule tests did not think of. */
import { describe, expect, it } from 'vitest';
import { content } from '../src/content';
import { describeEvents } from '../src/game/log';
import { apply, createGame, eventsFor, leaderTarget, legalCommands, otherSeat, validate, viewFor, type Command, type GameState, type PlayerSetup, type PlayerView, type Seat, type Step } from '../src/engine';
import { gameChecker } from '../src/runner/check';
import { gameFor, starter } from '../src/runner/decks';
import { runGame, type GameOptions } from '../src/runner/runGame';

const players: [PlayerSetup, PlayerSetup] = [starter('churchill'), starter('rommel')];
/** One game, with starter decks, any legal decks or the rules of a campaign battle depending on the seed. */
const play = (seed: number, onStep?: GameOptions['onStep']) => runGame({ seed, ...gameFor(seed), content, onStep });
const seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

function freeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}

describe('random games', () => {
  it('break no rule, and all end', () => {
    for (const seed of seeds(300)) {
      const { players, special } = gameFor(seed);
      expect(play(seed, gameChecker(players, content, special)).result, `seed ${seed}`).not.toBeNull();
    }
  });

  it('would be caught if they did', () => {
    const { state, events } = createGame({ seed: 1, players }, content);
    const check = (change: (s: GameState) => void) => () => {
      const broken = structuredClone(state);
      change(broken);
      gameChecker(players, content)({ state: broken, events }, state, null);
    };
    expect(check(() => {})).not.toThrow();
    expect(check((s) => s.players[0].deck.pop())).toThrow('no card is lost or copied');
    expect(check((s) => (s.players[1].life = 31))).toThrow('life never passes its maximum');
    expect(check((s) => (s.players[1].life = 0))).toThrow('the game ends when a leader falls');
    expect(check((s) => (s.players[0].supply = 5))).toThrow('Supply stays within its limits');
  });

  it('never change the state they are given', () => {
    for (const seed of seeds(20)) play(seed, ({ state }) => void freeze(state));
  });

  it('are the same every time for the same seed, and different for another', () => {
    const record = (seed: number) => {
      const steps: string[] = [];
      play(seed, (step) => steps.push(JSON.stringify(step)));
      return steps;
    };
    expect(record(7)).toEqual(record(7));
    expect(record(7)).not.toEqual(record(8));
  });

  it('carry on identically from a saved game', () => {
    const states: GameState[] = [];
    const moves: { seat: Seat; command: Command }[] = [];
    play(11, ({ state }, before, command) => {
      states.push(state);
      if (command) moves.push({ seat: before.phase === 'swap' ? (before.players[0].swapped ? 1 : 0) : before.active, command });
    });
    const half = states.length >> 1;
    let state = JSON.parse(JSON.stringify(states[half])) as GameState;
    for (const { seat, command } of moves.slice(half)) state = (apply(state, seat, command, content) as Step).state;
    expect(state).toEqual(states.at(-1));
  });
});

describe('legal commands', () => {
  /** Every command that could be typed about what is on the table, sensible or not. */
  function everyCommand(view: PlayerView): Command[] {
    const targets = [...view.you.units, ...view.opponent.units].map((u) => u.id).concat(leaderTarget(0), leaderTarget(1));
    return [
      ...view.you.hand.flatMap(({ id }): Command[] => [{ type: 'play', card: id }, ...targets.map((target): Command => ({ type: 'play', card: id, target }))]),
      ...targets.flatMap((unit) => targets.map((target): Command => ({ type: 'attack', unit, target }))),
      { type: 'directive' },
      ...targets.map((target): Command => ({ type: 'directive', target })),
      { type: 'endTurn' },
    ];
  }

  it('are exactly the ones the rules accept', () => {
    const text = (commands: Command[]) => commands.map((c) => JSON.stringify(c)).sort();
    for (const seed of seeds(60)) {
      play(seed, ({ state }) => {
        if (state.phase !== 'main') return;
        for (const seat of [0, 1] as const) {
          const view = viewFor(state, seat);
          const accepted = everyCommand(view).filter((c) => validate(view, c, content) === null);
          expect(text(legalCommands(view, content))).toEqual(text(accepted));
        }
      });
    }
  });
});

describe('hidden information', () => {
  /** The same game as far as `seat` can tell, with everything they cannot see changed. */
  function scramble(state: GameState, seat: Seat): GameState {
    const other = structuredClone(state);
    other.rng = [9, 9, 9, 9];
    other.players[seat].deck = other.players[seat].deck.map(() => 'destroyer');
    const them = other.players[otherSeat(seat)];
    them.deck = them.deck.map(() => 'destroyer');
    them.hand = them.hand.map((_, i) => ({ id: `z${i}`, card: 'destroyer' }));
    them.nextCard += 50;
    return other;
  }

  it('never changes what a player sees', () => {
    for (const seed of seeds(60)) {
      play(seed, ({ state }) => {
        for (const seat of [0, 1] as const) expect(viewFor(scramble(state, seat), seat)).toEqual(viewFor(state, seat));
      });
    }
  });

  it('never reaches a player through events', () => {
    let returned = 0;
    let cheaper = 0;
    for (const seed of seeds(60)) {
      play(seed, ({ events }) => {
        for (const seat of [0, 1] as const) {
          for (const e of eventsFor(events, seat)) {
            if (e.type === 'cardDrawn' || e.type === 'cardGiven') expect(e.card === null).toBe(e.seat !== seat);
            if (e.type === 'handDiscounted') {
              expect(e.cards === null).toBe(e.seat !== seat);
              cheaper++;
            }
            if (e.type === 'returned' && !e.full) {
              expect(e.held === null).toBe(e.seat !== seat);
              returned++;
            }
          }
        }
      });
    }
    expect(returned, 'the games had units go back to a hand').toBeGreaterThan(0);
    expect(cheaper, 'the games had cards in hand become cheaper').toBeGreaterThan(0);
  });

  it('gives a deployed unit an id that does not match the card it came from', () => {
    play(5, ({ state, events }, before, command) => {
      const deployed = events.find((e) => e.type === 'unitDeployed');
      if (!deployed || command?.type !== 'play') return;
      expect(before.players[deployed.seat].hand.map((c) => c.id)).not.toContain(deployed.unit);
      // The opponent is told what was played, but not which card in the hand it was.
      expect(JSON.stringify(eventsFor(events, otherSeat(deployed.seat)))).not.toContain(`"${command.card}"`);
      expect(state.nextUnit).toBeGreaterThan(before.nextUnit);
    });
  });
});

describe('the battle log', () => {
  it('has a clean sentence for everything, for both players', () => {
    for (const seed of seeds(20)) {
      play(seed, ({ state, events }, before) => {
        for (const seen of [events, eventsFor(events, 0), eventsFor(events, 1)]) {
          for (const line of describeEvents(seen, before, state, content)) expect(line).toMatch(/^( {2})?[A-Z][^{}[\]]*\.$/);
          expect(describeEvents(seen, before, state, content).join()).not.toMatch(/undefined|null|NaN/);
        }
      });
    }
  });
});
