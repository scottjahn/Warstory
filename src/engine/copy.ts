import type { GameState, PlayerState, Unit } from './types';

const copyUnit = (unit: Unit): Unit => ({ ...unit, buffs: unit.buffs.map((b) => ({ ...b, keywords: [...b.keywords] })), lost: [...unit.lost] });

const copyPlayer = (player: PlayerState): PlayerState => ({ ...player, discounts: player.discounts.map((d) => ({ ...d })), deck: [...player.deck], hand: player.hand.map((c) => ({ ...c })), units: player.units.map(copyUnit) });

/**
 * A copy that can be changed without touching the original. Written out because computer players copy the game thousands
 * of times for each move, and `structuredClone` takes about fifty times as long. A battle's own rules never change, so
 * copies share them.
 */
export function copyState(state: GameState): GameState {
  return { ...state, rng: [...state.rng], players: [copyPlayer(state.players[0]), copyPlayer(state.players[1])], result: state.result && { ...state.result } };
}
