/** The player's own decks, kept on this device. No React in it. */
import { starterDecks, type Deck } from '../content';
import type { Storage } from './saves';

export interface SavedDeck extends Deck {
  id: string;
  leader: string;
}

export interface DeckBox {
  subscribe(listener: () => void): () => void;
  getSnapshot(): Decks;
  /** Keeps a new deck and says which id it got. */
  add(deck: Omit<SavedDeck, 'id'>): string;
  change(id: string, part: Partial<Deck>): void;
  remove(id: string): void;
}

export interface Decks {
  decks: SavedDeck[];
  /** The device took the last change. When not, the decks last only until the game is closed. */
  kept: boolean;
}

const KEY = 'warstory.decks';
/** The longest name a deck can have. */
export const NAME_LENGTH = 24;

function isDeck(item: unknown): item is SavedDeck {
  const { id, leader, name, cards } = (item ?? {}) as Partial<SavedDeck>;
  return [id, leader, name].every((text) => typeof text === 'string') && Array.isArray(cards) && cards.every((card) => typeof card === 'string');
}

/** The stored list as it is. Anything in it that this version does not understand is left alone, and not shown. */
function read(storage: Storage | null): unknown[] {
  try {
    const list: unknown = JSON.parse(storage?.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function deckBox(storage: Storage | null): DeckBox {
  let all = read(storage);
  let snapshot: Decks = { decks: all.filter(isDeck), kept: true };
  const listeners = new Set<() => void>();

  function write(change: (all: unknown[]) => unknown[]): void {
    // Another window may have saved a deck since, so the change is made to the newest list and not to the one shown.
    all = change(snapshot.kept && storage ? read(storage) : all);
    let kept = storage !== null;
    try {
      storage?.setItem(KEY, JSON.stringify(all));
    } catch {
      kept = false;
    }
    snapshot = { decks: all.filter(isDeck), kept };
    listeners.forEach((listener) => listener());
  }
  const isThe = (id: string) => (item: unknown) => isDeck(item) && item.id === id;

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    add(deck) {
      let id = '';
      write((list) => {
        let number = Date.now();
        while (list.some(isThe(number.toString(36)))) number++;
        id = number.toString(36);
        return [...list, { ...deck, id }];
      });
      return id;
    },
    change: (id, part) => write((list) => list.map((item) => (isThe(id)(item) ? { ...(item as SavedDeck), ...part } : item))),
    remove: (id) => write((list) => list.filter((item) => !isThe(id)(item))),
  };
}

/** The deck picked for a leader, or their starter deck when none is, or when it has been deleted. */
export const chosenDeck = (leader: string, id: string | undefined, decks: SavedDeck[]): Deck | SavedDeck =>
  decks.find((deck) => deck.id === id && deck.leader === leader) ?? starterDecks[leader];

/** A name for a new deck that the leader has no other deck by: the one wanted if it is free, or one with a number. */
export function freeName(leader: string, decks: SavedDeck[], wanted = ''): string {
  const taken = new Set([starterDecks[leader]?.name, ...decks.filter((deck) => deck.leader === leader).map((deck) => deck.name)]);
  const base = wanted.trim().slice(0, NAME_LENGTH);
  if (base && !taken.has(base)) return base;
  for (let n = base ? 2 : 1; ; n++) {
    const name = `${(base || 'Deck').slice(0, NAME_LENGTH - 1 - String(n).length)} ${n}`;
    if (!taken.has(name)) return name;
  }
}
