/**
 * Watches a game and throws at the first broken rule. It works out what should be true from the design document rather
 * than by asking the engine, so a mistake in the engine does not excuse itself.
 */
import type { Command, Content, GameState, Keyword, PlayerSetup, Seat, Step, Unit } from '../engine';

const SEATS: Seat[] = [0, 1];
const sorted = (cards: string[]): string => [...cards].sort().join();

export function gameChecker(players: [PlayerSetup, PlayerSetup], content: Content) {
  const { rules } = content;
  /** Cards that have left each player's deck and hand for good. */
  const gone: [string[], string[]] = [[], []];
  const given: [string[], string[]] = [[], []];

  const printed = (unit: Unit) => {
    const card = content.cards[unit.card];
    if (card.kind !== 'unit') throw new Error(`${unit.card} is in play but is not a unit`);
    return card;
  };
  const has = (unit: Unit, keyword: Keyword) => printed(unit).keywords.includes(keyword) || unit.buffs.some((b) => b.keywords.includes(keyword));
  const maxToughness = (unit: Unit) => unit.buffs.reduce((sum, b) => sum + b.toughness, printed(unit).toughness);

  return function check({ state, events }: Step, before: GameState, command: Command | null): void {
    const must = (condition: boolean, rule: string): void => {
      if (!condition) throw new Error(`Turn ${state.turn}: ${rule}\nCommand: ${JSON.stringify(command)}\nState: ${JSON.stringify(state)}`);
    };

    for (const e of events) {
      if (e.type === 'cardPlayed' || e.type === 'cardDiscarded') gone[e.seat].push(e.card);
      if (e.type === 'cardGiven') given[e.seat].push(e.card!.card);
      if (e.type === 'attacked') {
        const attacker = before.players[e.seat].units.find((u) => u.id === e.unit)!;
        const enemies = before.players[e.seat === 0 ? 1 : 0].units;
        must(attacker.attackedOn < before.turn, 'a unit attacks once a turn');
        must(attacker.deployedOn < before.turn || has(attacker, 'blitz'), 'a new unit attacks only with Blitz');
        const guards = enemies.filter((u) => has(u, 'guard'));
        must(guards.length === 0 || guards.some((u) => u.id === e.target), 'units with Guard are attacked first');
        must(enemies.some((u) => u.id === e.target) || e.target === `leader${e.seat === 0 ? 1 : 0}`, 'attacks are aimed at the enemy');
      }
    }

    for (const seat of SEATS) {
      const p = state.players[seat];
      must(p.life <= rules.startingLife, 'life never passes its maximum');
      must(p.life > 0 || state.phase === 'over', 'the game ends when a leader falls');
      must(p.maxSupply <= rules.maxSupply && p.supply >= 0 && p.supply <= p.maxSupply + 1, 'Supply stays within its limits');
      must(p.hand.length <= rules.handLimit, 'the hand limit holds');
      must(p.units.length <= rules.boardLimit, 'the board limit holds');
      for (const unit of p.units) must(unit.damage >= 0 && unit.damage < maxToughness(unit), 'destroyed units leave play');
      must(new Set(p.hand.map((c) => c.id)).size === p.hand.length, 'card ids are unique');
      const everywhere = [...p.deck, ...p.hand.map((c) => c.card), ...gone[seat]];
      must(sorted(everywhere) === sorted([...players[seat].deck, ...given[seat]]), 'no card is lost or copied');
    }
    const ids = SEATS.flatMap((seat) => state.players[seat].units.map((u) => u.id));
    must(new Set(ids).size === ids.length, 'unit ids are unique');
    must((state.phase === 'over') === (state.result !== null), 'a finished game has a result');
    must(JSON.stringify(JSON.parse(JSON.stringify(state))) === JSON.stringify(state), 'the state is plain JSON');
    if (state.result?.reason === 'life') {
      const fallen = SEATS.filter((seat) => state.players[seat].life <= 0);
      must(fallen.length === 2 ? state.result.winner === 'draw' : fallen.length === 1 && state.result.winner === (fallen[0] === 0 ? 1 : 0), 'the winner is the one still standing');
    }
  };
}
