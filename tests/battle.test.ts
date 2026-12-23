/** The battle session: playback, the computer's turns, saving and carrying on. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computerPlayer } from '../src/ai/planner';
import { simpleCommand } from '../src/ai/simplePlayer';
import { content } from '../src/content';
import { createGame, eventsFor, freshUnit, legalCommands, viewFor, type PlayerSetup, type Seat } from '../src/engine';
import { newBattle, openBattle, type Battle, type BattleOptions } from '../src/game/battle';
import type { Question } from '../src/game/opponentWorker';
import { applyEvent, framesFor } from '../src/game/playback';
import { loadBattle, saveBattle, type SavedBattle, type Storage } from '../src/game/saves';
import { playersFor } from '../src/runner/decks';
import { runGame } from '../src/runner/runGame';
import { actWith } from './fixture';
import { oldDeck } from './oldDecks';

const players: [PlayerSetup, PlayerSetup] = [oldDeck('churchill'), oldDeck('rommel')];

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
    const old = structuredClone(now) as { level?: unknown; record?: unknown; state: { players: { lostUnitOn?: number; discounts?: unknown; units: { suppressedOn?: number; lost?: unknown }[] }[] } };
    delete old.level;
    delete old.record;
    delete now.record;
    for (const player of old.state.players) {
      delete player.lostUnitOn;
      delete player.discounts;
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

  it('carries on a battle saved when leaders began with 30 life and the 88 mm Gun had 3 Toughness', () => {
    const storage = memory();
    playOn(start(9, { storage }), 25);
    const old = JSON.parse(storage.data.get('warstory.battle')!) as SavedBattle;
    const [you] = old.state.players;
    you.life = 29;
    you.units = [{ ...freshUnit('u90', '88-mm-gun', 0), damage: 2 }];
    you.hand = [{ id: 'c90', card: 'field-repairs' }];
    Object.assign(old.state, { active: 0, phase: 'main' });
    you.supply = 10;
    storage.data.set('warstory.battle', JSON.stringify(old));

    const { state } = loadBattle(content, storage)!;
    expect(state.players[0].life, 'nobody loses life to an update').toBe(29);
    expect(viewFor(state, 0).you.units[0]).toMatchObject({ card: '88-mm-gun', damage: 1 });
    const { state: after, events } = actWith(content, state, 0, { type: 'play', card: 'c90', target: 'leader0' });
    expect(after.players[0].life, 'a repair never takes life away').toBe(29);
    expect(events.filter((e) => e.type === 'restored')).toEqual([]);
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
    expect(() => saveBattle({ state, human: 0, log: [], level: 'normal' }, broken)).not.toThrow();
    playOn(start(2, { storage: broken }));
  });
});

describe('an opponent that takes its time', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** Answers only when told to. */
  function slow() {
    const waiting: (() => void)[] = [];
    const opponent: BattleOptions['opponent'] = (view, cards, rng) => {
      const command = simpleCommand(view, cards, rng);
      return new Promise((resolve) => waiting.push(() => resolve(command)));
    };
    return { opponent, waiting, answer: async () => { waiting.splice(0).forEach((go) => go()); await vi.advanceTimersByTimeAsync(0); } };
  }

  it('lets the player choose their opening cards meanwhile, and starts once both have', async () => {
    const { opponent, answer } = slow();
    const battle = start(4, { opponent, pace: 'normal' });
    expect(battle.getSnapshot()).toMatchObject({ ready: true, view: { phase: 'swap' } });
    expect(battle.dispatch({ type: 'swap', cards: [] })).toBeNull();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(battle.getSnapshot().view.phase).toBe('swap');
    await answer();
    await vi.advanceTimersByTimeAsync(400);
    expect(battle.getSnapshot().view.phase).toBe('main');
  });

  it('does not disturb the player who is still choosing', async () => {
    const { opponent, answer } = slow();
    const battle = start(4, { opponent, pace: 'normal' });
    const shown: boolean[] = [];
    battle.subscribe(() => shown.push(battle.getSnapshot().ready));
    await answer();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(battle.getSnapshot()).toMatchObject({ ready: true, events: [], view: { phase: 'swap', opponent: { swapped: true } } });
    expect(shown).toEqual([true]);
  });

  it('waits for a slow answer, but shows a quick one no sooner than usual', async () => {
    const { opponent, waiting, answer } = slow();
    const battle = start(4, { opponent, pace: 'normal' });
    battle.dispatch({ type: 'swap', cards: [] });
    await answer();
    // On to the computer's first turn, whoever goes first.
    for (let i = 0; i < 100 && waiting.length === 0; i++) {
      if (battle.getSnapshot().ready) battle.dispatch({ type: 'endTurn' });
      await vi.advanceTimersByTimeAsync(100);
    }
    const moves = () => battle.record()!.moves.length;
    const before = moves();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(moves()).toBe(before);
    await answer();
    expect(moves()).toBe(before + 1);
    // The next one is answered at once and still takes its time.
    while (waiting.length === 0) await vi.advanceTimersByTimeAsync(10);
    const next = moves();
    await answer();
    await vi.advanceTimersByTimeAsync(300);
    expect(moves()).toBe(next);
    await vi.advanceTimersByTimeAsync(100);
    expect(moves()).toBe(next + 1);
  });

  it('is not listened to once the player has conceded or left', async () => {
    for (const stop of [(b: Battle) => void b.dispatch({ type: 'concede' }), (b: Battle) => b.leave()]) {
      const { opponent, waiting, answer } = slow();
      const storage = memory();
      const battle = start(4, { opponent, pace: 'normal', storage });
      battle.dispatch({ type: 'swap', cards: [] });
      await answer();
      for (let i = 0; i < 100 && waiting.length === 0; i++) {
        if (battle.getSnapshot().ready) battle.dispatch({ type: 'endTurn' });
        await vi.advanceTimersByTimeAsync(100);
      }
      // By now only the answer is missing, and not the usual pause.
      await vi.advanceTimersByTimeAsync(5_000);
      stop(battle);
      const after = { moves: battle.record()!.moves, saved: storage.data.get('warstory.battle') };
      await answer();
      await vi.advanceTimersByTimeAsync(60_000);
      expect(battle.record()!.moves).toEqual(after.moves);
      expect(storage.data.get('warstory.battle')).toBe(after.saved);
    }
  });
});

