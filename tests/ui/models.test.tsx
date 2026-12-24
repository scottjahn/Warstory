// @vitest-environment jsdom
/** The battle screen with models. The board itself is a stand-in, because there is nothing here that can draw. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { content } from '../../src/content';
import type { GameEvent } from '../../src/engine';
import { benchGame, emptyBench, type BenchUnit } from '../../src/game/bench';
import { saveBattle } from '../../src/game/saves';
import { App } from '../../src/ui/App';
import { chooseBoard } from '../../src/ui/battle/currentBoard';
import type { BoardUnit } from '../../src/ui/battle/models/world';

const board = vi.hoisted(() => ({ works: true, open: 0, units: [] as unknown[], events: [] as unknown[], coming: [] as unknown[], nations: null as unknown }));
vi.mock('../../src/ui/battle/models/board', () => ({
  openBoard: (_battle: HTMLElement, holder: HTMLElement, nations: unknown) => {
    if (!board.works) throw new Error('This device cannot draw models');
    board.open++;
    board.nations = nations;
    holder.append(document.createElement('canvas'));
    return {
      sync: (units: unknown[]) => void (board.units = units),
      play: (events: unknown[], coming: unknown[]) => void (board.events.push(...events), (board.coming = events.length > 0 ? coming : board.coming)),
      close: () => { board.open--; holder.replaceChildren(); },
    };
  },
}));
const shown = () => board.units as BoardUnit[];
const played = () => (board.events as GameEvent[]).map((e) => e.type);
const battle = () => document.querySelector('.battle')!;

function carryOn(mine: BenchUnit[], theirs: BenchUnit[], hand: string[] = []): void {
  const empty = emptyBench();
  const state = benchGame({ ...empty, you: { ...empty.you, units: mine, hand }, enemy: { ...empty.enemy, units: theirs } }, content);
  saveBattle({ state, human: 0, log: [], level: 'normal' }, localStorage);
  render(<StrictMode><App pace="instant" /></StrictMode>);
  fireEvent.click(screen.getByRole('button', { name: /^Carry on/ }));
}

beforeEach(() => {
  localStorage.clear();
  Object.assign(board, { works: true, open: 0, units: [], events: [], coming: [], nations: null });
  chooseBoard('models');
  localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

it('tells the board about every unit, as the numbers on the page do', async () => {
  const always = { strength: 0, toughness: 0, lasts: 'forGood' as const };
  carryOn([{ card: 'light-tank' }, { card: 'destroyer', buffs: [{ ...always, keywords: ['dugIn'] }] }], [{ card: 'rifle-squad', buffs: [{ ...always, keywords: ['concealed'] }] }, { card: 'tiger-i' }]);
  await waitFor(() => expect(battle().className).toContain('modelled'));
  expect(board.nations).toEqual({ mine: 'churchill', theirs: 'rommel' });
  expect(shown().map(({ card, type, mine, ring, state, guard, dugIn }) => [card, type, mine, ring, state, guard, dugIn])).toEqual([
    ['rifle-squad', 'infantry', false, null, 'concealed', false, false],
    ['tiger-i', 'tank', false, null, 'plain', false, false],
    ['light-tank', 'tank', true, 'usable', 'plain', false, false],
    ['destroyer', 'naval', true, 'usable', 'plain', true, true],
  ]);
  fireEvent.click(screen.getByRole('button', { name: /^Your Light Tank/ }));
  expect(shown().map((u) => u.ring)).toEqual([null, 'aim', 'selected', 'usable']);
});

it('stays flat when that is chosen, and when the device cannot draw a board', async () => {
  chooseBoard('flat');
  carryOn([{ card: 'light-tank' }], [{ card: 'tiger-i' }]);
  expect(document.querySelector('.models-canvas')).toBeNull();
  cleanup();

  chooseBoard('models');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  board.works = false;
  carryOn([{ card: 'light-tank' }], [{ card: 'tiger-i' }]);
  await waitFor(() => expect(document.querySelector('.models-canvas')).toBeNull());
  expect(battle().className).not.toContain('modelled');
  fireEvent.click(screen.getByRole('button', { name: /^Your Light Tank/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Target Enemy Tiger I/ }));
  expect(screen.getByRole('button', { name: /^Enemy Tiger I/ })).toBeTruthy();
  vi.restoreAllMocks();
});

it('goes back to the flat board while the device has taken its graphics memory away', async () => {
  carryOn([{ card: 'light-tank' }], []);
  await waitFor(() => expect(battle().className).toContain('modelled'));
  const canvas = document.querySelector('.models-canvas canvas')!;
  fireEvent(canvas, new Event('webglcontextlost'));
  expect(battle().className).not.toContain('modelled');
  fireEvent(canvas, new Event('webglcontextrestored'));
  expect(battle().className).toContain('modelled');
});

it('shows the card of a unit while the mouse rests on it, but not for a finger', async () => {
  carryOn([{ card: 'light-tank' }], [{ card: 'tiger-i' }]);
  await waitFor(() => expect(battle().className).toContain('modelled'));
  vi.useFakeTimers();
  const card = () => document.querySelector('.hover-card')?.textContent;
  const rest = (name: RegExp, pointerType: string) => {
    // This browser has no pointer events of its own, so what kind it is has to be added.
    const event = Object.assign(new MouseEvent('pointerover', { bubbles: true }), { pointerType });
    fireEvent(screen.getByRole('button', { name }), event);
    act(() => void vi.advanceTimersByTime(400));
  };
  rest(/^Enemy Tiger I/, 'touch');
  expect(card()).toBeUndefined();
  rest(/^Enemy Tiger I/, 'mouse');
  expect(card()).toContain('Tiger I');
  rest(/^Your Light Tank/, 'mouse');
  expect(card()).toContain('Light Tank');
  fireEvent(battle(), Object.assign(new MouseEvent('pointerover', { bubbles: true }), { pointerType: 'mouse' }));
  expect(card()).toBeUndefined();
});

it('closes the board when the battle is left', async () => {
  carryOn([{ card: 'light-tank' }], []);
  await waitFor(() => expect(board.open).toBe(1));
  fireEvent.click(screen.getByRole('button', { name: 'Battle log and menu' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save and leave' }));
  expect(board.open).toBe(0);
});

it('goes to the flat board and back in the middle of a battle', async () => {
  carryOn([{ card: 'light-tank' }], [{ card: 'tiger-i' }]);
  await waitFor(() => expect(battle().className).toContain('modelled'));
  fireEvent.click(screen.getByRole('button', { name: 'Battle log and menu' }));
  fireEvent.click(screen.getByRole('button', { name: 'Show flat cards' }));
  expect(battle().className).not.toContain('modelled');
  expect(board.open).toBe(0);
  expect(localStorage.getItem('warstory.board')).toBe('flat');
  fireEvent.click(screen.getByRole('button', { name: 'Show units in 3D' }));
  await waitFor(() => expect(battle().className).toContain('modelled'));
  expect(shown().map((u) => u.card)).toEqual(['tiger-i', 'light-tank']);
});

it('has the same choice in the main menu, except for people who turn motion off', () => {
  render(<App pace="instant" />);
  fireEvent.click(screen.getByRole('button', { name: 'Show flat cards' }));
  expect(localStorage.getItem('warstory.board')).toBe('flat');
  expect(screen.getByRole('button', { name: 'Show units in 3D' })).toBeTruthy();
  cleanup();
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
  render(<App pace="instant" />);
  expect(screen.queryByRole('button', { name: /flat cards|in 3D/ })).toBeNull();
  vi.unstubAllGlobals();
});

it('shows every leader on the test bench, and tells the board what is to come', async () => {
  location.hash = '#bench';
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Show Churchill' }));
  await waitFor(() => expect(battle().className).toContain('modelled'));
  fireEvent.click(screen.getByRole('button', { name: /^Their Finest Hour, costs/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  await waitFor(() => expect(played()).toEqual(['cardPlayed']));
  // Toughness and Guard for each of the four.
  expect((board.coming as GameEvent[]).map((e) => e.type)).toEqual(Array(8).fill('buffed'));
  await waitFor(() => expect(played().slice(1)).toEqual(Array(8).fill('buffed')), { timeout: 3000 });
  location.hash = '';
});
