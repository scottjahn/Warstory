/**
 * How good a position looks: each side's board, life and hand are measured, and every measure has a weight. The weights
 * were learned from who went on to win in thousands of games of the computer against itself; see `npm run learn`.
 */
import { costOf, isSuppressed, otherSeat, turnsToHold, unitStats, type Content, type GameState, type Keyword, type PlayerState, type Seat } from '../engine';
import weights from './weights.json';

const KEYWORDS: Keyword[] = ['blitz', 'guard', 'ambush', 'bombard', 'overrun', 'armor1', 'armor2', 'dugIn', 'concealed'];

/** What is measured about each side. */
export const MEASURES = [
  /** Life, and how much of the last few points is left once the enemy's units have hit. */
  'life', 'safe20', 'safe10', 'safe5', 'doomed',
  'units', 'strength', 'suppressed', 'toughness', 'damage',
  /** A unit that is both strong and tough is worth more than the two apart. */
  'body',
  ...KEYWORDS,
  /** Effects that go on working: always on, at the end of each turn, or when it is destroyed. */
  'aura', 'endOfTurn', 'lastStand',
  'cards', 'cardCost',
  'maxSupply',
  /** Supply saved on units to come. */
  'discounts',
  /** Strength that will come back by itself. */
  'weakened',
] as const;

/** One weight for each measure, for the side about to take its turn and for the side that has just finished. */
export interface SideWeights {
  toMove: number[];
  waiting: number[];
}

export interface Weights {
  /** For a leader who has none of their own. */
  base: SideWeights;
  /** The same thing is not worth the same to everyone: Churchill lives by toughness, Rommel by speed. */
  leaders: Record<string, SideWeights>;
  /** Opening cards that cost more than this are swapped. */
  keep: number;
}

export const WEIGHTS: Weights = weights;

interface Board {
  measures: number[];
  /** The Strength of every unit that will be able to attack. */
  attacks: number[];
  /** What the units with Guard can take before they fall. */
  walls: number[];
}

const at = Object.fromEntries(MEASURES.map((name, i) => [name, i])) as Record<(typeof MEASURES)[number], number>;

function measureBoard(player: PlayerState, turn: number, content: Content): Board {
  const m = Array<number>(MEASURES.length).fill(0);
  const attacks: number[] = [];
  const walls: number[] = [];
  for (const unit of player.units) {
    const card = content.cards[unit.card];
    const { strength, toughness, maxToughness, keywords } = unitStats(unit, player.units, content);
    const lasting = unit.buffs.some((b) => b.lasts === 'untilYourNextTurn') ? unitStats({ ...unit, buffs: unit.buffs.filter((b) => b.lasts !== 'untilYourNextTurn') }, player.units, content).strength : strength;
    m[at.units]++;
    m[at.strength] += lasting;
    m[at.weakened] += lasting - strength;
    m[at.toughness] += toughness;
    m[at.damage] += maxToughness - toughness;
    m[at.body] += Math.sqrt(lasting * toughness);
    for (const keyword of keywords) m[at[keyword]]++;
    if (card.kind === 'unit') {
      if (card.aura && card.aura.to !== 'self') m[at.aura]++;
      if (card.endOfTurn) m[at.endOfTurn]++;
      if (card.lastStand) m[at.lastStand]++;
    }
    if (isSuppressed(unit, turn)) m[at.suppressed] += strength;
    else if (strength > 0) attacks.push(strength);
    if (keywords.includes('guard') && !keywords.includes('concealed')) walls.push(toughness);
  }
  m[at.life] = player.life;
  m[at.cards] = player.hand.length;
  // Cards nobody can see count as average ones.
  for (const held of player.hand) {
    const card = content.cards[held.card];
    m[at.cardCost] += card?.cost ?? 3;
    if (held.discount) m[at.discounts] += card.cost - costOf(held, [], content);
  }
  for (const { amount } of player.discounts) m[at.discounts] += amount;
  m[at.maxSupply] = player.maxSupply;
  return { measures: m, attacks, walls };
}

/** Damage that gets through to the leader if every unit attacks: the biggest attacks go into the units with Guard. */
function throughWalls(attacks: number[], walls: number[]): number {
  attacks.sort((a, b) => b - a);
  let next = 0;
  for (const wall of walls) for (let left = wall; left > 0 && next < attacks.length; next++) left -= attacks[next];
  let sum = 0;
  for (; next < attacks.length; next++) sum += attacks[next];
  return sum;
}

/** Everything `judge` looks at, first for the side whose turn it is and then for the other. */
export function measure(state: GameState, content: Content): { toMove: number[]; waiting: number[] } {
  const [one, two] = [state.players[state.active], state.players[state.active === 0 ? 1 : 0]];
  const [a, b] = [measureBoard(one, state.turn, content), measureBoard(two, state.turn, content)];
  for (const [own, player, foe] of [[a, one, b], [b, two, a]] as const) {
    const safe = player.life - throughWalls(foe.attacks, own.walls);
    own.measures[at.safe20] = Math.min(20, Math.max(0, safe));
    own.measures[at.safe10] = Math.min(10, Math.max(0, safe));
    own.measures[at.safe5] = Math.min(5, Math.max(0, safe));
    own.measures[at.doomed] = safe <= 0 ? 1 : 0;
  }
  return { toMove: a.measures, waiting: b.measures };
}

const WIN = 1e6;

/**
 * Against a side that only has to hold out, time is short: the fewer turns are left, the more each point of its life
 * counts. Of the numbers tried at Dunkirk this one won most for Hard: 28% of games, against 17% without it.
 */
const URGENCY = 0.5;
function heldBack(state: GameState, seat: Seat): number {
  const left = turnsToHold(state, seat);
  return left === undefined ? 0 : (URGENCY * state.players[seat].life) / Math.max(1, left);
}

/** How the start of a turn looks to one player. Positive is good. A quick win counts for more than a slow one. */
export function judge(state: GameState, seat: Seat, w: Weights, content: Content): number {
  if (state.result) return state.result.winner === seat ? WIN - state.turn : state.result.winner === 'draw' ? -WIN / 2 : -WIN + state.turn;
  const { toMove, waiting } = measure(state, content);
  const own = (w.leaders[state.players[state.active].leader] ?? w.base).toMove;
  const other = (w.leaders[state.players[state.active === 0 ? 1 : 0].leader] ?? w.base).waiting;
  let score = 0;
  for (let i = 0; i < toMove.length; i++) score += toMove[i] * own[i] - waiting[i] * other[i];
  return (state.active === seat ? score : -score) + heldBack(state, seat) - heldBack(state, otherSeat(seat));
}
