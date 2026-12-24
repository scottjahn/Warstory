import { KEYWORDS, TYPE_NAMES } from '../content/keywords';
import { isSuppressed, leaderTarget, otherSeat, sideRules, unitStats, type BattleRules, type Content, type Duration, type GameEvent, type GameState, type PlayerView, type Seat, type TargetId, type Unit } from '../engine';

/** The part of a game the log needs. A GameState fits as it is; `sidesOf` makes one from a view. */
export interface Sides {
  players: [{ leader: string; units: Unit[] }, { leader: string; units: Unit[] }];
  special?: BattleRules;
}

export const sidesOf = (view: PlayerView): Sides => ({ players: view.seat === 0 ? [view.you, view.opponent] : [view.opponent, view.you], special: view.special });

const SEATS: Seat[] = [0, 1];

const count = (n: number, thing: string): string => `${n} ${thing}${n === 1 ? '' : 's'}`;
const signed = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);

/** How the log ends a sentence about a bonus. */
const LASTS: Record<Duration, string> = { forGood: '', thisTurn: ' this turn', untilYourNextTurn: ' for a turn' };

/** A leader's last name, with the player's number when both sides have the same leader. Some enemies have a name of their own. */
export function sideName(state: Sides, seat: Seat, content: Content): string {
  const own = sideRules(state, seat).name;
  if (own) return own;
  const name = content.leaders[state.players[seat].leader].name.split(' ').at(-1)!;
  return state.players[0].leader === state.players[1].leader ? `${name} ${seat + 1}` : name;
}

function describeUnit(unit: Unit, row: Unit[], turn: number, content: Content): string {
  const { strength, toughness, keywords } = unitStats(unit, row, content);
  return [`${content.cards[unit.card].name} ${strength}/${toughness}`, ...keywords.map((k) => KEYWORDS[k].name), ...(isSuppressed(unit, turn) ? ['Suppressed'] : [])].join(' ');
}

/**
 * Turns one step's events into sentences. `before` and `after` are the game on either side of the step, which is where
 * the names of units come from: some have only just arrived and some have already been destroyed.
 */
