/** The battle in progress, kept on this device. Every access is guarded, so the game also runs without storage. */
import { LEVELS, type Level } from '../ai/planner';
import { unitStats, viewFor, type Content, type GameState, type Seat } from '../engine';
import { describeBoard } from './log';
import type { GameRecord } from './record';

export interface SavedBattle {
  state: GameState;
  human: Seat;
  log: string[];
  /** How hard the computer thinks. */
  level: Level;
  /** Missing in battles that began in an older version, or on the test bench. */
  record?: GameRecord;
  /** The id of a campaign battle. Missing in any other. */
  campaign?: string;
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

/** What was picked for the last battle, to be offered again. */
export interface Choices {
  you: string;
  opponent: string;
  level: Level;
  /** For each leader the id of the saved deck to play with. A leader who is not in it plays the starter deck. */
  decks: Record<string, string>;
}

/** The same choices with another leader. Leading the one you were facing swaps the two, since few people want that match. */
export const leading = (choices: Choices, you: string): Choices => ({ ...choices, you, opponent: choices.opponent === you ? choices.you : choices.opponent });

const CHOICES = 'warstory.choices';

/** Whether a battle has ever been set up on this device. */
export function hasChosen(storage: Storage | null): boolean {
  try {
    return storage?.getItem(CHOICES) != null;
  } catch {
    return false;
  }
}

export function saveChoices(choices: Choices, storage: Storage | null): void {
  try {
    storage?.setItem(CHOICES, JSON.stringify(choices));
  } catch {
    // They are only a convenience.
  }
}

export function loadChoices(content: Content, storage: Storage | null): Choices {
  const usual: Choices = { you: 'churchill', opponent: 'rommel', level: 'normal', decks: {} };
  try {
    const { you, opponent, level, decks } = { ...usual, ...(JSON.parse(storage?.getItem(CHOICES) ?? '{}') as Partial<Choices>) };
    return content.leaders[you] && content.leaders[opponent] && LEVELS.includes(level) ? { you, opponent, level, decks: { ...decks } } : usual;
  } catch {
    return usual;
  }
}

/**
 * Makes a battle from an older version fit this one. Version 0.2 knew fewer rules: its battles go on with nothing
 * Suppressed and no keyword lost. Version 0.6 had no discounts waiting for a unit. A unit whose card has less Toughness
 * now keeps at least 1.
 */
export function bringUpToDate(state: GameState, content: Content): void {
  for (const player of state.players) {
    player.lostUnitOn ??= 0;
    player.discounts ??= [];
    for (const unit of player.units) {
      unit.suppressedOn ??= 0;
      unit.lost ??= [];
    }
    for (const unit of player.units) unit.damage = Math.min(unit.damage, unitStats(unit, player.units, content).maxToughness - 1);
  }
}

/** Whether this version of the game has the rules, cards and leaders that a game needs to go on. */
export function canCarryOn(state: GameState, content: Content): boolean {
  if (state.rules !== content.rules.version) return false;
  return state.players.every((p) => content.leaders[p.leader] && [...p.deck, ...p.hand.map((c) => c.card), ...p.units.map((u) => u.card)].every((id) => content.cards[id]));
}

/** The saved battle, or null if there is none or this version of the game cannot carry it on. */
export function loadBattle(content: Content, storage: Storage | null): SavedBattle | null {
  try {
    const text = storage?.getItem(KEY);
    if (!text) return null;
    const saved = JSON.parse(text) as SavedBattle;
    const { state, human, log } = saved;
    if (!canCarryOn(state, content) || state.phase === 'over' || !Array.isArray(log) || (human !== 0 && human !== 1)) return null;
    // Version 0.3 had one computer player, a little weaker than Normal.
    if (!LEVELS.includes(saved.level)) saved.level = 'normal';
    bringUpToDate(state, content);
    describeBoard(state, content);
    viewFor(state, human);
    return saved;
  } catch {
    return null;
  }
}
