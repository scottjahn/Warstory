// @vitest-environment jsdom
/** The board of models itself, with everything but the drawing: a stand-in takes each picture and looks at what is in it. */
import type { Object3D } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { content } from '../../src/content';
import { eventsFor, hasKeyword, legalCommands, viewFor, type Command, type PlayerView, type Seat } from '../../src/engine';
import { benchGame, type BenchSetup } from '../../src/game/bench';
import { framesFor } from '../../src/game/playback';
import { attackOf, HITS_AFTER, modelPace } from '../../src/game/staging';
import type { ModelBoard } from '../../src/ui/battle/models/board';
import type { BoardUnit } from '../../src/ui/battle/models/world';
import { actWith } from '../fixture';

vi.unmock('../../src/ui/battle/models/board');
const drawn = vi.hoisted(() => ({ scene: null as unknown, pictures: 0, ratio: 0, shadows: true }));
vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: class {
    shadowMap = { set enabled(on: boolean) { drawn.shadows = on; } };
    setPixelRatio(ratio: number) { drawn.ratio = ratio; }
    setSize() {}
    render(scene: unknown) { drawn.scene = scene; drawn.pictures++; }
    dispose() {}
    forceContextLoss() {}
  },
}));

const [WIDTH, HEIGHT] = [360, 400];
let now = 0;
let waiting: ((time: number) => void)[] = [];
/** Lets time pass, a picture every `pace` milliseconds. */
function pass(ms: number, pace = 20): void {
  for (const end = now + ms; now < end; ) {
    now += pace;
    const due = waiting;
    waiting = [];
    for (const draw of due) draw(now);
  }
}
const parts = (): Object3D[] => {
  const all: Object3D[] = [];
  (drawn.scene as Object3D).traverse((part) => void all.push(part));
  return all;
};
/** Everything on the board is somewhere. */
const sound = () => parts().every(({ position, rotation, scale }) => [position.x, position.y, position.z, rotation.x, rotation.y, rotation.z, scale.x].every(Number.isFinite));

let page: HTMLElement;
let board: ModelBoard;
/** The page has no sizes of its own here, so each thing says where it is. */
const put = (parent: HTMLElement, x: number, y: number, w: number, h: number, set: (e: HTMLElement) => void): HTMLElement => {
  const e = document.createElement('div');
  e.getBoundingClientRect = () => new DOMRect(x, y, w, h);
  set(e);
  parent.append(e);
  return e;
};
const unitsOf = (view: PlayerView): BoardUnit[] =>
  [view.opponent.units, view.you.units].flatMap((row, i) => row.map((u) => {
    const card = content.cards[u.card];
    return { id: u.id, card: u.card, type: card.kind === 'unit' ? card.type : 'infantry', mine: i === 1, ring: null, state: hasKeyword(u, 'concealed', row, content) ? 'concealed' as const : u.suppressedOn > 0 ? 'suppressed' as const : 'plain' as const, guard: hasKeyword(u, 'guard', row, content), dugIn: hasKeyword(u, 'dugIn', row, content) };
  }));
function lay(view: PlayerView): void {
  page.querySelectorAll('[data-id]').forEach((tile) => tile.remove());
  [view.opponent.units, view.you.units].forEach((row, i) => row.forEach((unit, at) => {
    const x = WIDTH / 2 + (at - row.length / 2) * 56;
    const tile = put(page, x, 50 + i * 160, 52, 120, (e) => (e.dataset.id = unit.id));
    put(tile, x, 60 + i * 160, 52, 80, (e) => (e.className = 'art'));
  }));
  board.sync(unitsOf(view));
}

async function open(setup: BenchSetup): Promise<ReturnType<typeof benchGame>> {
  const { openBoard } = await vi.importActual<typeof import('../../src/ui/battle/models/board')>('../../src/ui/battle/models/board');
  const state = benchGame(setup, content);
  page = put(document.body, 0, 0, WIDTH, HEIGHT, () => {});
  put(page, 60, 0, 240, 40, (e) => (e.dataset.target = 'leader1'));
  put(page, 60, 360, 240, 40, (e) => (e.dataset.target = 'leader0'));
  put(page, 0, 40, WIDTH, 140, (e) => (e.className = 'ground theirs'));
  put(page, 0, 200, WIDTH, 140, (e) => (e.className = 'ground mine'));
  board = openBoard(page, put(page, 0, 0, WIDTH, HEIGHT, () => {}), { mine: setup.you.leader, theirs: setup.enemy.leader });
  lay(viewFor(state, 0));
  pass(600);
  return state;
}
/** Shows one step the way the battle screen does. */
function show(state: ReturnType<typeof benchGame>, seat: Seat, command: Command) {
  const step = actWith(content, state, seat, command);
  const [before, after] = [viewFor(state, 0), viewFor(step.state, 0)];
  const frames = framesFor(before, after, eventsFor(step.events, 0), modelPace);
  for (const { view, events, coming, ms } of frames) {
    lay(view);
    board.play(events, coming, 0);
    pass(ms);
    expect(sound()).toBe(true);
  }
  lay(after);
  return frames;
}

