/** What this device remembers about playing online: the seat it holds, and what was typed in last time. */
import type { Storage } from '../saves';

/** A seat in a game on a server. Whoever has the key can play it, so it is never shown or put in a link. */
export interface HeldSeat {
  server: string;
  key: string;
}

export interface OnlineSettings {
  name: string;
  /** The server to play on, or empty for the one this page came from. */
  server: string;
  /** The key for making games, on a server that asks for one. */
  createKey: string;
}

const SEAT = 'warstory.seat';
const SETTINGS = 'warstory.online';

function read<T extends object>(key: string, usual: T, storage: Storage | null): T {
  try {
    const stored = JSON.parse(storage?.getItem(key) ?? '{}') as Partial<T>;
    const known = Object.keys(usual) as (keyof T)[];
    return Object.fromEntries(known.map((k) => [k, typeof stored[k] === 'string' ? stored[k] : usual[k]])) as T;
  } catch {
    return usual;
  }
}
function write(key: string, value: object | null, storage: Storage | null): void {
  try {
    if (value) storage?.setItem(key, JSON.stringify(value));
    else storage?.removeItem(key);
  } catch {
    // The game goes on, but closing the page loses the seat.
  }
}

export function loadSeat(storage: Storage | null): HeldSeat | null {
  const seat = read<HeldSeat>(SEAT, { server: '', key: '' }, storage);
  return seat.key && seat.server ? seat : null;
}
export const saveSeat = (seat: HeldSeat | null, storage: Storage | null): void => write(SEAT, seat, storage);

export const loadOnlineSettings = (storage: Storage | null): OnlineSettings => read(SETTINGS, { name: '', server: '', createKey: '' }, storage);
export const saveOnlineSettings = (settings: OnlineSettings, storage: Storage | null): void => write(SETTINGS, settings, storage);
