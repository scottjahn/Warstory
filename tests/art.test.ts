/** The pictures on the cards: that each card has one, and that what `npm run art` draws can be drawn. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUSTS } from '../art/leaders';
import { portrait, SCENES } from '../art/pictures';
import { THINGS } from '../art/things';
import { content } from '../src/content';
import type { Nation } from '../src/ui/battle/models/marks';
import { PROPS } from '../src/ui/battle/models/props';

const cards = Object.values(content.cards);
const nations = [...Object.keys(content.leaders), 'neutral'] as Nation[];

describe('pictures', () => {
  it('has one for every card and leader, and none besides', () => {
    const names = [...cards.map((card) => card.id), ...Object.keys(content.leaders).map((id) => `leader-${id}`)];
    expect(readdirSync('public/art').sort()).toEqual(names.map((name) => `${name}.webp`).sort());
    expect(Object.keys(BUSTS).sort()).toEqual(Object.keys(content.leaders).sort());
  });

  it('is small enough to fetch on a phone', () => {
    const sizes = readdirSync('public/art').map((file) => statSync(`public/art/${file}`).size);
    expect(Math.max(...sizes)).toBeLessThan(40_000);
    expect(sizes.reduce((sum, size) => sum + size)).toBeLessThan(1_600_000);
  });

  it('has a scene for every operation, with things that exist', () => {
    expect(Object.keys(SCENES).sort()).toEqual(cards.filter((card) => card.kind !== 'unit').map((card) => card.id).sort());
    const units = cards.flatMap((card) => (card.kind === 'unit' ? [card] : []));
    const known = new Set([...units.map((card) => card.id), ...Object.keys(PROPS), ...Object.keys(THINGS)]);
    for (const picture of [...Object.values(SCENES), ...units.map((card) => portrait(card.id, card.type, card.pool))]) {
      expect(picture.actors.length).toBeGreaterThan(0);
      for (const { model } of picture.actors) expect(known, model).toContain(model);
    }
  });

  it.each(Object.keys(THINGS))('builds a sound %s for every side', (name) => {
    for (const nation of nations) {
      const { kit } = THINGS[name]!(nation);
      expect(kit.shapes.length).toBeGreaterThan(0);
      for (const { geometry } of kit.shapes) expect(Array.from(geometry.getAttribute('position').array).every(Number.isFinite)).toBe(true);
    }
  });

  it('has a table of their own for every leader', () => {
    const css = readFileSync('src/ui/battle/tables.css', 'utf8');
    for (const id of Object.keys(content.leaders)) expect(css).toContain(`.you-${id} .mine,\n.against-${id} .theirs {`);
  });
});
