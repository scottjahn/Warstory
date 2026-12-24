/** The models on the board, as far as they can be checked without a screen to draw them on. */
import { describe, expect, it, vi } from 'vitest';
import { content } from '../src/content';
import { eventsFor, viewFor, type Command } from '../src/engine';
import { benchGame, emptyBench, modelBench } from '../src/game/bench';
import { BOARDS, loadBoard, saveBoard } from '../src/game/board';
import { framesFor, THEIR_CARD } from '../src/game/playback';
import { ACTED_OUT, HITS_AFTER, modelPace } from '../src/game/staging';
import { currentBoard, paceFor } from '../src/ui/battle/currentBoard';
import type { Kit } from '../src/ui/battle/models/kit';
import { outlineOf, STYLES } from '../src/ui/battle/models/looks';
import { makeBase, makeModel, makePlates, makeSandbags, modelKey, MODELS, type Nation } from '../src/ui/battle/models/units';
import { actWith } from './fixture';

const nations = Object.keys(content.leaders) as Nation[];
const units = Object.values(content.cards).filter((c) => c.kind === 'unit');
const looks = Object.entries(STYLES).map(([look, make]) => [look, make()] as const);

/** Every corner of a model's shapes, with its moving parts where they belong. */
const corners = (kit: Kit): number[][] =>
  [{ kit, x: 0, y: 0, z: 0 }, ...kit.moving.map(({ kit, pivot: { x, y, z } }) => ({ kit, x, y, z }))].flatMap(({ kit, x, y, z }) =>
    kit.shapes.flatMap(({ geometry }) => {
      const at = geometry.getAttribute('position');
      return Array.from({ length: at.count }, (_, i) => [at.getX(i) + x, at.getY(i) + y, at.getZ(i) + z]);
    }),
  );

