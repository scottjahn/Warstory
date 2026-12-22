import type { Content, Keyword, Seat, TargetId, Unit, UnitCard } from './types';

export const otherSeat = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
export const leaderTarget = (seat: Seat): TargetId => `leader${seat}`;

export function unitCard(unit: Unit, content: Content): UnitCard {
  const card = content.cards[unit.card];
  if (card?.kind !== 'unit') throw new Error(`"${unit.card}" is not a unit card`);
  return card;
}

export interface UnitStats {
  strength: number;
  /** Damage it can still take. */
  toughness: number;
  /** Toughness when fully repaired. */
  maxToughness: number;
  keywords: Keyword[];
}

/** A unit's numbers right now: printed, plus buffs, less damage. */
export function unitStats(unit: Unit, content: Content): UnitStats {
  const card = unitCard(unit, content);
  let strength = card.strength;
  let maxToughness = card.toughness;
  const keywords = [...card.keywords];
  for (const buff of unit.buffs) {
    strength += buff.strength;
    maxToughness += buff.toughness;
    for (const keyword of buff.keywords) if (!keywords.includes(keyword)) keywords.push(keyword);
  }
  return { strength: Math.max(0, strength), toughness: maxToughness - unit.damage, maxToughness, keywords };
}

export function hasKeyword(unit: Unit, keyword: Keyword, content: Content): boolean {
  return unitCard(unit, content).keywords.includes(keyword) || unit.buffs.some((b) => b.keywords.includes(keyword));
}
