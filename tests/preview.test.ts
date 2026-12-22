import { describe, expect, it } from 'vitest';
import { imagine, preview, viewFor } from '../src/engine';
import { fixture, table } from './fixture';

const see = (...sides: Parameters<typeof table>) => viewFor(table(...sides), 0);

describe('a preview', () => {
  it('shows the damage each way, and who falls', () => {
    const outcome = preview(see({ units: ['grunt'] }, { units: ['giant'] }), { type: 'attack', unit: 'a1', target: 'b1' }, fixture);
    expect(outcome).toEqual({ changes: { b1: { damage: 2, restored: 0, destroyed: false }, a1: { damage: 6, restored: 0, destroyed: true } }, wins: false });
  });

  it('shows a winning blow', () => {
    expect(preview(see({ units: ['giant'] }, { life: 6 }), { type: 'attack', unit: 'a1', target: 'leader1' }, fixture)?.wins).toBe(true);
  });

  it('covers operations, and every unit they touch', () => {
    const outcome = preview(see({ hand: ['sweep'] }, { units: ['grunt', 'raider'] }), { type: 'play', card: 'h1' }, fixture);
    expect(outcome?.changes).toEqual({ b1: { damage: 2, restored: 0, destroyed: false }, b2: { damage: 2, restored: 0, destroyed: true } });
  });

  it('is null for a command that is not legal', () => {
    expect(preview(see({ units: ['grunt'] }, { units: ['wall'] }), { type: 'attack', unit: 'a1', target: 'leader1' }, fixture)).toBeNull();
  });

  it('works when it would draw a card nobody has seen', () => {
    expect(preview(see({ hand: ['study'] }), { type: 'play', card: 'h1' }, fixture)).toEqual({ changes: {}, wins: false });
  });

  it('imagines a game that looks the same to the player', () => {
    for (const seat of [0, 1] as const) {
      const view = viewFor(table({ hand: ['study', 'grunt'], units: ['wall'] }, { hand: ['grunt'], units: ['raider'] }), seat);
      expect(viewFor(imagine(view), seat)).toEqual(view);
    }
  });
});