describe('models', () => {
  it('has one for every unit in the game', () => {
    for (const card of units) expect(MODELS, card.name).toContain(modelKey(card.id, card.type));
    for (const own of MODELS.slice(5)) expect(content.cards[own], `${own} is a card`).toMatchObject({ kind: 'unit' });
  });

  it.each(MODELS)('builds a sound %s for every leader', (key) => {
    for (const nation of nations) {
      const { kit, height } = makeModel(key, nation);
      const all = corners(kit);
      expect(all.flat().every(Number.isFinite)).toBe(true);
      const reach = Math.max(...all.map(([x, , z]) => Math.hypot(x, z)));
      const [low, high] = [Math.min(...all.map(([, y]) => y)), Math.max(...all.map(([, y]) => y))];
      // Large enough to make out, and not so large that it covers its neighbours or sinks into its base.
      expect(reach).toBeGreaterThan(0.6);
      expect(reach).toBeLessThan(1.75);
      expect(low + height).toBeGreaterThan(-0.05);
      expect(high + height).toBeLessThan(1.6);
      expect(all.length / 3, 'triangles').toBeLessThan(4000);
      expect([...kit.muzzles, ...kit.moving.flatMap((m) => m.kit.muzzles)].length, 'places to fire from').toBeGreaterThan(0);
    }
  });

  it.each(looks)('has a colour for everything in the look "%s"', (_, style) => {
    for (const nation of nations) {
      const kits = [...MODELS.map((key) => makeModel(key, nation).kit), makeBase('air'), makeBase('naval'), makeBase('tank'), makeSandbags(), makePlates()];
      for (const kit of kits.flatMap((k) => [k, ...k.moving.map((m) => m.kit)])) {
        const shape = kit.build(style.colours(nation));
        const count = shape.getAttribute('position').count;
        for (const name of ['normal', 'color', 'second']) {
          expect(shape.getAttribute(name).count, name).toBe(count);
          expect(Array.from(shape.getAttribute(name).array).every(Number.isFinite), name).toBe(true);
        }
        if (style.outline) expect(Array.from(outlineOf(kit)?.getAttribute('position').array ?? []).every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('puts every model on the table of the test bench', () => {
    const { you, enemy } = modelBench();
    const seen = new Set([...you.units, ...enemy.units].map(({ card }) => card).concat(you.hand, enemy.hand).flatMap((id) => { const card = content.cards[id]; return card.kind === 'unit' ? [modelKey(id, card.type)] : []; }));
    expect([...seen].sort()).toEqual([...MODELS].sort());
  });
});

describe('the time models take', () => {
  /** The frames of one step on the bench, with models and without. */
  function both(seat: 0 | 1, command: Command, mine: string[], hand: string[] = []) {
    const empty = emptyBench();
    const side = { units: mine.map((card) => ({ card })), hand };
    const state = benchGame({ ...empty, you: { ...empty.you, ...(seat === 0 ? side : { units: [{ card: 'heavy-tank' }] }) }, enemy: { ...empty.enemy, ...(seat === 1 ? side : { units: [{ card: 'heavy-tank' }] }) } }, content);
    state.active = seat;
    const step = actWith(content, state, seat, command);
    const [from, to, events] = [viewFor(state, 0), viewFor(step.state, 0), eventsFor(step.events, 0)];
    return { flat: framesFor(from, to, events), models: framesFor(from, to, events, modelPace) };
  }

  it.each([['rifle-squad', 'infantry'], ['light-tank', 'tank'], ['field-gun', 'artillery'], ['fighter-patrol', 'air'], ['destroyer', 'naval']] as const)('waits for the shot of a %s', (card, type) => {
    const { flat, models } = both(0, { type: 'attack', unit: 'u1', target: 'u2' }, [card]);
    const long = (frames: typeof flat) => frames.find((f) => f.events[0].type === 'attacked')!.ms;
    expect(long(models)).toBe(HITS_AFTER[type]);
    expect(long(models)).toBeGreaterThan(long(flat));
    expect(models.map((f) => f.events)).toEqual(flat.map((f) => f.events));
  });

  it('lets the aircraft of an Air Strike fly in before it hits, whoever plays it', () => {
    const play: Command = { type: 'play', card: 'c100', target: 'u1' };
    const mine = both(0, play, [], ['air-strike']);
    expect(mine.flat[0].events[0].type).toBe('damaged');
    expect(mine.models[0]).toMatchObject({ events: [{ type: 'cardPlayed' }], ms: ACTED_OUT['air-strike'] });
    const theirs = both(1, play, [], ['air-strike']);
    expect(theirs.models[0].ms).toBe(Math.max(THEIR_CARD, ACTED_OUT['air-strike']!));
  });

  it('takes no longer over cards that nothing is shown for', () => {
    const { flat, models } = both(0, { type: 'play', card: 'c100', target: 'u1' }, [], ['strafing-run']);
    expect(models[0]).toEqual(flat[0]);
  });
});

describe('the choice of board', () => {
  const store = (kept: Record<string, string> = {}) => ({ getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => void (kept[k] = v), removeItem: (k: string) => void delete kept[k] });

  it('is flat until something else is chosen, and is kept', () => {
    const storage = store();
    expect(loadBoard(storage)).toBe('flat');
    for (const board of BOARDS) {
      saveBoard(board, storage);
      expect(loadBoard(storage)).toBe(board);
    }
  });

  it('is flat when what was kept is not a board, or nothing can be kept', () => {
    expect(loadBoard(store({ 'warstory.board': 'hologram' }))).toBe('flat');
    expect(loadBoard(null)).toBe('flat');
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => {} };
    expect(loadBoard(broken)).toBe('flat');
    expect(() => saveBoard('poster', broken)).not.toThrow();
  });

  it('is always flat for people who turn motion off', () => {
    vi.stubGlobal('localStorage', store({ 'warstory.board': 'painted' }));
    expect([currentBoard(), paceFor('normal'), paceFor('instant')]).toEqual(['painted', 'models', 'instant']);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect([currentBoard(), paceFor('normal')]).toEqual(['flat', 'normal']);
    vi.unstubAllGlobals();
  });
});
