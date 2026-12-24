/** The settings as the screens see them. They are read from the browser each time, so every open screen agrees. */
import { useSyncExternalStore } from 'react';
import { readSettings, saveSettings, SETTINGS_KEY, type Settings } from '../game/settings';
import { browserStorage } from '../game/saves';

const listeners = new Set<() => void>();
export const tellAll = (): void => listeners.forEach((listener) => listener());
export function onSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Where nothing can be kept, they count until the page is closed. */
let unsaved: string | null = null;
let [text, now]: [string | null, Settings] = [null, readSettings(null)];
export function settings(): Settings {
  let kept = unsaved;
  try {
    kept ??= browserStorage()?.getItem(SETTINGS_KEY) ?? null;
  } catch {
    // As usual, then.
  }
  if (kept !== text) [text, now] = [kept, readSettings(kept)];
  return now;
}
export function change(part: Partial<Settings>): void {
  const next = { ...settings(), ...part };
  unsaved = saveSettings(next, browserStorage()) ? null : JSON.stringify(next);
  showMotion();
  tellAll();
}
export const useSettings = (): Settings => useSyncExternalStore(onSettings, settings);

const asked = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
/** The device asks for less motion, whatever is set here. */
export const deviceIsStill = (): boolean => asked()?.matches ?? false;
/** People who turn motion off, here or for the whole device, get the flat board and no animations. */
export function wantsStillness(): boolean {
  const { motion } = settings();
  return motion === 'less' || (motion === 'device' && deviceIsStill());
}
/** The styles go by a class on the page. */
export function showMotion(): void {
  document.documentElement.classList.toggle('still', wantsStillness());
}
/** To be called once, when the page opens. */
export function followDevice(): void {
  showMotion();
  asked()?.addEventListener?.('change', () => {
    showMotion();
    tellAll();
  });
}
