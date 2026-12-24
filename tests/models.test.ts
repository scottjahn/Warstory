/** The models on the board, as far as they can be checked without a screen to draw them on. */
import { describe, expect, it, vi } from 'vitest';
import { content } from '../src/content';
import { eventsFor, viewFor, type Command, type GameEvent } from '../src/engine';
import { benchGame, emptyBench, showcases } from '../src/game/bench';
import { loadBoard, saveBoard } from '../src/game/board';
import { framesFor, THEIR_CARD } from '../src/game/playback';
import { attackOf, HITS_AFTER, modelPace, reached, SCENES } from '../src/game/staging';
import { boardTiming, chooseBoard, currentBoard, withoutModels } from '../src/ui/battle/currentBoard';
import type { Kit } from '../src/ui/battle/models/kit';
import { coloursOf, outlineOf } from '../src/ui/battle/models/looks';
import { PROPS } from '../src/ui/battle/models/props';
import { makeBase, makeModel, makePlates, makeSandbags, modelKey, MODELS, type Nation } from '../src/ui/battle/models/units';
import { actWith } from './fixture';

const nations = Object.keys(content.leaders) as Nation[];
const units = Object.values(content.cards).filter((c) => c.kind === 'unit');

/** Every corner of a model's shapes, with its moving parts where they belong. */
const corners = (kit: Kit): number[][] =>
  [{ kit, x: 0, y: 0, z: 0 }, ...kit.moving.map(({ kit, pivot: { x, y, z } }) => ({ kit, x, y, z }))].flatMap(({ kit, x, y, z }) =>
    kit.shapes.flatMap(({ geometry }) => {
      const at = geometry.getAttribute('position');
      return Array.from({ length: at.count }, (_, i) => [at.getX(i) + x, at.getY(i) + y, at.getZ(i) + z]);
    }),
  );

