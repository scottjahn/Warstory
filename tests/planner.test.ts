/** The turn-planning computer player: what it must always see, and what it must never do. */
import { describe, expect, it } from 'vitest';
import { THINKING, computerPlayer, LEVELS, planCommand } from '../src/ai/planner';
import { content } from '../src/content';
import { apply, legalCommands, seedRng, viewFor, type Command, type Content, type GameState, type Seat } from '../src/engine';
import { benchGame } from '../src/game/bench';
import { starter } from '../src/runner/decks';
import { runGame } from '../src/runner/runGame';
import { fixture, table, type Side } from './fixture';

/** Lets a player finish its turn, and returns the game just before it ended the turn, or once it is over. */
function wholeTurn(state: GameState, play: (view: ReturnType<typeof viewFor>, content: Content, rng: ReturnType<typeof seedRng>) => Command, cards: Content = fixture): { state: GameState; commands: Command[] } {
  const commands: Command[] = [];
  const rng = seedRng(1);
  for (;;) {
    const command = play(viewFor(state, 0), cards, rng);
    commands.push(command);
    if (command.type === 'endTurn') return { state, commands };
    const step = apply(state, 0, command, cards);
    if ('error' in step) throw new Error(step.error.message);
    state = step.state;
    if (state.phase === 'over') return { state, commands };
  }
}
const thinkers = ['normal', 'hard'] as const;
const turn = (level: (typeof LEVELS)[number], mine: Side, theirs: Side) => wholeTurn(table(mine, theirs), computerPlayer(level));

describe.each(thinkers)('the %s player', (level) => {
  it('wins when it can, even through a Guard', () => {
    // Strike clears the wall; both units are then needed to finish the leader.
    const { state } = turn(level, { hand: ['strike', 'grunt'], units: ['grunt', 'raider'], supply: 1 }, { life: 5, units: ['wall'] });
    expect(state.result).toEqual({ winner: 0, reason: expect.any(String) });
  });

  it('finds a win that takes a wasteful first step', () => {
    // Three units throw themselves at two walls so that the last one gets through.
    const { state } = turn(level, { units: ['giant', 'giant', 'grunt'] }, { life: 2, units: ['wall', 'wall'], hand: ['strike', 'strike'] });
    expect(state.result?.winner).toBe(0);
  });

  it('goes for the leader when that wins, even though trading units looks better at every step', () => {
    const { state, commands } = turn(level, { units: ['cannon', 'grunt', 'roller'], supply: 4 }, { life: 10, units: ['giant', 'grunt', 'giant'] });
    expect(state.result?.winner).toBe(0);
    expect(commands).toHaveLength(3);
  });

  it('does not kill itself when it need not', () => {
    const { state } = turn(level, { life: 1, hand: ['burner'], supply: 5 }, {});
    expect(state.players[0].hand).toHaveLength(1);
  });

  it('uses damage on what it can destroy', () => {
    const { commands } = turn(level, { hand: ['strike'], supply: 1 }, { units: ['giant', { card: 'giant', damage: 3 }] });
    expect(commands[0]).toEqual({ type: 'play', card: 'h1', target: 'b2' });
  });

  it('does not waste a unit against one it cannot hurt', () => {
    const { commands } = turn(level, { units: [{ card: 'grunt', damage: 0 }] }, { units: ['fortress'] });
    expect(commands.filter((c) => c.type === 'attack' && c.target === 'b1')).toEqual([]);
  });
});

describe('every level', () => {
  it('only ever picks something legal, and finishes whole games', () => {
    LEVELS.forEach((level, i) => {
      const play = computerPlayer(level);
      const policy: typeof play = (view, cards, rng) => {
        const command = play(view, cards, rng);
        if (view.phase === 'main') expect(legalCommands(view, cards)).toContainEqual(command);
        return command;
      };
      expect(runGame({ seed: 5 + i, players: [starter('churchill'), starter('rommel')], content, policies: [policy, policy] }).result).not.toBeNull();
    });
  });

  it('picks the same move again from the same view and dice', () => {
    const boards: GameState[] = [];
    runGame({ seed: 4, players: [starter('churchill'), starter('rommel')], content, policies: [computerPlayer('easy'), computerPlayer('easy')], onStep: ({ state }) => boards.push(state) });
    for (const state of boards.filter((s, i) => i % 9 === 0 && s.phase === 'main')) {
      for (const level of LEVELS) {
        const pick = () => computerPlayer(level)(viewFor(state, state.active), content, seedRng(3));
        expect(pick()).toEqual(pick());
      }
    }
  });

  // Easy slips so often that thoughtless play beats it about one time in four, and Normal loses to bad luck once in fifty.
  it.each([['easy', 24, 14], ['normal', 12, 11], ['hard', 4, 4]] as const)('%s beats thoughtless play', (level, games, enough) => {
    const thoughtless = (view: Parameters<typeof legalCommands>[0]) => legalCommands(view, content)[0];
    const play = computerPlayer(level);
    let won = 0;
    for (let seed = 1; seed <= games; seed++) {
      const seat = (seed % 2) as Seat;
      const { result } = runGame({ seed, players: [starter('churchill'), starter('rommel')], content, policies: seat === 0 ? [play, thoughtless] : [thoughtless, play] });
      if (result!.winner === seat) won++;
    }
    expect(won).toBeGreaterThanOrEqual(enough);
  });
});

describe('a card that strengthens every unit', () => {
  it('is seen as a way to win, even when the units alone are far too weak', () => {
    const units = ['field-officer', 't-34', 't-34', 'conscript-squad', 'partisans'].map((card) => ({ card }));
    const state = benchGame(
      { you: { leader: 'zhukov', life: 20, supply: 2, hand: ['ura'], units }, enemy: { leader: 'churchill', life: 20, supply: 5, hand: [], units: [] }, enemyPlays: false },
      content,
    );
    expect(wholeTurn(state, computerPlayer('normal'), content).state.result?.winner).toBe(0);
  });
});

describe('the easy player', () => {
  it('never ends its turn when a single attack wins', () => {
    const state = table({ units: ['grunt'], hand: ['study'] }, { life: 2 });
    for (let seed = 0; seed < 40; seed++) expect(planCommand(viewFor(state, 0), fixture, seedRng(seed), THINKING.easy).type).not.toBe('endTurn');
  });

  it('sometimes takes another move than its best, but not always', () => {
    const state = table({ hand: ['strike', 'grunt', 'raider'], units: ['grunt'], supply: 2 }, { units: ['grunt', 'wall'] });
    const best = planCommand(viewFor(state, 0), fixture, seedRng(1), { ...THINKING.easy, slips: 0 });
    const same = Array.from({ length: 60 }, (_, seed) => planCommand(viewFor(state, 0), fixture, seedRng(seed), THINKING.easy)).filter((c) => JSON.stringify(c) === JSON.stringify(best)).length;
    expect(same).toBeGreaterThan(20);
    expect(same).toBeLessThan(60);
  });
});
