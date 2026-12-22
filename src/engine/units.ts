import type { Condition, Content, HandCard, Keyword, Seat, TargetId, TypeGroup, Unit, UnitCard } from './types';

export const otherSeat = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
export const leaderTarget = (seat: Seat): TargetId => `leader${seat}`;

export function unitCard(unit: Unit, content: Content): UnitCard {
  const card = content.cards[unit.card];
  if (card?.kind !== 'unit') throw new Error(`"${unit.card}" is not a unit card`);
  return card;
}

/** Whether a unit is of a type, or one of the land types. */
export const isOfType = ({ type }: UnitCard, wanted: TypeGroup): boolean => (wanted === 'land' ? type === 'infantry' || type === 'tank' || type === 'artillery' : type === wanted);

/** A unit that has just arrived. */
export const freshUnit = (id: string, card: string, turn: number): Unit => ({ id, card, damage: 0, buffs: [], deployedOn: turn, attackedOn: 0, suppressedOn: 0, lost: [] });

/** What a card in hand costs now. Nothing takes a card below 1, and a card printed at 0 stays there. */
export function costOf(held: HandCard, content: Content): number {
  const { cost } = content.cards[held.card];
  return Math.max(Math.min(1, cost), cost - (held.discount ?? 0));
}

export interface UnitStats {
  strength: number;
  /** Damage it can still take. */
  toughness: number;
  /** Toughness when fully repaired. */
  maxToughness: number;
  keywords: Keyword[];
}

/** Whether a unit's always-on effect is working. Those only ever depend on its own side's units. */
function auraWorks(condition: Condition | undefined, row: Unit[], content: Content): boolean {
  if (condition === undefined) return true;
  return typeof condition === 'object' && row.some((u) => unitCard(u, content).type === condition.have);
}

/** A unit's numbers right now: printed, plus buffs and what the units in its row (itself included) give it, less damage. */
export function unitStats(unit: Unit, row: Unit[], content: Content): UnitStats {
  const card = unitCard(unit, content);
  let strength = card.strength;
  let maxToughness = card.toughness;
  const keywords = [...card.keywords];
  const add = (list: Keyword[]) => {
    for (const keyword of list) if (!keywords.includes(keyword)) keywords.push(keyword);
  };
  for (const buff of unit.buffs) {
    strength += buff.strength;
    maxToughness += buff.toughness;
    add(buff.keywords);
  }
  for (const source of row) {
    const { aura } = unitCard(source, content);
    if (!aura || (aura.to === 'self') !== (source.id === unit.id) || !auraWorks(aura.if, row, content)) continue;
    strength += aura.strength ?? 0;
    add(aura.keywords ?? []);
  }
  return { strength: Math.max(0, strength), toughness: maxToughness - unit.damage, maxToughness, keywords: keywords.filter((k) => !unit.lost.includes(k)) };
}

export const hasKeyword = (unit: Unit, keyword: Keyword, row: Unit[], content: Content): boolean => unitStats(unit, row, content).keywords.includes(keyword);

/** Whether a unit is Suppressed, now or in its owner's coming turn. */
export const isSuppressed = (unit: Unit, turn: number): boolean => unit.suppressedOn >= turn;
