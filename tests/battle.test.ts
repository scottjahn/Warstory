/** The battle session: playback, the computer's turns, saving and carrying on. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { simpleCommand } from '../src/ai/simplePlayer';
import { content } from '../src/content';
import { eventsFor, freshUnit, legalCommands, viewFor, type PlayerSetup, type Seat } from '../src/engine';
import { newBattle, openBattle, type Battle, type BattleOptions } from '../src/game/battle';
import { applyEvent, framesFor } from '../src/game/playback';
import { loadBattle, saveBattle, type SavedBattle, type Storage } from '../src/game/saves';
import { playersFor, starter } from '../src/runner/decks';
import { runGame } from '../src/runner/runGame';

const players: [PlayerSetup, PlayerSetup] = [starter('churchill'), starter('rommel')];

function memory(): Storage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const options = (extra: Partial<BattleOptions> = {}): BattleOptions => ({ content, opponent: simpleCommand, storage: null, pace: 'instant', ...extra });
const start = (seed: number, extra?: Partial<BattleOptions>, human: Seat = 0) => newBattle({ seed, players, human }, options(extra));

/** Plays the human side with the same simple player, for up to `limit` commands. */
function playOn(battle: Battle, limit = 2000): void {
  for (let i = 0; i < limit && battle.getSnapshot().view.phase !== 'over'; i++) {
    const { view, ready } = battle.getSnapshot();
    expect(ready).toBe(true);
    expect(battle.dispatch(simpleCommand(view, content, [1, 2, 3, i]))).toBeNull();
  }
}

describe('events', () => {
  it('tell the whole story: following them gives exactly the view at the end of each step', () => {
    for (let seed = 1; seed <= 120; seed++) {
      runGame({
        seed,
        players: playersFor(seed),
        content,
        onStep: ({ state, events }, before) => {
          if (before.phase === 'swap') return;
          for (const seat of [0, 1] as const) expect(eventsFor(events, seat).reduce(applyEvent, viewFor(before, seat))).toEqual(viewFor(state, seat));
        },
      });
    }
  });

  it('show both hits of a fight together, then the units falling, then gone', () => {
    const base = runGame({ seed: 1, players, content });
    const unit = (id: string, card: string) => freshUnit(id, card, 1);
    const view = viewFor({ ...base, phase: 'main', result: null, players: [{ ...base.players[0], units: [unit('u1', 'light-tank')] }, { ...base.players[1], units: [unit('u2', 'veteran-infantry')] }] }, 0);
    const frames = framesFor(view, view, [
      { type: 'attacked', seat: 0, unit: 'u1', target: 'u2' },
      { type: 'damaged', target: 'u2', amount: 3, cause: 'attack' },
      { type: 'damaged', target: 'u1', amount: 2, cause: 'attack' },
      { type: 'unitDestroyed', seat: 0, unit: 'u1', card: 'light-tank' },
      { type: 'unitDestroyed', seat: 1, unit: 'u2', card: 'veteran-infantry' },
    ]);
    expect(frames.map((f) => f.events.map((e) => e.type))).toEqual([['attacked'], ['damaged', 'damaged'], ['unitDestroyed', 'unitDestroyed']]);
    expect(frames[1].view.you.units[0].damage).toBe(2);
    expect(frames[2].view.you.units).toHaveLength(1);
  });
});

describe('a battle', () => {
  it('can be played to the end from either seat', () => {
    for (const human of [0, 1] as const) {
      const battle = start(3, {}, human);
      playOn(battle);
      const { view, ready, log } = battle.getSnapshot();
      expect(view.result).not.toBeNull();
      expect(ready).toBe(false);
      expect(log.at(-1)).toMatch(/wins|draw/);
      expect(log.filter((l) => l.startsWith('# Turn '))).toHaveLength(view.turn);
    }
  });

  it('refuses what the rules refuse, and says why', () => {
    const battle = start(1);
    const before = battle.getSnapshot();
    expect(battle.dispatch({ type: 'endTurn' })?.code).toBe('notNow');
    expect(battle.getSnapshot()).toBe(before);
  });

  it('never tells the player what the opponent drew', () => {
    const battle = start(5);
    playOn(battle);
    const drawn = battle.getSnapshot().log.filter((l) => /^Rommel draws/.test(l));
    expect(new Set(drawn)).toEqual(new Set(['Rommel draws a card.']));
  });
});

