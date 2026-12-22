import type { RngState } from './rng';

export type Seat = 0 | 1;

/* ---------- Content: what cards and leaders are ---------- */

export type UnitType = 'infantry' | 'tank' | 'artillery' | 'air' | 'naval';
export type Keyword = 'blitz' | 'guard';

/** Which things an effect may reach, seen from the player using it. */
export type TargetGroup = 'unit' | 'friendlyUnit' | 'enemyUnit' | 'friendlyUnitOrLeader';

/** `target` is the one thing the player chose; `all` reaches everything in a group. */
export type Reach = 'target' | { all: TargetGroup };

export type Duration = 'forGood' | 'thisTurn';

export type Effect =
  | { do: 'damage'; amount: number; to: Reach }
  | { do: 'restore'; amount: number; to: Reach }
  | { do: 'buff'; strength?: number; toughness?: number; to: Reach; lasts: Duration }
  | { do: 'giveKeyword'; keyword: Keyword; to: Reach; lasts: Duration }
  | { do: 'draw'; amount: number }
  | { do: 'gainSupply'; amount: number };

/** What a card or Directive does: at most one choice of target, then effects in order. */
export interface Ability {
  target?: TargetGroup;
  effects: Effect[];
}

interface CardBase {
  id: string;
  name: string;
  /** `common`, a leader's id, or `token` for cards that cannot go in a deck. */
  pool: string;
  cost: number;
  elite?: boolean;
  /** What the card says. Empty for a unit with nothing but keywords. */
  text: string;
}

export interface UnitCard extends CardBase {
  kind: 'unit';
  type: UnitType;
  strength: number;
  toughness: number;
  keywords: Keyword[];
  deploy?: Ability;
}

export interface OperationCard extends CardBase {
  kind: 'operation';
  play: Ability;
}

export type Card = UnitCard | OperationCard;

export interface Leader {
  id: string;
  name: string;
  nation: string;
  side: 'allies' | 'axis' | 'coBelligerent';
  directive: { name: string; cost: number; text: string; ability: Ability };
}

export interface RuleNumbers {
  /** Goes up when old saves can no longer be continued. */
  version: number;
  deckSize: number;
  copies: number;
  eliteCopies: number;
  startingLife: number;
  maxSupply: number;
  boardLimit: number;
  handLimit: number;
  /** Cards drawn by the player going first, and by the one going second. */
  openingHand: [number, number];
  /** The card given to the player going second, or null for none. */
  secondPlayerCard: string | null;
}

export interface Content {
  rules: RuleNumbers;
  cards: Record<string, Card>;
  leaders: Record<string, Leader>;
}

/* ---------- State: one game in progress, as plain JSON ---------- */

export interface HandCard {
  /** Known only to its owner. A unit gets a new, public id when it is deployed. */
  id: string;
  card: string;
}

export interface Buff {
  strength: number;
  toughness: number;
  keywords: Keyword[];
  lasts: Duration;
}

/** Everything about a unit in play is public. */
export interface Unit {
  id: string;
  card: string;
  /** Damage taken and not yet repaired. */
  damage: number;
  buffs: Buff[];
  /** The turn it arrived. */
  deployedOn: number;
  /** The last turn it attacked, or 0. */
  attackedOn: number;
}

export interface PlayerState {
  leader: string;
  life: number;
  supply: number;
  maxSupply: number;
  directiveUsed: boolean;
  /** Damage dealt by the last draw from an empty deck. */
  attrition: number;
  swapped: boolean;
  /** Card names in draw order; the next card is the last one. */
  deck: string[];
  hand: HandCard[];
  units: Unit[];
  nextCard: number;
}

export type EndReason = 'life' | 'concede';
export interface Result {
  winner: Seat | 'draw';
  reason: EndReason;
}

export interface GameState {
  rules: number;
  rng: RngState;
  phase: 'swap' | 'main' | 'over';
  /** Counts each player's turn separately: 1 is the first player's first turn, 2 the second player's. */
  turn: number;
  first: Seat;
  active: Seat;
  players: [PlayerState, PlayerState];
  nextUnit: number;
  result: Result | null;
}

/* ---------- Commands and events ---------- */

/** A unit's id, or `leader0` / `leader1`. */
export type TargetId = string;

export type Command =
  /** Swap opening cards; an empty list keeps them all. */
  | { type: 'swap'; cards: string[] }
  /** `slot` is where a unit goes in the row, counted from the left; the right end if left out. */
  | { type: 'play'; card: string; target?: TargetId; slot?: number }
  | { type: 'attack'; unit: string; target: TargetId }
  | { type: 'directive'; target?: TargetId }
  | { type: 'endTurn' }
  | { type: 'concede' };

export type GameEvent =
  | { type: 'gameStarted'; first: Seat }
  | { type: 'cardsSwapped'; seat: Seat; count: number }
  | { type: 'turnStarted'; seat: Seat; turn: number; supply: number }
  /** `card` is null when the viewer may not see it. */
  | { type: 'cardDrawn'; seat: Seat; card: HandCard | null }
  | { type: 'cardGiven'; seat: Seat; card: HandCard | null }
  | { type: 'cardDiscarded'; seat: Seat; card: string }
  /** `id` is the card's id in hand, or null when the viewer may not know it. */
  | { type: 'cardPlayed'; seat: Seat; id: string | null; card: string; cost: number; target: TargetId | null }
  | { type: 'unitDeployed'; seat: Seat; unit: string; card: string; slot: number }
  | { type: 'directiveUsed'; seat: Seat; cost: number; target: TargetId | null }
  | { type: 'attacked'; seat: Seat; unit: string; target: TargetId }
  | { type: 'damaged'; target: TargetId; amount: number; cause: 'attack' | 'effect' | 'attrition' }
  | { type: 'restored'; target: TargetId; amount: number }
  | { type: 'buffed'; unit: string; strength: number; toughness: number; keywords: Keyword[]; lasts: Duration }
  | { type: 'supplyGained'; seat: Seat; amount: number }
  | { type: 'unitDestroyed'; seat: Seat; unit: string; card: string }
  | { type: 'turnEnded'; seat: Seat }
  | { type: 'gameOver'; result: Result };

export type RuleCode =
  | 'gameOver'
  | 'notYourTurn'
  | 'notNow'
  | 'noSuchCard'
  | 'noSuchUnit'
  | 'notEnoughSupply'
  | 'boardFull'
  | 'needsTarget'
  | 'badTarget'
  | 'badSlot'
  | 'guarded'
  | 'justDeployed'
  | 'alreadyAttacked'
  | 'noStrength'
  | 'directiveUsed'
  | 'badSwap';

/** A command the rules refuse, with a message fit to show the player. */
export interface RuleError {
  code: RuleCode;
  message: string;
}

/* ---------- What one player may see ---------- */

interface PublicSide {
  leader: string;
  life: number;
  supply: number;
  maxSupply: number;
  directiveUsed: boolean;
  attrition: number;
  swapped: boolean;
  deckCount: number;
  handCount: number;
  units: Unit[];
}

export interface OwnSide extends PublicSide {
  hand: HandCard[];
}

export interface PlayerView {
  rules: number;
  seat: Seat;
  phase: GameState['phase'];
  turn: number;
  first: Seat;
  active: Seat;
  you: OwnSide;
  opponent: PublicSide;
  result: Result | null;
}

export type { RngState };