export function describeEvents(events: GameEvent[], before: Sides, after: Sides, content: Content): string[] {
  const side = (seat: Seat) => sideName(after, seat, content);
  const units = new Map<string, { card: string; seat: Seat }>();
  for (const seat of SEATS) for (const u of [...before.players[seat].units, ...after.players[seat].units]) units.set(u.id, { card: u.card, seat });
  for (const e of events) if (e.type === 'unitDeployed') units.set(e.unit, { card: e.card, seat: e.seat });

  const cardName = (id: string) => content.cards[id].name;
  const target = (id: TargetId): string => {
    const leader = SEATS.find((seat) => leaderTarget(seat) === id);
    if (leader !== undefined) return side(leader);
    const unit = units.get(id)!;
    return `${side(unit.seat)}'s ${cardName(unit.card)}`;
  };
  const on = (id: TargetId | null) => (id === null ? '' : ` on ${target(id)}`);

  return events.flatMap((e): string[] => {
    switch (e.type) {
      case 'gameStarted':
        return [`${side(e.first)} goes first.`];
      case 'cardsSwapped':
        return [`${side(e.seat)} swaps ${e.count === 0 ? 'no cards' : count(e.count, 'card')}.`];
      case 'turnStarted':
        return [];
      case 'cardDrawn':
        return [`${side(e.seat)} draws ${e.card ? cardName(e.card.card) : 'a card'}.`];
      case 'cardGiven':
        return [`${side(e.seat)} is given ${e.card ? cardName(e.card.card) : 'a card'}.`];
      case 'cardDiscarded':
        return [`${side(e.seat)}'s hand is full: ${cardName(e.card)} is discarded.`];
      case 'drawMissed':
        return [`${side(e.seat)} draws no card this turn.`];
      case 'cardPlayed':
        return [`${side(e.seat)} plays ${cardName(e.card)} (${e.cost})${on(e.target)}.`];
      case 'unitDeployed':
        return [];
      case 'directiveUsed': {
        const { name, cost } = content.leaders[after.players[e.seat].leader].directive;
        return [`${side(e.seat)} uses ${name} (${cost})${on(e.target)}.`];
      }
      case 'abilityUsed':
        // What a unit does on arriving stands right below the line that says it was played.
        return e.when === 'deploy' ? [] : [e.when === 'endOfTurn' ? `${target(e.unit)} acts at the end of the turn.` : `  ${target(e.unit)} makes a Last Stand.`];
      case 'attacked':
        return [`${target(e.unit)} attacks ${target(e.target)}.`];
      case 'damaged':
        return [e.cause === 'attrition' ? `  ${target(e.target)} has no cards left and takes ${e.amount}.` : `  ${target(e.target)} takes ${e.amount}.`];
      case 'restored':
        return [`  ${target(e.target)} is restored by ${e.amount}.`];
      case 'buffed': {
        const gains = [
          ...(e.strength < 0 && !e.toughness ? [`${signed(e.strength)} Strength`] : e.strength || e.toughness ? [`${signed(e.strength)}/${signed(e.toughness)}`] : []),
          ...e.keywords.map((k) => KEYWORDS[k].name),
        ].join(' and ');
        return [`  ${target(e.unit)} gets ${gains}${LASTS[e.lasts]}.`];
      }
      case 'ambushed':
        return [`  ${target(e.unit)} strikes first.`];
      case 'keywordLost':
        return [e.keyword === 'dugIn' ? `  ${target(e.unit)} is Dug In and takes no damage.` : `  ${target(e.unit)} is no longer ${KEYWORDS[e.keyword].name}.`];
      case 'suppressed':
        return [`  ${target(e.unit)} is Suppressed.`];
      case 'readied':
        return [`  ${target(e.unit)} can attack again.`];
      case 'returned':
        return [`  ${target(e.unit)} returns to ${e.full ? 'a full hand and is discarded' : 'hand'}.`];
      case 'pickedAtRandom':
        return [`  Chance picks ${e.targets.map(target).join(' and ')}.`];
      case 'supplyGained':
        return [`  ${side(e.seat)} gains ${e.amount} Supply.`];
      case 'maxSupplyRaised':
        return [`  ${side(e.seat)}'s maximum Supply goes up by ${e.amount}.`];
      case 'handDiscounted':
        return [`  Units in ${side(e.seat)}'s hand cost ${e.amount} less.`];
      case 'discountWaiting':
        return [`  ${side(e.seat)}'s next ${e.discount.type ? TYPE_NAMES[e.discount.type] : 'unit'} costs ${e.discount.amount} less.`];
      case 'discountUsed':
        return [];
      case 'unitDestroyed':
        return [`  ${target(e.unit)} is destroyed.`];
      case 'turnEnded':
        return [`${side(e.seat)} ends the turn.`];
      case 'gameOver':
        if (e.result.winner === 'draw') return ['Both leaders fall. The game is a draw.'];
        if (e.result.reason === 'held') return [`${side(e.result.winner)} has held out long enough and wins.`];
        return [`${side(e.result.winner)} wins: ${side(otherSeat(e.result.winner))} ${{ life: 'is eliminated', concede: 'concedes', timeout: 'runs out of time' }[e.result.reason]}.`];
    }
  });
}

/** One step's log lines as one player sees them, with a heading where a new turn begins. */
export function describeStep(events: GameEvent[], before: PlayerView, after: PlayerView, content: Content): string[] {
  const at = events.findIndex((e) => e.type === 'turnStarted');
  const lines = (part: GameEvent[]) => describeEvents(part, sidesOf(before), sidesOf(after), content);
  if (at < 0) return lines(events);
  const { seat, turn } = events[at] as Extract<GameEvent, { type: 'turnStarted' }>;
  return [...lines(events.slice(0, at)), `# Turn ${turn}: ${sideName(sidesOf(after), seat, content)}`, ...lines(events.slice(at + 1))];
}

/** Both sides at a glance, one line each. */
export function describeBoard(state: GameState, content: Content): string[] {
  const width = Math.max(...SEATS.map((seat) => sideName(state, seat, content).length));
  return SEATS.map((seat) => {
    const p = state.players[seat];
    const units = p.units.map((u) => describeUnit(u, p.units, state.turn, content)).join(', ') || 'no units';
    return `${sideName(state, seat, content).padEnd(width)}  life ${String(p.life).padStart(2)}  hand ${p.hand.length}  deck ${String(p.deck.length).padStart(2)}  | ${units}`;
  });
}
