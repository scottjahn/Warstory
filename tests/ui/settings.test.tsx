// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SETTINGS_KEY } from '../../src/game/settings';
import { App } from '../../src/ui/App';
import { change, followDevice, settings } from '../../src/ui/settings';

beforeEach(() => {
  localStorage.clear();
  location.hash = '';
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const kept = () => JSON.parse(localStorage.getItem(SETTINGS_KEY)!);

it('can be changed in the menu, and are kept on this device', () => {
  render(<App pace="instant" />);
  press('Settings');
  const dialog = within(screen.getByRole('dialog', { name: 'Settings' }));
  const music = dialog.getByRole('slider', { name: /^Music/ });
  expect(music.getAttribute('aria-valuetext')).toBe('4 of 10');
  fireEvent.change(music, { target: { value: '0' } });
  expect(music.getAttribute('aria-valuetext')).toBe('Off');
  fireEvent.change(dialog.getByRole('slider', { name: /^Sounds/ }), { target: { value: '9' } });
  expect(kept()).toMatchObject({ sound: 9, music: 0 });
  fireEvent.click(dialog.getByRole('checkbox', { name: /^Units in 3D/ }));
  expect(localStorage.getItem('warstory.board')).toBe('flat');
  press('Done');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('can be reached in the middle of a battle', () => {
  location.hash = '#learn';
  render(<App pace="instant" />);
  press('Battle log and menu');
  press('Settings');
  expect(screen.getByRole('dialog', { name: 'Settings' })).toBeTruthy();
  press('Done');
  press('Back to battle');
  expect(screen.getByRole('status').textContent).toMatch(/^You lead Churchill/);
});

it('stops everything that moves, when asked here or by the device', () => {
  followDevice();
  const still = () => document.documentElement.classList.contains('still');
  expect(still()).toBe(false);
  change({ motion: 'less' });
  expect(still()).toBe(true);
  render(<App pace="instant" />);
  press('Settings');
  expect((screen.getByRole('checkbox', { name: /^Units in 3D/ }) as HTMLInputElement).disabled).toBe(true);
  fireEvent.change(screen.getByRole('combobox', { name: /^Motion/ }), { target: { value: 'device' } });
  expect(still()).toBe(false);
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  change({ music: 1 });
  expect(still()).toBe(true);
  // Somebody can want it here all the same.
  change({ motion: 'full' });
  expect(still()).toBe(false);
});

it('count until the page is closed where nothing can be kept', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Full');
  });
  change({ sound: 2 });
  expect(settings().sound).toBe(2);
  vi.restoreAllMocks();
  change({ sound: 3 });
  expect(settings().sound).toBe(3);
  expect(kept().sound).toBe(3);
});