beforeEach(() => {
  now = 0;
  waiting = [];
  vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('requestAnimationFrame', (draw: (time: number) => void) => waiting.push(draw));
  vi.stubGlobal('cancelAnimationFrame', () => (waiting = []));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('devicePixelRatio', 3);
});
afterEach(() => {
  board.close();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const side = (leader: string, units: string[], hand: string[] = [], supply = 10) => ({ leader, life: 20, supply, units: units.map((card) => ({ card })), hand });
const ENEMY = ['veteran-infantry', 'heavy-tank', 'cruiser', 'fighter-patrol'];

describe('the board of models', () => {
  const cards = Object.values(content.cards);
  it.each(cards.map((c) => [c.name, c.id]))('acts out %s and leaves nothing behind', async (_, id) => {
    const card = content.cards[id];
    const leader = content.leaders[card.pool] ? card.pool : 'churchill';
    const state = await open({ you: side(leader, ['rifle-squad', 'medium-tank'], [id, 'light-tank'], 9), enemy: side(leader === 'rommel' ? 'churchill' : 'rommel', ENEMY), enemyPlays: false });
    // Something for every card to do: a unit that is hurt, and one that has attacked.
    state.players[0].units[1].damage = 1;
    state.players[0].units[1].attackedOn = state.turn;
    const command = legalCommands(viewFor(state, 0), content).filter((c) => c.type === 'play' && c.card === 'c100').at(-1);
    expect(command, 'it can be played').toBeDefined();
    const frames = show(state, 0, command!);
    if (card.kind !== 'unit') expect(frames[0].events[0].type).toBe('cardPlayed');
    pass(6000);
    const [left, pictures] = [parts().length, drawn.pictures];
    // Nothing moves any more, so nothing is drawn.
    pass(500);
    expect(drawn.pictures).toBe(pictures);
    // The same board opened afresh has just as much on it.
    const view = viewFor(actWith(content, state, 0, command!).state, 0);
    lay({ ...view, you: { ...view.you, units: [] }, opponent: { ...view.opponent, units: [] } });
    pass(100);
    const bare = parts().length;
    lay(view);
    pass(600);
    expect(parts().length).toBe(left);
    expect(bare).toBeLessThan(12);
  });

  it.each(cards.filter((c) => c.kind === 'unit').map((c) => [c.name, c.id]))('shows %s attacking a tank, a ship and a leader', async (_, id) => {
    const leader = content.leaders[content.cards[id].pool] ? content.cards[id].pool : 'churchill';
    const setup = { you: side(leader, [id]), enemy: side(leader === 'rommel' ? 'churchill' : 'rommel', ['light-tank', 'yamato']), enemyPlays: false };
    const state = await open({ ...setup, enemy: { ...setup.enemy, units: ['light-tank', 'heavy-tank'].map((card) => ({ card })) } });
    state.players[1].units[1].card = 'liberty-ship';
    lay(viewFor(state, 0));
    for (const target of ['u2', 'u3', 'leader1'] as const) {
      const legal = legalCommands(viewFor(state, 0), content).some((c) => c.type === 'attack' && c.target === target);
      if (!legal) continue;
      const frames = show(state, 0, { type: 'attack', unit: 'u1', target });
      expect(frames.find((f) => f.events[0].type === 'attacked')?.ms).toBe(HITS_AFTER[attackOf(id)]);
      pass(3000);
      lay(viewFor(state, 0));
    }
  });

  it.each(Object.keys(content.leaders))('acts out the Directive of %s, for both sides', async (leader) => {
    for (const seat of [0, 1] as const) {
      const [mine, theirs] = [side(leader, ['rifle-squad', 'light-tank']), side(leader === 'rommel' ? 'churchill' : 'rommel', ['medium-tank', 'destroyer'])];
      const state = await open(seat === 0 ? { you: mine, enemy: theirs, enemyPlays: false } : { you: theirs, enemy: mine, enemyPlays: false });
      state.active = seat;
      const command = legalCommands(viewFor(state, seat), content).find((c) => c.type === 'directive')!;
      const frames = show(state, seat, command);
      expect(frames[0].events[0].type).toBe('directiveUsed');
      pass(4000);
      if (seat === 0) { board.close(); document.body.replaceChildren(); }
    }
  });

  it('raises plates and drops sandbags when a unit gets Guard or digs in, and takes them away again', async () => {
    const state = await open({ you: side('churchill', ['rifle-squad']), enemy: side('rommel', []), enemyPlays: false });
    const view = viewFor(state, 0);
    const with_ = (keywords: ('guard' | 'dugIn')[]): PlayerView => ({ ...view, you: { ...view.you, units: view.you.units.map((u) => ({ ...u, buffs: [{ strength: 0, toughness: 0, keywords, lasts: 'forGood' }] })) } });
    const seen = () => parts().filter((p) => p.type === 'Group' && p.visible).length;
    const before = seen();
    lay(with_(['guard', 'dugIn']));
    pass(1000);
    expect(seen()).toBe(before + 2);
    lay(view);
    pass(1000);
    expect(seen()).toBe(before);
  });

  it('draws less for a device that cannot keep up, step by step', async () => {
    const setup = { you: side('churchill', ['spitfire-squadron']), enemy: side('rommel', ['heavy-tank']), enemyPlays: false };
    const state = await open(setup);
    expect([drawn.ratio, drawn.shadows]).toEqual([2, true]);
    const fly = (pace: number, times = 4) => {
      for (let i = 0; i < times; i++) {
        board.play([{ type: 'attacked', seat: 0, unit: 'u1', target: 'u2' }], [], 0);
        pass(1900, pace);
      }
    };
    fly(16);
    expect([drawn.ratio, drawn.shadows], 'fast enough').toEqual([2, true]);
    fly(60, 2);
    expect([drawn.ratio, drawn.shadows], 'fewer pixels first').toEqual([1.25, true]);
    fly(60, 2);
    expect(drawn.shadows, 'then no shadows').toBe(false);
    fly(60, 2);
    lay(viewFor(state, 0));
    pass(100);
    expect(sound()).toBe(true);
  });
});
