/** Which screen is open. It is kept in the page's address, so that the device's own Back button goes back a screen. */
import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) for (const event of ['hashchange', 'popstate']) window.addEventListener(event, tell);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) for (const event of ['hashchange', 'popstate']) window.removeEventListener(event, tell);
  };
}

/** The part of the address after the page itself: `#leader/rommel`, or nothing for the main menu. */
export const useAddress = (): string => useSyncExternalStore(subscribe, () => location.hash);

const full = (address: string): string => address || location.pathname + location.search;

export function open(address: string): void {
  history.pushState({ from: location.hash }, '', full(address));
  tell();
}

/** Names another part of the same screen, with nothing added for the Back button to go through. */
export function swap(address: string): void {
  history.replaceState(history.state, '', full(address));
  tell();
}

/** The screen before this one, if it was opened from there. */
export const cameFrom = (): string => (history.state as { from?: string } | null)?.from ?? '';

/** Goes to the screen this one belongs to. Where that is the one before it, this is the same as the Back button. */
export function goUp(address: string): void {
  if (history.state && cameFrom() === address) return history.back();
  history.replaceState(null, '', full(address));
  tell();
}
