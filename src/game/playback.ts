/**
 * Turns what happened in one step into a short run of frames to show one after another. The screen never works out for
 * itself what an event did: each frame carries the whole view as it stands at that moment.
 */
import { freshUnit, UNKNOWN, type Discount, type GameEvent, type PlayerView, type Seat, type TargetId, type Unit } from '../engine';

/** Discounts for another kind of unit than this one, or that are never used up. There is only ever one waiting for each. */
const other = ({ type }: Discount) => (d: Discount) => d.always || d.type !== type;

/** The view after one event. Applying every event of a step in order gives exactly the view at the end of it. */
export function applyEvent(view: PlayerView, event: GameEvent): PlayerView {
  type Side = PlayerView['you'] | PlayerView['opponent'];
  const change = (seat: Seat, edit: (side: Side) => Partial<PlayerView['you']>): PlayerView =>
    seat === view.seat ? { ...view, you: { ...view.you, ...edit(view.you) } } : { ...view, opponent: { ...view.opponent, ...edit(view.opponent) } };
  const changeUnit = (id: TargetId, edit: (unit: Unit) => Partial<Unit>): PlayerView => {
    const units = (list: Unit[]) => list.map((u) => (u.id === id ? { ...u, ...edit(u) } : u));
    return { ...view, you: { ...view.you, units: units(view.you.units) }, opponent: { ...view.opponent, units: units(view.opponent.units) } };
  };
  const mine = (seat: Seat) => seat === view.seat;

  switch (event.type) {
    case 'cardDrawn':
    case 'cardGiven':
      return change(event.seat, (side) => ({
        handCount: side.handCount + 1,
        ...(event.type === 'cardDrawn' ? { deckCount: side.deckCount - 1 } : {}),
        ...(mine(event.seat) ? { hand: [...view.you.hand, event.card ?? { id: UNKNOWN, card: UNKNOWN }] } : {}),
      }));
    case 'cardDiscarded':
      return change(event.seat, (side) => ({ deckCount: side.deckCount - 1 }));
    case 'cardPlayed':
      return change(event.seat, (side) => ({
        supply: side.supply - event.cost,
        handCount: side.handCount - 1,
        ...(mine(event.seat) ? { hand: view.you.hand.filter((c) => c.id !== event.id) } : {}),
      }));
    case 'unitDeployed': {
      const unit = freshUnit(event.unit, event.card, view.turn);
      return change(event.seat, (side) => ({ units: [...side.units.slice(0, event.slot), unit, ...side.units.slice(event.slot)] }));
    }
    case 'attacked':
      return changeUnit(event.unit, () => ({ attackedOn: view.turn }));
    case 'damaged':
    case 'restored': {
      const lost = event.type === 'damaged' ? event.amount : -event.amount;
      const seat = ([0, 1] as const).find((s) => event.target === `leader${s}`);
      if (seat === undefined) return changeUnit(event.target, (u) => ({ damage: u.damage + lost }));
      const attrition = event.type === 'damaged' && event.cause === 'attrition' ? { attrition: event.amount } : {};
      return change(seat, (side) => ({ life: side.life - lost, ...attrition }));
    }
    case 'buffed': {
      const { type: _, unit: id, ...buff } = event;
      const { keywords } = buff;
      return changeUnit(id, (u) => ({ buffs: [...u.buffs, buff], lost: u.lost.filter((k) => !keywords.includes(k)) }));
    }
    case 'keywordLost':
      return changeUnit(event.unit, (u) => ({ lost: [...u.lost, event.keyword] }));
    case 'suppressed':
      return changeUnit(event.unit, () => ({ suppressedOn: event.turn }));
    case 'readied':
      return changeUnit(event.unit, () => ({ attackedOn: 0 }));
    case 'returned':
      return change(event.seat, (side) => ({
        units: side.units.filter((u) => u.id !== event.unit),
        ...(event.full ? {} : { handCount: side.handCount + 1 }),
        ...(mine(event.seat) && event.held ? { hand: [...view.you.hand, event.held] } : {}),
      }));
    case 'supplyGained':
      return change(event.seat, (side) => ({ supply: side.supply + event.amount }));
    case 'maxSupplyRaised':
      return change(event.seat, (side) => ({ maxSupply: side.maxSupply + event.amount }));
    case 'handDiscounted':
      return mine(event.seat) ? change(event.seat, () => ({ hand: view.you.hand.map((c) => (event.cards?.includes(c.id) ? { ...c, discount: (c.discount ?? 0) + event.amount } : c)) })) : view;
    case 'discountWaiting':
      return change(event.seat, (side) => ({ discounts: [...side.discounts.filter(other(event.discount)), event.discount] }));
    case 'discountUsed':
      return change(event.seat, (side) => ({ discounts: side.discounts.filter(other(event.discount)) }));
    case 'directiveUsed':
      return change(event.seat, (side) => ({ directiveUsed: true, supply: side.supply - event.cost }));
    case 'unitDestroyed':
      return change(event.seat, (side) => ({ units: side.units.filter((u) => u.id !== event.unit), lostUnitOn: view.turn }));
    case 'turnEnded': {
      const units = (list: Unit[]) => list.map((u) => ({ ...u, buffs: u.buffs.filter((b) => b.lasts !== 'thisTurn') }));
      return { ...view, you: { ...view.you, units: units(view.you.units) }, opponent: { ...view.opponent, units: units(view.opponent.units) } };
    }
    case 'turnStarted': {
      const next = change(event.seat, () => ({ supply: event.supply, maxSupply: event.supply, directiveUsed: false }));
      const units = (list: Unit[]) => list.map((u) => ({ ...u, buffs: u.buffs.filter((b) => b.until !== event.turn) }));
      return { ...next, you: { ...next.you, units: units(next.you.units) }, opponent: { ...next.opponent, units: units(next.opponent.units) }, turn: event.turn, active: event.seat };
    }
    case 'gameOver':
      return { ...view, phase: 'over', result: event.result };
    case 'gameStarted':
    case 'cardsSwapped':
    case 'abilityUsed':
    case 'ambushed':
    case 'pickedAtRandom':
    case 'drawMissed':
      return view;
  }
}

