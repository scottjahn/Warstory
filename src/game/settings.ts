/** How the game sounds and moves on this device. */
import type { Storage } from './saves';

/** Volumes go up to this. */
export const LOUDEST = 10;

export interface Settings {
  sound: number;
  music: number;
  vibrate: boolean;
  /** `device` does what the phone or computer is set to. */
  motion: 'device' | 'full' | 'less';
}

const USUAL: Settings = { sound: 7, music: 4, vibrate: true, motion: 'device' };
export const SETTINGS_KEY = 'warstory.settings';

/** Whatever is missing or makes no sense is as usual. */
export function readSettings(text: string | null): Settings {
  let kept: Partial<Record<keyof Settings, unknown>> = {};
  try {
    kept = (JSON.parse(text ?? '{}') as typeof kept | null) ?? {};
  } catch {
    // Not written by this game.
  }
  const volume = (value: unknown, usual: number) => (typeof value === 'number' && value >= 0 && value <= LOUDEST ? Math.round(value) : usual);
  return {
    sound: volume(kept.sound, USUAL.sound),
    music: volume(kept.music, USUAL.music),
    vibrate: typeof kept.vibrate === 'boolean' ? kept.vibrate : USUAL.vibrate,
    motion: kept.motion === 'full' || kept.motion === 'less' ? kept.motion : 'device',
  };
}

export function saveSettings(settings: Settings, storage: Storage | null): boolean {
  try {
    storage?.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return storage !== null;
  } catch {
    return false;
  }
}
