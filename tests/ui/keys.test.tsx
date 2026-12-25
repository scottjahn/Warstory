// @vitest-environment jsdom
/** Playing with a keyboard alone, and what someone hears who cannot see the screen. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { content } from '../../src/content';
import { benchGame } from '../../src/game/bench';
import { saveBattle } from '../../src/game/saves';
import { App } from '../../src/ui/App';
import { cardInWords } from '../../src/ui/battle/cards';

const on = () => document.activeElement as HTMLElement;
const name = () => on().getAttribute('aria-label') ?? on().textContent;
/** A key goes to whatever has the focus. Enter on a button is a click, which the test page does not do by itself. */
function key(which: string, more = {}): void {
  const at = on();
  if (fireEvent.keyDown(at, { key: which, ...more }) && which === 'Enter' && at instanceof HTMLButtonElement) fireEvent.click(at);
}
const button = (pattern: RegExp) => screen.getAllByRole('button', { name: pattern })[0];

beforeEach(() => localStorage.clear());
afterEach(cleanup);

/** A battle on the player's turn, opened from the main menu. */
function battle(set: { hand?: string[]; mine?: string[]; theirs?: string[] }): void {
  const units = (cards: string[] = []) => cards.map((card) => ({ card }));
  const state = benchGame({ you: { leader: 'churchill', life: 30, supply: 9, hand: set.hand ?? [], units: units(set.mine) }, enemy: { leader: 'rommel', life: 30, supply: 9, hand: [], units: units(set.theirs) }, enemyPlays: false }, content);
  saveBattle({ state, log: ['# Turn 9: Churchill'], human: 0, level: 'easy' }, localStorage);
  render(<App pace="instant" seed={() => 1} />);
  fireEvent.click(button(/^Carry on your battle/));
}

describe('playing with a keyboard', () => {
  it('goes along a row with the left and right arrows, and between the rows with up and down', () => {
    battle({ hand: ['rifle-squad', 'light-tank'], mine: ['medium-tank'], theirs: ['rifle-squad', 'field-gun'] });
    act(() => button(/^Rifle Squad, costs/).focus());
    key('ArrowRight');
    expect(name()).toMatch(/^Light Tank, costs/);
    key('ArrowRight');
    expect(name(), 'the row ends here').toMatch(/^Light Tank, costs/);
    key('ArrowUp');
    expect(name()).toMatch(/^(Directive|You)/);
    key('ArrowUp');
    expect(name()).toMatch(/^Your Medium Tank/);
    key('ArrowUp');
    expect(name()).toBe('End turn');
    key('ArrowUp');
    expect(name()).toMatch(/^Enemy /);
  });

  it('goes on to Play once a card is picked up, and to its neighbour once it is played', () => {
    battle({ hand: ['home-guard', 'light-tank'] });
    act(() => button(/^Home Guard, costs/).focus());
    key('Enter');
    expect(name()).toBe('Play');
    expect(document.getElementById(on().getAttribute('aria-describedby')!)?.textContent).toMatch(/^Guard/);
    key('Enter');
    expect(button(/^Your Home Guard/)).toBeTruthy();
    // Never on End turn: a second Enter would end it.
    expect(on().closest('.desk') ?? on().closest('.hand')).toBeTruthy();
    expect(name()).not.toBe('End turn');
  });

  it('goes on to the first target, and Escape goes back to what was picked up', () => {
    battle({ mine: ['medium-tank'], theirs: ['rifle-squad', 'field-gun'] });
    act(() => button(/^Your Medium Tank/).focus());
    key('Enter');
    expect(name()).toMatch(/^Target Enemy/);
    key('Escape');
    expect(name()).toMatch(/^Your Medium Tank/);
    expect(on().getAttribute('aria-pressed')).toBe('false');
  });

  it('leaves the focus alone for someone who taps', () => {
    battle({ hand: ['rifle-squad'] });
    const card = button(/^Rifle Squad, costs/);
    act(() => card.focus());
    fireEvent.pointerDown(card);
    fireEvent.click(card);
    expect(on()).toBe(card);
  });

  it('stays inside a dialog until that is closed', () => {
    battle({ hand: ['rifle-squad'] });
    const menu = button(/^Battle log and menu/);
    act(() => menu.focus());
    key('Enter');
    const dialog = screen.getByRole('dialog', { name: 'Battle log' });
    const stops = [...dialog.querySelectorAll<HTMLElement>('button:not(:disabled)')];
    act(() => stops.at(-1)!.focus());
    key('Tab');
    expect(on()).toBe(stops[0]);
    key('Tab', { shiftKey: true });
    expect(on()).toBe(stops.at(-1));
    key('Escape');
    expect(on()).toBe(menu);
  });
});

describe('what is said', () => {
  it('reads out every new line of the log', () => {
    battle({ hand: ['rifle-squad'] });
    const log = screen.getByRole('log');
    fireEvent.click(button(/^Rifle Squad, costs/));
    fireEvent.click(button(/^Play$/));
    expect(log.textContent).toContain('Rifle Squad');
    expect(log.textContent).not.toContain('#');
  });

  it('says all that is on an opening card', () => {
    expect(cardInWords(content.cards['matilda-ii'])).toBe('Matilda II, costs 4, Tank, 2 Strength, 5 Toughness. Guard. Armor 1.');
    expect(cardInWords(content.cards['direct-hit'])).toBe('Direct Hit, costs 5, Operation. Destroy an enemy unit.');
  });

  it('moves to the heading of a screen that opens, and names the window after it', () => {
    render(<App pace="instant" seed={() => 1} />);
    expect(document.title).toBe('Warstory');
    fireEvent.click(button(/^Leader and decks/));
    expect(on().tagName).toBe('H1');
    expect(document.title).toBe('Winston Churchill · Warstory');
  });
});