export interface Frame {
  view: PlayerView;
  /** What is happening in this frame, for the screen to animate. */
  events: GameEvent[];
  /** The rest of the same step, so that a shell can be on its way before it hits. */
  coming: GameEvent[];
  /** How long to show it. */
  ms: number;
}

/** How long an event takes to show, or undefined if that is as long as on the flat board. `coming` is what follows it. */
export type Timing = (event: GameEvent, view: PlayerView, coming: GameEvent[]) => number | undefined;

/** What an event looks like. Dug In stopping a hit is one of the ways a hit can look. */
type Look = GameEvent['type'] | 'hit';
const lookOf = (event: GameEvent): Look => (event.type === 'damaged' || (event.type === 'keywordLost' && event.keyword === 'dugIn') ? 'hit' : event.type);

/** Events shown together because they happen at the same moment: both hits of a fight, or several units falling. */
const TOGETHER: Look[] = ['hit', 'restored', 'buffed', 'suppressed', 'unitDestroyed', 'cardDrawn'];

const LENGTH: Partial<Record<Look, number>> = {
  attacked: 260,
  ambushed: 260,
  hit: 520,
  restored: 520,
  buffed: 420,
  suppressed: 420,
  readied: 420,
  maxSupplyRaised: 420,
  handDiscounted: 420,
  discountWaiting: 420,
  returned: 320,
  unitDestroyed: 320,
  unitDeployed: 320,
  directiveUsed: 380,
  cardDrawn: 260,
  cardDiscarded: 900,
  drawMissed: 900,
  turnStarted: 700,
};

/** Cards the opponent plays are held up long enough to read. */
export const THEIR_CARD = 1100;

/** `timing` is for what takes longer to show than on the flat board. */
export function framesFor(before: PlayerView, after: PlayerView, events: GameEvent[], timing?: Timing): Frame[] {
  // Opening cards change hands before play begins, so there is nothing to follow; just show the result.
  let view = before.phase === 'swap' ? after : before;
  const following = before.phase !== 'swap';
  const frames: Frame[] = [];
  // With Ambush the two hits of a fight come one after the other.
  const apart = events.some((e) => e.type === 'ambushed');
  for (let i = 0; i < events.length; ) {
    const { type } = events[i];
    const look = lookOf(events[i]);
    let end = i + 1;
    if (TOGETHER.includes(look) && !(apart && look === 'hit')) while (end < events.length && lookOf(events[end]) === look) end++;
    const group = events.slice(i, end);
    const next = following ? group.reduce(applyEvent, view) : view;
    const usual = type === 'cardPlayed' ? ((group[0] as { seat: Seat }).seat === before.seat ? 0 : THEIR_CARD) : (LENGTH[look] ?? 0);
    const ms = Math.max(usual, (following && timing?.(group[0], view, events.slice(end))) || 0);
    // A unit on its way out stays on screen while it is shown going, and is gone in the next frame.
    if (ms > 0) frames.push({ view: type === 'unitDestroyed' || type === 'returned' ? view : next, events: group, coming: events.slice(end), ms });
    view = next;
    i = end;
  }
  return frames;
}
