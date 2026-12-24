import { describe, expect, it } from 'vitest';
import { content } from '../src/content';
import { viewFor, type GameEvent, type PlayerView } from '../src/engine';
import { benchGame, emptyBench } from '../src/game/bench';
import { readSettings, saveSettings, SETTINGS_KEY } from '../src/game/settings';
import { attackOf, HITS_AFTER, SCENES } from '../src/game/staging';
import { ATTACKS, cuesFor, SCENE_SOUNDS, shakes } from '../src/ui/sound/cues';
import { lengthOf, notesOf, SCORES } from '../src/ui/sound/music';
import { Desk, SOUNDS, type Recipe } from '../src/ui/sound/recipes';

const board = (yours: string[], theirs: string[]): PlayerView => {
  const setup = emptyBench();
  setup.you.units = yours.map((card) => ({ card }));
  setup.enemy.units = theirs.map((card) => ({ card }));
  return viewFor(benchGame(setup, content), 0);
};
const names = (events: GameEvent[], view: PlayerView, coming: GameEvent[] = [], modelled = true) => cuesFor(events, coming, view, modelled).map((c) => c.sound);

describe('which sound goes with what', () => {
  it('every unit is heard when it arrives, attacks and falls', () => {
    for (const card of Object.values(content.cards)) {
      if (card.kind !== 'unit') continue;
      const view = board([card.id], ['rifle-squad']);
      const [me, them] = [view.you.units[0].id, view.opponent.units[0].id];
      const attacks = cuesFor([{ type: 'attacked', seat: 0, unit: me, target: them }], [], view, true);
      expect(attacks.length, card.name).toBeGreaterThan(0);
      for (const { at } of attacks) expect(at, card.name).toBeLessThanOrEqual(HITS_AFTER[attackOf(card.id)]);
      expect(names([{ type: 'unitDeployed', seat: 0, unit: 'x', card: card.id, slot: 0 }], view), card.name).toHaveLength(1);
      expect(names([{ type: 'unitDestroyed', seat: 0, unit: me, card: card.id }], view), card.name).toHaveLength(1);
    }
  });

  it('every operation and Directive is heard before it takes effect', () => {
    for (const [name, parts] of Object.entries(SCENE_SOUNDS)) {
      expect(parts.length, name).toBeGreaterThan(0);
      for (const [, at] of parts) expect(at, name).toBeLessThanOrEqual(1);
    }
    expect(Object.keys(SCENE_SOUNDS).sort()).toEqual(Object.keys(SCENES).sort());
    expect(Object.keys(ATTACKS).sort()).toEqual(Object.keys(HITS_AFTER).sort());
  });

  it('a torpedo boat fires its guns at anything that is not a ship', () => {
    const view = board(['torpedo-boat'], ['rifle-squad', 'torpedo-boat']);
    const at = (n: number): GameEvent[] => [{ type: 'attacked', seat: 0, unit: view.you.units[0].id, target: view.opponent.units[n].id }];
    expect(names(at(0), view)).toContain('salvo');
    expect(names(at(1), view)).toContain('torpedo');
  });

  it('a big hit is a bigger bang, and many at once are one sound', () => {
    const view = board(['rifle-squad', 'rifle-squad'], []);
    const [a, b] = view.you.units.map((u) => u.id);
    const hit = (target: string, amount: number): GameEvent => ({ type: 'damaged', target, amount, cause: 'effect' });
    expect(names([hit(a, 1)], view)).toEqual(['hit']);
    expect(names([hit(a, 4)], view)).toEqual(['blast']);
    expect(names([hit(a, 7)], view)).toEqual(['bigBlast']);
    const both = cuesFor([hit(a, 1), hit(b, 1)], [], view, true);
    expect(both).toHaveLength(1);
    expect(both[0].loud).toBeGreaterThan(1);
  });

  it('nothing is heard that the player may not know', () => {
    const view = board([], []);
    expect(names([{ type: 'cardDrawn', seat: 1, card: null }], view)).toEqual([]);
    expect(names([{ type: 'cardDrawn', seat: 0, card: { id: 'x', card: 'rifle-squad' } }], view)).toEqual(['draw']);
  });

  it('shakes the phone only when its owner is hit', () => {
    const view = board([], []);
    const hit = (target: string, amount: number): GameEvent[] => [{ type: 'damaged', target, amount, cause: 'attack' }];
    expect(shakes(hit('leader1', 5), view)).toBe(0);
    expect(shakes(hit('leader0', 2), view)).toBeGreaterThan(0);
    expect(shakes(hit('leader0', 9), view)).toBeGreaterThan(shakes(hit('leader0', 2), view));
  });
});

/** Stands in for the browser's sound: it only remembers when things stop, and refuses what a browser would. */
function deaf() {
  const stops: number[] = [];
  const param = () => {
    const good = (value: number, at: number) => {
      if (!(value > 0) || !(at >= 0)) throw new Error(`No browser can go to ${value} at ${at}`);
    };
    return { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime: good };
  };
  const node = () => ({ gain: param(), frequency: param(), detune: param(), Q: param(), type: '', connect: (to: unknown) => to, start() {}, stop: (at: number) => stops.push(at) });
  const audio = { sampleRate: 100, createGain: node, createOscillator: node, createBufferSource: node, createBiquadFilter: node, createBuffer: (_: number, length: number) => ({ getChannelData: () => new Float32Array(length) }) };
  return { audio: audio as unknown as BaseAudioContext, stops };
}

describe('the sounds themselves', () => {
  it('are as long as they say', () => {
    for (const [name, sound] of Object.entries(SOUNDS) as [string, Recipe][]) {
      const { audio, stops } = deaf();
      sound.make(new Desk(audio, audio.createGain()));
      expect(stops.length, name).toBeGreaterThan(0);
      // The very end of an echo may be cut, but not what is still loud.
      expect(Math.max(...stops), name).toBeLessThanOrEqual(sound.lasts * 1.15);
      expect(sound.peak ?? 0, name).toBeLessThanOrEqual(sound.lasts);
    }
  });

  it('and the music fits its bars', () => {
    for (const score of Object.values(SCORES)) {
      const { audio } = deaf();
      const notes = notesOf(score);
      expect(notes.length).toBeGreaterThan(100);
      for (const note of notes) {
        expect(note.at).toBeLessThan(lengthOf(score));
        note.play(new Desk(audio, audio.createGain()), note.at);
      }
    }
  });
});

describe('settings', () => {
  it('come back as they were kept', () => {
    const kept = new Map<string, string>();
    const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: () => {} };
    const mine = { sound: 0, music: 10, vibrate: false, motion: 'less' as const };
    expect(saveSettings(mine, storage)).toBe(true);
    expect(readSettings(kept.get(SETTINGS_KEY)!)).toEqual(mine);
    expect(saveSettings(mine, null)).toBe(false);
  });
  it('are as usual wherever something is missing or wrong', () => {
    const usual = readSettings(null);
    for (const text of ['', '{', 'null', '7', '"x"', '{"sound":99,"music":-1,"vibrate":"no","motion":"wild"}']) expect(readSettings(text), text).toEqual(usual);
    expect(readSettings('{"sound":3}')).toEqual({ ...usual, sound: 3 });
  });
});