describe('the computer player in a web worker', () => {
  afterEach(() => void vi.unstubAllGlobals());
  const view = viewFor(createGame({ seed: 1, players }, content).state, 1);
  const here = computerPlayer('normal')(view, content, [1, 2, 3, 4]);

  it('answers with the same move as it would without one', async () => {
    const asked: Question[] = [];
    class Working extends EventTarget {
      postMessage(q: Question) {
        asked.push(structuredClone(q));
        // Someone else's answer first.
        for (const [id, command] of [[q.id + 1, { type: 'concede' }], [q.id, computerPlayer(q.level)(q.view, content, q.rng)]]) this.dispatchEvent(new MessageEvent('message', { data: { id, command } }));
      }
      terminate() {}
    }
    vi.stubGlobal('Worker', Working);
    const { opponentAt } = await import('../src/game/opponent');
    const rng: [number, number, number, number] = [1, 2, 3, 4];
    expect(await opponentAt('normal')(view, content, rng)).toEqual(here);
    expect(rng).not.toEqual([1, 2, 3, 4]);
    expect(asked).toHaveLength(1);
  });

  it.each([
    ['cannot be made', class { constructor() { throw new Error(); } }],
    ['breaks', class extends EventTarget { postMessage() { queueMicrotask(() => this.dispatchEvent(new Event('error'))); } terminate() {} }],
  ])('thinks here instead when the worker %s', async (_, Broken) => {
    vi.resetModules();
    vi.stubGlobal('Worker', Broken);
    const { opponentAt } = await import('../src/game/opponent');
    expect(await opponentAt('normal')(view, content, [1, 2, 3, 4])).toEqual(here);
  });
});

describe('the simple computer player', () => {
  it('beats random play, only ever sees its own view, and always picks something legal', () => {
    let won = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const seat = (seed % 2) as Seat;
      const simple = (...args: Parameters<typeof simpleCommand>) => {
        const command = simpleCommand(...args);
        if (args[0].phase === 'main') expect(legalCommands(args[0], content)).toContainEqual(command);
        return command;
      };
      const random = (view: Parameters<typeof simpleCommand>[0]) => legalCommands(view, content)[0];
      const { result } = runGame({ seed, players, content, policies: seat === 0 ? [simple, random] : [random, simple] });
      if (result!.winner === seat) won++;
    }
    // Lucky cards beat it about once in 30 games.
    expect(won).toBeGreaterThanOrEqual(18);
  });
});
