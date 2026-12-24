import type { RngState } from './rng';

export type Seat = 0 | 1;

/* ---------- Content: what cards and leaders are ---------- */

export type UnitType = 'infantry' | 'tank' | 'artillery' | 'air' | 'naval';
/** What an effect may be limited to: one type, or `land` for infantry, tanks and artillery together. */
export type TypeGroup = UnitType | 'land';
export type Keyword = 'blitz' | 'guard' | 'ambush' | 'bombard' | 'overrun' | 'armor1' | 'armor2' | 'dugIn' | 'concealed';

/** Which things an effect may reach, seen from the player using it. */
export type TargetGroup = 'unit' | 'friendlyUnit' | 'enemyUnit' | 'friendlyUnitOrLeader' | 'enemyUnitOrLeader';

/**
 * `target` is the one thing the player chose and `self` the unit whose ability this is. `all` reaches everything in a
 * group, `others` everything but the unit itself, and `random` up to `count` of the group, picked by chance.
 */
export type Reach = 'target' | 'self' | 'yourLeader' | 'enemyLeader' | { all: TargetGroup } | { others: TargetGroup } | { random: TargetGroup; count: number };

/** `untilYourNextTurn` ends when the next turn of the player who caused it starts. */
export type Duration = 'forGood' | 'thisTurn' | 'untilYourNextTurn';

/** The next unit the player plays costs less. With a type, it waits for a unit of that type. */
export interface Discount {
  amount: number;
  type?: UnitType;
  /** For every unit it fits, and never used up. Only a battle's own rules give one. */
  always?: true;
}

/** Something that must be true for an effect or an always-on effect to work, seen from the player it belongs to. */
export type Condition =
  /** An enemy unit was destroyed this turn. */
  | 'enemyLostUnit'
  /** The player has a unit of this type in play. */
  | { have: UnitType };

export type Effect = { if?: Condition } & (
  /** `instead` is how much it deals to a unit of one type. */
  | { do: 'damage'; amount: number; to: Reach; instead?: { type: TypeGroup; amount: number } }
  /** Destroys outright, whatever Armor or Dug In say. */
  | { do: 'destroy'; to: Reach }
  | { do: 'restore'; amount: number | 'full'; to: Reach }
  | { do: 'buff'; strength?: number; toughness?: number; to: Reach; lasts: Duration }
  | { do: 'giveKeyword'; keyword: Keyword; to: Reach; lasts: Duration }
  | { do: 'suppress'; to: Reach }
  /** Lets a unit that has attacked this turn attack again. */
  | { do: 'readyAgain'; to: Reach }
  /** Back to its owner's hand as a fresh card, costing this much less. */
  | { do: 'returnToHand'; to: Reach; discount: number }
  /** Puts new units at the right end of the row, as far as there is room. */
  | { do: 'deploy'; card: string; amount: number }
  | { do: 'draw'; amount: number }
  /** For this turn only. */
  | { do: 'gainSupply'; amount: number }
  /** For good, but there is no more Supply this turn. */
  | { do: 'raiseMaxSupply'; amount: number }
  /** Every unit in the player's hand now costs this much less. */
  | { do: 'discountHand'; amount: number }
  /** Waits until it is used. A second one for the same kind of unit does not add up. */
  | ({ do: 'discountNext' } & Discount)
);

/** What a card or Directive does: at most one choice of target, then effects in order. */
export interface Ability {
  target?: TargetGroup;
  /** Narrows the choice to units of a type, or to units that have attacked this turn. */
  only?: { type?: TypeGroup; hasAttacked?: true };
  effects: Effect[];
}

/** What a unit does all the time while it is in play. */
export interface Aura {
  /** `directive` makes each hit of its owner's Directive deal `damage` more. */
  to: 'self' | 'others' | 'directive';
  strength?: number;
  keywords?: Keyword[];
  damage?: number;
  if?: Condition;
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
  /** When it is played from hand. */
  deploy?: Ability;
  /** When it is destroyed. */
  lastStand?: Ability;
  /** At the end of each of its owner's turns. */
  endOfTurn?: Ability;
  aura?: Aura;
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
  /** How much less it costs than printed. Left out when it costs what it says. */
  discount?: number;
}

export interface Buff {
  strength: number;
  toughness: number;
  keywords: Keyword[];
  lasts: Duration;
  /** For `untilYourNextTurn`, the turn at whose start it ends. */
  until?: number;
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
  /** The turn it may not attack in because it is Suppressed, or 0. */
  suppressedOn: number;
  /** Keywords it had and has used up: Dug In once hit, Concealed once it attacks. */
  lost: Keyword[];
}

export interface PlayerState {
  leader: string;
  life: number;
  supply: number;
  maxSupply: number;
  directiveUsed: boolean;
  /** Waiting for the next unit they fit: at most one for any unit and one for each type. */
  discounts: Discount[];
  /** Damage dealt by the last draw from an empty deck. */
  attrition: number;
  /** The last turn one of this player's units was destroyed, or 0. */
  lostUnitOn: number;
  swapped: boolean;
  /** Card names in draw order; the next card is the last one. */
  deck: string[];
  hand: HandCard[];
  units: Unit[];
  nextCard: number;
}

