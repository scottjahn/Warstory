/** The battle in progress, kept on this device. Every access is guarded, so the game also runs without storage. */
import { viewFor, type Content, type GameState, type Seat } from '../engine';
import { describeBoard } from './log';

export interface SavedBattle {
  state: GameState;
  human: Seat;
  log: string[];
}

export type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

const KEY = 'warstory.battle';

export function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function saveBattle(battle: SavedBattle, storage: Storage | null): void {
  try {
    if (battle.state.phase === 'over') storage?.removeItem(KEY);
    else storage?.setItem(KEY, JSON.stringify(battle));
  } catch {
    // Storage is full or switched off. The battle goes on without a save.
  }
}

export function clearBattle(storage: Storage | null): void {
  try {
    storage?.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}

/** Version 0.2 knew fewer rules. A battle saved by it goes on with nothing Suppressed and no keyword lost. */
function fillIn(state: GameState): void {
  for (const player of state.players) {
    player.lostUnitOn ??= 0;
    for (const unit of player.units) {
      unit.suppressedOn ??= 0;
      unit.lost ??= [];
    }
  }
}

/** The saved battle, or null if there is none or this version of the game cannot carry it on. */
export function loadBattle(content: Content, storage: Storage | null): SavedBattle | null {
  try {
    const text = storage?.getItem(KEY);
    if (!text) return null;
    const saved = JSON.parse(text) as SavedBattle;
    const { state, human, log } = saved;
    if (state.rules !== content.rules.version || state.phase === 'over' || !Array.isArray(log) || (human !== 0 && human !== 1)) return null;
    fillIn(state);
    // A card or leader that no longer exists makes the game impossible to carry on.
    for (const player of state.players) {
      if (![...player.deck, ...player.hand.map((c) => c.card)].every((id) => content.cards[id])) return null;
    }
    describeBoard(state, content);
    viewFor(state, human);
    return saved;
  } catch {
    return null;
  }
}
