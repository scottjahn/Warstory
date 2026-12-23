import { describe, expect, it } from 'vitest';
import { imagine, preview, viewFor, type Change } from '../src/engine';
import { fixture, table } from './fixture';

const see = (...sides: Parameters<typeof table>) => viewFor(table(...sides), 0);

const change = (what: Partial<Change>): Change => ({ damage: 0, restored: 0, destroyed: false, blocked: false, suppressed: false, weakened: 0, ...what });

describe('a preview', () => {
  it('shows the damage each way, and who falls', () => {
    const outcome = preview(see({ units: ['grunt'] }, { units: ['giant'] }), { type: 'attack', unit: 'a1', target: 'b1' }, fixture);
    expect(outcome).toEqual({ changes: { b1: change({ damage: 2 }), a1: change({ damage: 6, destroyed: true }) }, wins: false, random: false });
  });

  it('shows a winning blow', () => {
    expect(preview(see({ units: ['giant'] }, { life: 6 }), { type: 'attack', unit: 'a1', target: 'leader1' }, fixture)?.wins).toBe(true);
  });

  it('covers operations, and every unit they touch', () => {
    const outcome = preview(see({ hand: ['sweep'] }, { units: ['grunt', 'raider'] }), { type: 'play', card: 'h1' }, fixture);
    expect(outcome?.changes).toEqual({ b1: change({ damage: 2 }), b2: change({ damage: 2, destroyed: true }) });
  });

  it('shows Dug In stopping a hit, Suppress, and a unit destroyed outright', () => {
    const play = { type: 'play', card: 'h1' } as const;
    expect(preview(see({ hand: ['strike'] }, { units: ['digger'] }), { ...play, target: 'b1' }, fixture)?.changes).toEqual({ b1: change({ blocked: true }) });
    expect(preview(see({ hand: ['pin'] }, { units: ['grunt'] }), { ...play, target: 'b1' }, fixture)?.changes).toEqual({ b1: change({ suppressed: true }) });
    expect(preview(see({ hand: ['demolish'] }, { units: ['grunt'] }), { ...play, target: 'b1' }, fixture)?.changes).toEqual({ b1: change({ destroyed: true }) });
  });

  it('shows Strength lost for a while, and damage to a unit and the leader together', () => {
    const play = { type: 'play', card: 'h1', target: 'b1' } as const;
    expect(preview(see({ hand: ['chill'] }, { units: ['grunt'] }), play, fixture)?.changes).toEqual({ b1: change({ weakened: 2 }) });
    expect(preview(see({ hand: ['chill'] }, { units: ['heir'] }), play, fixture)?.changes, 'it has only 1 to lose').toEqual({ b1: change({ weakened: 1 }) });
    expect(preview(see({ hand: ['raid'] }, { units: ['giant'] }), play, fixture)?.changes).toEqual({ b1: change({ damage: 3 }), leader1: change({ damage: 3 }) });
  });

  it('never guesses what chance will pick', () => {
    const play = { type: 'play', card: 'h1' } as const;
    expect(preview(see({ hand: ['pin-two'] }, { units: ['grunt', 'grunt', 'grunt'] }), play, fixture)).toEqual({ changes: {}, wins: false, random: true });
    // With only two to pick from there is nothing left to chance.
    expect(preview(see({ hand: ['pin-two'] }, { units: ['grunt', 'grunt'] }), play, fixture)).toMatchObject({ changes: { b1: { suppressed: true }, b2: { suppressed: true } }, random: false });
  });

  it('is null for a command that is not legal', () => {
    expect(preview(see({ units: ['grunt'] }, { units: ['wall'] }), { type: 'attack', unit: 'a1', target: 'leader1' }, fixture)).toBeNull();
  });

  it('works when it would draw a card nobody has seen', () => {
    expect(preview(see({ hand: ['study'] }), { type: 'play', card: 'h1' }, fixture)).toEqual({ changes: {}, wins: false, random: false });
  });

  it('imagines a game that looks the same to the player', () => {
    for (const seat of [0, 1] as const) {
      const view = viewFor(table({ hand: ['study', 'grunt'], units: ['wall'] }, { hand: ['grunt'], units: ['raider'] }), seat);
      expect(viewFor(imagine(view), seat)).toEqual(view);
    }
  });
});
