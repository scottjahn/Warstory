// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { App } from '../../src/ui/App';

beforeEach(() => {
  localStorage.clear();
  location.hash = '';
});
afterEach(cleanup);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const lesson = () => screen.getByRole('status').textContent;
const locked = (name: string | RegExp) => (screen.getByRole('button', { name }) as HTMLButtonElement).disabled;

it('offers the lessons first to someone new, and further down to everyone else', () => {
  const place = (name = 'Learn to play') => screen.getAllByRole('button').findIndex((b) => b.textContent!.startsWith(name));
  render(<App pace="instant" />);
  expect(place()).toBe(0);
  press(/^Start battle/);
  cleanup();
  render(<App pace="instant" />);
  expect(place()).toBeGreaterThan(place('Start battle'));
});

it('leads through the first turns by what the screen says', () => {
  render(<App pace="instant" />);
  press(/^Learn to play/);
  expect(lesson()).toMatch(/^You lead Churchill/);
  expect(screen.queryByRole('button', { name: 'End turn' })).toBeNull();
  press('Go on');
  expect(lesson()).toMatch(/^Supply/);
  press('Go on');
  expect(lesson()).toMatch(/^Send out a unit/);
  expect(locked('End turn')).toBe(true);
  // Another card can be read, but not played.
  press(/^Field Medic, costs/);
  expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
  press(/^Rifle Squad, costs/);
  expect(screen.getByText('Tap Play, or drag it to the board.')).toBeTruthy();
  press('Play');
  expect(lesson()).toMatch(/^Strength and Toughness/);
  press('Go on');
  expect(locked('End turn')).toBe(false);
  press('End turn');
  expect(lesson()).toMatch(/^Attack/);
  press(/^Your Rifle Squad/);
  press(/^Target Enemy Motorcycle Scout/);
  expect(lesson()).toMatch(/^Deploy/);
});

it('can be left at any time, and begins again from the start', () => {
  location.hash = '#learn';
  render(<App pace="instant" />);
  press('Go on');
  press('Battle log and menu');
  press('Main menu');
  press(/^Learn to play/);
  expect(lesson()).toMatch(/^You lead Churchill/);
});