describe('at normal pace', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** Starts a battle in which the player goes first, and settles the opening cards. */
  function opened(extra?: Partial<BattleOptions>): Battle {
    for (let seed = 1; ; seed++) {
      const battle = start(seed, { pace: 'normal', ...extra });
      if (battle.getSnapshot().view.first !== 0) continue;
      battle.dispatch({ type: 'swap', cards: [] });
      return battle;
    }
  }

  it('lets the player act once everything has been shown', () => {
    const battle = opened();
    expect(battle.getSnapshot().ready).toBe(false);
    vi.runAllTimers();
    expect(battle.getSnapshot()).toMatchObject({ ready: true, events: [], view: { active: 0, turn: 1 } });
  });

  it('shows the computer\'s turn step by step, then hands back', () => {
    const battle = opened();
    vi.runAllTimers();
    const seen: string[] = [];
    battle.subscribe(() => seen.push(...battle.getSnapshot().events.map((e) => e.type)));
    battle.dispatch({ type: 'endTurn' });
    expect(battle.getSnapshot().ready).toBe(false);
    vi.advanceTimersByTime(100);
    const showing = battle.getSnapshot();
    battle.hurry(); // It is the computer's turn, so this must not skip ahead.
    expect(battle.getSnapshot()).toBe(showing);
    vi.runAllTimers();
    expect(seen.filter((t) => t === 'turnStarted')).toHaveLength(2);
    expect(battle.getSnapshot()).toMatchObject({ ready: true, view: { active: 0, turn: 3 } });
  });

  it('can hurry through the player\'s own action', () => {
    const battle = opened();
    battle.hurry();
    expect(battle.getSnapshot().ready).toBe(true);
  });

  it('stops when left', () => {
    const battle = opened();
    vi.runAllTimers();
    battle.dispatch({ type: 'endTurn' });
    battle.leave();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('carries on from a save made in the middle of the computer\'s turn', () => {
    const storage = memory();
    const battle = opened({ storage });
    vi.runAllTimers();
    battle.dispatch({ type: 'endTurn' });
    battle.leave();
    const again = openBattle(loadBattle(content, storage)!, options({ pace: 'normal' }));
    expect(again.getSnapshot().ready).toBe(false);
    vi.runAllTimers();
    expect(again.getSnapshot()).toMatchObject({ ready: true, view: { active: 0, turn: 3 } });
  });
});

describe('saving', () => {
  it('carries on exactly where the battle was, and clears when it ends', () => {
    const storage = memory();
    const battle = start(9, { storage });
    playOn(battle, 25);
    const before = battle.getSnapshot();
    const again = openBattle(loadBattle(content, storage)!, options({ storage }));
    expect(again.getSnapshot()).toMatchObject({ view: before.view, log: before.log, ready: true });
    playOn(again);
    expect(loadBattle(content, storage)).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it('carries on a battle saved by version 0.2', () => {
    const storage = memory();
    playOn(start(9, { storage }), 25);
    const now = JSON.parse(storage.data.get('warstory.battle')!) as SavedBattle;
    expect(now.state.players.some((p) => p.units.length > 0)).toBe(true);
    const old = structuredClone(now) as { state: { players: { lostUnitOn?: number; units: { suppressedOn?: number; lost?: unknown }[] }[] } };
    for (const player of old.state.players) {
      delete player.lostUnitOn;
      for (const unit of player.units) {
        delete unit.suppressedOn;
        delete unit.lost;
      }
    }
    storage.data.set('warstory.battle', JSON.stringify(old));
    for (const player of now.state.players) Object.assign(player, { lostUnitOn: 0, units: player.units.map((u) => ({ ...u, suppressedOn: 0, lost: [] })) });
    expect(loadBattle(content, storage)).toEqual(now);
    playOn(openBattle(loadBattle(content, storage)!, options({ storage })));
  });

  it('ignores a save it cannot use', () => {
    const storage = memory();
    start(9, { storage }).dispatch({ type: 'swap', cards: [] });
    const good = storage.data.get('warstory.battle')!;
    expect(loadBattle(content, storage)).not.toBeNull();
    for (const bad of ['', 'nonsense', '{}', good.replace('"rules":1', '"rules":0'), good.replace('home-guard', 'gone'), good.replace('"leader":"rommel"', '"leader":"gone"')]) {
      storage.data.set('warstory.battle', bad);
      expect(loadBattle(content, storage), bad.slice(0, 20)).toBeNull();
    }
  });

  it('goes on without storage', () => {
    const broken: Storage = { getItem: () => { throw new Error(); }, setItem: () => { throw new Error(); }, removeItem: () => { throw new Error(); } };
    expect(loadBattle(content, broken)).toBeNull();
    const { state } = JSON.parse(JSON.stringify({ state: 1 })) as { state: never };
    expect(() => saveBattle({ state, human: 0, log: [] }, broken)).not.toThrow();
    playOn(start(2, { storage: broken }));
  });
});

describe('the simple computer player', () => {
  it('beats random play, only ever sees its own view, and always picks something legal', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const seat = (seed % 2) as Seat;
      const simple = (...args: Parameters<typeof simpleCommand>) => {
        const command = simpleCommand(...args);
        if (args[0].phase === 'main') expect(legalCommands(args[0], content)).toContainEqual(command);
        return command;
      };
      const random = (view: Parameters<typeof simpleCommand>[0]) => legalCommands(view, content)[0];
      const { result } = runGame({ seed, players, content, policies: seat === 0 ? [simple, random] : [random, simple] });
      expect(result!.winner, `seed ${seed}`).toBe(seat);
    }
  });
});