/* ---------- Battles with rules of their own ---------- */

/** What is different for one side. Everything left out is as in any other game. */
export interface SideRules {
  /** Shown instead of the leader's name, for an enemy who was not led by them. */
  name?: string;
  /** Life at the start, which is also the most there can be. */
  life?: number;
  /** The most Supply there can be, instead of the usual number. */
  maxSupply?: number;
  /** Units in play from the start, from left to right. They can attack on the first turn. */
  units?: { card: string; keywords?: Keyword[] }[];
  /** Units of a type get these keywords as they arrive, also the ones in play from the start. */
  gives?: { type: TypeGroup; keywords: Keyword[] }[];
  /** Units of a type cost this much less, all through the battle. */
  cheaper?: { type: UnitType; amount: number }[];
  /** Draws a card on the first of its turns and then on every second, third... one, instead of on each. */
  drawsEvery?: number;
  /** Wins as soon as the enemy has ended this many turns. */
  holdsFor?: number;
  /** The deck may hold any number of copies of a card, and more or fewer cards than usual. */
  anyDeck?: true;
}

/** A battle from a campaign. Both players know all of it, and it never changes while the battle goes on. */
export interface BattleRules {
  /** Who goes first, instead of tossing a coin. */
  first?: Seat;
  sides: [SideRules, SideRules];
}

/** `held` is for a side that only had to hold out long enough. */
export type EndReason = 'life' | 'concede' | 'timeout' | 'held';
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
  /** Left out in an ordinary game. */
  special?: BattleRules;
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
  /** `timeout` is for an online game's server, when a player has missed too many turns. */
  | { type: 'concede'; timeout?: true };

export type GameEvent =
  | { type: 'gameStarted'; first: Seat }
  | { type: 'cardsSwapped'; seat: Seat; count: number }
  | { type: 'turnStarted'; seat: Seat; turn: number; supply: number }
  /** `card` is null when the viewer may not see it. */
  | { type: 'cardDrawn'; seat: Seat; card: HandCard | null }
  | { type: 'cardGiven'; seat: Seat; card: HandCard | null }
  | { type: 'cardDiscarded'; seat: Seat; card: string }
  /** The battle's own rules give no card this turn. */
  | { type: 'drawMissed'; seat: Seat }
  /** `id` is the card's id in hand, or null when the viewer may not know it. */
  | { type: 'cardPlayed'; seat: Seat; id: string | null; card: string; cost: number; target: TargetId | null }
  | { type: 'unitDeployed'; seat: Seat; unit: string; card: string; slot: number }
  | { type: 'directiveUsed'; seat: Seat; cost: number; target: TargetId | null }
  /** What a unit does by itself: on arriving, at the end of its owner's turn, or as it falls. Only when something comes of it. */
  | { type: 'abilityUsed'; seat: Seat; unit: string; card: string; when: 'deploy' | 'endOfTurn' | 'lastStand' }
  | { type: 'attacked'; seat: Seat; unit: string; target: TargetId }
  | { type: 'damaged'; target: TargetId; amount: number; cause: 'attack' | 'effect' | 'attrition' }
  | { type: 'restored'; target: TargetId; amount: number }
  | { type: 'buffed'; unit: string; strength: number; toughness: number; keywords: Keyword[]; lasts: Duration; until?: number }
  /** A unit with Ambush hits its attacker first. */
  | { type: 'ambushed'; unit: string; target: TargetId }
  /** Dug In is lost to a hit that does no damage, Concealed to attacking. */
  | { type: 'keywordLost'; unit: string; keyword: Keyword }
  /** `turn` is the one it cannot attack in. */
  | { type: 'suppressed'; unit: string; turn: number }
  | { type: 'readied'; unit: string }
  /** `held` is the card in its owner's hand, or null when the viewer may not know its id or the hand was full. */
  | { type: 'returned'; seat: Seat; unit: string; card: string; held: HandCard | null; full: boolean }
  /** Chance decided which of several things an effect reaches. Nothing after this could have been foreseen. */
  | { type: 'pickedAtRandom'; targets: TargetId[] }
  | { type: 'supplyGained'; seat: Seat; amount: number }
  | { type: 'maxSupplyRaised'; seat: Seat; amount: number }
  /** `cards` are the ids of the cards in hand that now cost less, or null when the viewer may not know how many there are. */
  | { type: 'handDiscounted'; seat: Seat; cards: string[] | null; amount: number }
  | { type: 'discountWaiting'; seat: Seat; discount: Discount }
  /** The unit just played was the one it waited for. */
  | { type: 'discountUsed'; seat: Seat; discount: Discount }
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
  | 'suppressed'
  | 'concealed'
  | 'noStrength'
  | 'directiveUsed'
  /** It could not do anything at all. */
  | 'pointless'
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
  discounts: Discount[];
  attrition: number;
  lostUnitOn: number;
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
  special?: BattleRules;
}

export type { RngState };