describe('models', () => {
  it('has one of its own for every unit in the game, and none besides', () => {
    expect(units.map((card) => modelKey(card.id, card.type)).sort()).toEqual([...MODELS].sort());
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
      expect(low + height).toBeGreaterThan(-0.1);
      expect(high + height).toBeLessThan(1.6);
      expect(all.length / 3, 'triangles').toBeLessThan(4000);
      expect([...kit.muzzles, ...kit.moving.flatMap((m) => m.kit.muzzles)].length, 'places to fire from').toBeGreaterThan(0);
    }
  });

  it('has a colour for everything', () => {
    for (const nation of nations) {
      const kits = [...[...MODELS, ...Object.keys(PROPS)].map((key) => makeModel(key, nation).kit), makeBase('air'), makeBase('naval'), makeBase('tank'), makeSandbags(), makePlates()];
      for (const kit of kits.flatMap((k) => [k, ...k.moving.map((m) => m.kit)])) {
        const shape = kit.build(coloursOf(nation));
        const count = shape.getAttribute('position').count;
        for (const name of ['normal', 'color']) {
          expect(shape.getAttribute(name).count, name).toBe(count);
          expect(Array.from(shape.getAttribute(name).array).every(Number.isFinite), name).toBe(true);
        }
        expect(Array.from(outlineOf(kit)?.getAttribute('position').array ?? []).every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('can all be seen on the test bench, with every operation', () => {
    const seen = showcases().flatMap(({ setup: { you, enemy } }) => [...you.units, ...enemy.units].map(({ card }) => card).concat(you.hand, enemy.hand));
    // Two units are only ever brought by other cards, which are there.
    expect(new Set([...seen, 'conscript', 'gi-squad'])).toEqual(new Set(Object.keys(content.cards)));
    for (const { setup: { you, enemy } } of showcases()) {
      expect(Math.max(you.units.length, enemy.units.length)).toBeLessThanOrEqual(content.rules.boardLimit);
      expect(you.hand.length).toBeLessThanOrEqual(content.rules.handLimit);
    }
  });
});

describe('what is shown for a card', () => {
  it('is a scene for every operation and every Directive, and for nothing else', () => {
    const operations = Object.values(content.cards).filter((c) => c.kind !== 'unit').map((c) => c.id);
    expect(Object.keys(SCENES).sort()).toEqual([...operations, ...nations].sort());
  });

  it('is an attack that suits the unit', () => {
    const by = (id: string) => attackOf(id);
    expect(['rifle-squad', 'tiger-i', 'field-gun', 'spitfire-squadron', 'hms-warspite'].map(by)).toEqual(['charge', 'cannon', 'howitzer', 'dive', 'broadside']);
    expect(['machine-gun-nest', 'simo-hayha', 'katyusha-battery', 'submarine-i-19', 'carrier-akagi', 'stuka', 'lancaster-bomber'].map(by)).toEqual(['burst', 'snipe', 'rockets', 'torpedoes', 'launch', 'diveBomb', 'bombs']);
    // No way of attacking is there for nobody.
    expect(new Set(units.map((c) => by(c.id)))).toEqual(new Set(Object.keys(HITS_AFTER)));
  });

  it('knows whom a card reaches, up to the next thing that happens', () => {
    const events: GameEvent[] = [
      { type: 'damaged', target: 'u3', amount: 2, cause: 'effect' },
      { type: 'suppressed', unit: 'u4', turn: 3 },
      { type: 'restored', target: 'leader0', amount: 1 },
      { type: 'buffed', unit: 'u5', strength: 1, toughness: 0, keywords: [], lasts: 'forGood' },
      { type: 'abilityUsed', seat: 0, unit: 'u6', card: 'partisans', when: 'lastStand' },
      { type: 'damaged', target: 'u7', amount: 1, cause: 'effect' },
    ];
    expect(reached(events)).toEqual({ all: ['u3', 'u4', 'leader0', 'u5'], hurt: ['u3', 'u4'] });
    expect(reached(events.slice(5))).toEqual({ all: ['u7'], hurt: ['u7'] });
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

  it.each(['rifle-squad', 'light-tank', 'field-gun', 'fighter-patrol', 'destroyer', 'katyusha-battery', 'uss-enterprise'])('waits for the shot of a %s', (card) => {
    const { flat, models } = both(0, { type: 'attack', unit: 'u1', target: 'u2' }, [card]);
    const long = (frames: typeof flat) => frames.find((f) => f.events[0].type === 'attacked')!.ms;
    expect(long(models)).toBe(HITS_AFTER[attackOf(card)]);
    expect(long(models)).toBeGreaterThan(long(flat));
    expect(models.map((f) => f.events)).toEqual(flat.map((f) => f.events));
  });

  it('lets the aircraft of an Air Strike fly in before it hits, whoever plays it', () => {
    const play: Command = { type: 'play', card: 'c100', target: 'u1' };
    const mine = both(0, play, [], ['air-strike']);
    expect(mine.flat[0].events[0].type).toBe('damaged');
    expect(mine.models[0]).toMatchObject({ events: [{ type: 'cardPlayed' }], ms: SCENES['air-strike'] });
    // The bombs have to know where to fall before they hit.
    expect(mine.models[0].coming).toMatchObject([{ type: 'damaged', target: 'u1' }]);
    const theirs = both(1, play, [], ['air-strike']);
    expect(theirs.models[0].ms).toBe(Math.max(THEIR_CARD, SCENES['air-strike']));
  });

  it('waits for a unit that fires on arriving, but not for one that only draws a card', () => {
    const fires = both(0, { type: 'play', card: 'c100', slot: 0 }, [], ['katyusha-battery']);
    expect(fires.models.find((f) => f.events[0].type === 'abilityUsed')?.ms).toBe(HITS_AFTER.rockets);
    const draws = both(0, { type: 'play', card: 'c100', slot: 0 }, [], ['quartermaster']);
    expect(draws.models.map((f) => f.events[0].type)).toEqual(['unitDeployed', 'cardDrawn']);
  });
});

describe('the choice of board', () => {
  const store = (kept: Record<string, string> = {}) => ({ getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => void (kept[k] = v), removeItem: (k: string) => void delete kept[k] });

  it('has models until the flat one is chosen, and that is kept', () => {
    const storage = store();
    expect(loadBoard(storage)).toBe('models');
    for (const board of ['flat', 'models'] as const) {
      saveBoard(board, storage);
      expect(loadBoard(storage)).toBe(board);
    }
  });

  it('has models for whoever chose one of the three looks before, or can keep nothing', () => {
    for (const old of ['poster', 'painted', 'pieces', 'hologram']) expect(loadBoard(store({ 'warstory.board': old }))).toBe('models');
    expect(loadBoard(null)).toBe('models');
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => {} };
    expect(loadBoard(broken)).toBe('models');
    expect(() => saveBoard('flat', broken)).not.toThrow();
  });

  it('is always flat for people who turn motion off, and nobody waits for models that are not there', () => {
    vi.stubGlobal('localStorage', store());
    const { view, events } = (() => {
      const empty = emptyBench();
      const state = benchGame({ ...empty, you: { ...empty.you, units: [{ card: 'tiger-i' }] } }, content);
      const step = actWith(content, state, 0, { type: 'attack', unit: 'u1', target: 'leader1' });
      return { view: viewFor(state, 0), events: eventsFor(step.events, 0) };
    })();
    const now = () => [currentBoard(), boardTiming(events[0], view, events.slice(1))];
    expect(now()).toEqual(['models', HITS_AFTER.cannon]);
    withoutModels();
    expect(now()).toEqual(['flat', undefined]);
    // Asking for them again is worth another try.
    chooseBoard('models');
    expect(now()).toEqual(['models', HITS_AFTER.cannon]);
    chooseBoard('flat');
    expect(now()).toEqual(['flat', undefined]);
    chooseBoard('models');
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect(now()).toEqual(['flat', undefined]);
    vi.unstubAllGlobals();
  });
});
