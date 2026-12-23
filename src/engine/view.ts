/** Hidden information. Only what these two functions return may be shown to a player or sent to one. */
import type { GameEvent, GameState, PlayerState, PlayerView, Seat } from './types';
import { otherSeat } from './units';

function publicSide(player: PlayerState) {
  return {
    leader: player.leader,
    life: player.life,
    supply: player.supply,
    maxSupply: player.maxSupply,
    directiveUsed: player.directiveUsed,
    discounts: player.discounts,
    attrition: player.attrition,
    lostUnitOn: player.lostUnitOn,
    swapped: player.swapped,
    deckCount: player.deck.length,
    handCount: player.hand.length,
    units: player.units,
  };
}

/** Everything this player may see. It shares objects with the state, so treat it as read-only. */
export function viewFor(state: GameState, seat: Seat): PlayerView {
  const you = state.players[seat];
  return {
    rules: state.rules,
    seat,
    phase: state.phase,
    turn: state.turn,
    first: state.first,
    active: state.active,
    you: { ...publicSide(you), hand: you.hand },
    opponent: publicSide(state.players[otherSeat(seat)]),
    result: state.result,
    ...(state.special ? { special: state.special } : {}),
  };
}

/**
 * The same events, without the names of cards the other player drew, which card in their hand they played, or how many
 * units they hold.
 */
export function eventsFor(events: GameEvent[], seat: Seat): GameEvent[] {
  return events.map((event) => {
    if ((event.type === 'cardDrawn' || event.type === 'cardGiven') && event.seat !== seat) return { ...event, card: null };
    if (event.type === 'cardPlayed' && event.seat !== seat) return { ...event, id: null };
    if (event.type === 'returned' && event.seat !== seat) return { ...event, held: null };
    if (event.type === 'handDiscounted' && event.seat !== seat) return { ...event, cards: null };
    return event;
  });
}
