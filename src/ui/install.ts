/** The installed game: the copy kept on the device, the browser's offer to install, and newer versions. */
import { useSyncExternalStore } from 'react';

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
}

export interface InstallState {
  /** A newer version is on the device, ready to take over. */
  update: boolean;
  /** The browser lets the page offer to install. Some, such as Safari, only have their own menu for it. */
  install: boolean;
}

let waiting: ServiceWorker | null = null;
let offer: InstallPrompt | null = null;
let state: InstallState = { update: false, install: false };
const listeners = new Set<() => void>();

function publish(): void {
  state = { update: waiting !== null, install: offer !== null };
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useInstall = (): InstallState => useSyncExternalStore(subscribe, () => state);

/** Listens for the browser's offer to install, and keeps the copy on the device up to date. */
export async function keepOnDevice(): Promise<void> {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    offer = e as InstallPrompt;
    publish();
  });
  window.addEventListener('appinstalled', () => {
    offer = null;
    publish();
  });
  if (!('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.register('sw.js');
    const look = () => {
      // Without a controller this is the very first visit, so there is nothing older to replace.
      waiting = navigator.serviceWorker.controller ? registration.waiting : null;
      publish();
    };
    const follow = () => registration.installing?.addEventListener('statechange', look);
    registration.addEventListener('updatefound', follow);
    follow();
    look();
    // An installed game can stay open for days, so coming back to it also looks for a new version.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => {});
    });
  } catch {
    // Private windows and some browsers refuse. The game then simply needs a connection to open.
  }
}

export function takeUpdate(): void {
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  waiting?.postMessage('update');
}

/** Fetches the newest version now, instead of waiting for the browser to look, and starts it. */
export async function updateNow(): Promise<void> {
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.update();
    const next = registration?.waiting ?? registration?.installing;
    if (next) {
      while (next.state === 'installing') await new Promise((resolve) => next.addEventListener('statechange', resolve, { once: true }));
      if (next.state === 'installed') {
        waiting = next;
        return takeUpdate();
      }
    }
  } catch {
    // Without a copy on the device, or a connection, opening the page again is all there is to try.
  }
  location.reload();
}

export function install(): void {
  void offer?.prompt();
  // An offer can be used once. The browser makes a new one if this is turned down.
  offer = null;
  publish();
}
