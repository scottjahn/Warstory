/**
 * Watches a game and throws at the first broken rule. It works out what should be true from the design document rather
 * than by asking the engine, so a mistake in the engine does not excuse itself.
 */
import type { BattleRules, Command, Content, Discount, GameEvent, GameState, Keyword, PlayerSetup, Seat, Step, Unit } from '../engine';

const SEATS: Seat[] = [0, 1];
const sorted = (cards: string[]): string => [...cards].sort().join();

export function gameChecker(players: [PlayerSetup, PlayerSetup], content: Content, special?: BattleRules) {
  const { rules } = content;
  const own = (seat: Seat) => special?.sides[seat] ?? {};
  const mostLife = (seat: Seat) => own(seat).life ?? rules.startingLife;
  const mostSupply = (seat: Seat) => own(seat).maxSupply ?? rules.maxSupply;
  /** Cards that have left each player's deck and hand for good. */
  const gone: [string[], string[]] = [[], []];
  const given: [string[], string[]] = [[], []];

  const printed = (unit: Unit) => {
    const card = content.cards[unit.card];
    if (card.kind !== 'unit') throw new Error(`${unit.card} is in play but is not a unit`);
    return card;
  };
  /** The always-on effects working on a unit, from the units of its own side. */
  const aurasOn = (unit: Unit, row: Unit[]) =>
    row.flatMap((source) => {
      const { aura } = printed(source);
      if (!aura || (source === unit ? aura.to === 'others' : aura.to === 'self')) return [];
      const need = aura.if;
      return need && typeof need === 'object' && !row.some((u) => printed(u).type === need.have) ? [] : [aura];
    });
  /** Whether a waiting discount is for a card. */
  const meant = (discount: Discount, id: string) => {
    const card = content.cards[id];
    return card.kind === 'unit' && [undefined, card.type].includes(discount.type);
  };
  const has = (unit: Unit, row: Unit[], keyword: Keyword) =>
    !unit.lost.includes(keyword) && [printed(unit), ...unit.buffs, ...aurasOn(unit, row)].some((from) => from.keywords?.includes(keyword));
  const strength = (unit: Unit, row: Unit[]) => Math.max(0, [printed(unit), ...unit.buffs, ...aurasOn(unit, row)].reduce((sum, from) => sum + (from.strength ?? 0), 0));
  const maxToughness = (unit: Unit) => unit.buffs.reduce((sum, b) => sum + b.toughness, printed(unit).toughness);

  /** How much of a hit lands on a unit. */
  function lands(amount: number, unit: Unit, row: Unit[]): number {
    if (amount === 0 || has(unit, row, 'dugIn')) return 0;
    return Math.max(1, amount - (has(unit, row, 'armor2') ? 2 : has(unit, row, 'armor1') ? 1 : 0));
  }

  /** What a fight should do to the attacker, the defender and the defender's leader. */
  function fight(attacker: Unit, mine: Unit[], defender: Unit | undefined, theirs: Unit[], leader: string): Record<string, number> {
    const strike = strength(attacker, mine);
    if (!defender) return { [leader]: strike };
    const back = has(attacker, mine, 'bombard') ? 0 : lands(strength(defender, theirs), attacker, mine);
    if (has(defender, theirs, 'ambush') && back >= maxToughness(attacker) - attacker.damage) return { [attacker.id]: back };
    const dealt = lands(strike, defender, theirs);
    const beyond = has(attacker, mine, 'overrun') ? Math.max(0, dealt - (maxToughness(defender) - defender.damage)) : 0;
    return { [attacker.id]: back, [defender.id]: dealt, [leader]: beyond };
  }

  /** What each unit has done this turn, and the turn it has to sit out. */
  const attacks = new Map<string, { turn: number; left: number }>();
  const sitsOut = new Map<string, number>();

  return function check({ state, events }: Step, before: GameState, command: Command | null): void {
    const must = (condition: boolean, rule: string): void => {
      if (!condition) throw new Error(`Turn ${state.turn}: ${rule}\nCommand: ${JSON.stringify(command)}\nState: ${JSON.stringify(state)}`);
    };

    const turnFor = (unit: string) => {
      const known = attacks.get(unit);
      return known?.turn === before.turn ? known : { turn: before.turn, left: 1 };
    };
    for (const e of events) {
      if (e.type === 'cardPlayed' || e.type === 'cardDiscarded') gone[e.seat].push(e.card);
      if (e.type === 'cardGiven') given[e.seat].push(e.card!.card);
      if (e.type === 'returned' && !e.full) {
        const played = gone[e.seat].lastIndexOf(e.card);
        if (played >= 0) gone[e.seat].splice(played, 1);
        // A unit made by another card was never in the deck.
        else given[e.seat].push(e.card);
      }
      if (e.type === 'abilityUsed') {
        const card = content.cards[e.card];
        must(card.kind === 'unit' && card[e.when] !== undefined, 'only a unit whose card says so does something by itself');
        must(e.when !== 'endOfTurn' || e.seat === before.active, 'a unit acts at the end of its own side\'s turn');
        must(events.indexOf(e) < events.length - 1, 'something comes of an ability that is used');
      }
      if (e.type === 'readied') attacks.set(e.unit, { turn: before.turn, left: turnFor(e.unit).left + 1 });
      if (e.type === 'suppressed') {
        const own = before.players[before.active].units.some((u) => u.id === e.unit);
        sitsOut.set(e.unit, before.turn + (own ? 2 : 1));
      }
      if ((e.type === 'cardPlayed' || e.type === 'directiveUsed') && e.target) {
        const enemies = before.players[e.seat === 0 ? 1 : 0].units;
        const chosen = enemies.find((u) => u.id === e.target);
        must(!chosen || !has(chosen, enemies, 'concealed'), 'a Concealed unit cannot be chosen by the enemy');
        const card = e.type === 'cardPlayed' ? content.cards[e.card] : undefined;
        const named = (card?.kind === 'unit' ? card.deploy : card?.play)?.only?.type;
        const either = SEATS.flatMap((seat) => before.players[seat].units).find((u) => u.id === e.target);
        const type = either && printed(either).type;
        must(!named || (named === 'land' ? type !== undefined && type !== 'air' && type !== 'naval' : type === named), 'a card that names a type is only used on that type');
      }
      if (e.type === 'cardPlayed' && command?.type === 'play') {
        const { hand, discounts } = before.players[e.seat];
        const { discount = 0 } = hand.find((c) => c.id === command.card)!;
        const fits = discounts.filter((d) => meant(d, e.card));
        const waiting = fits.filter((d) => !d.always);
        const { cost } = content.cards[e.card];
        must(e.cost === (cost === 0 ? 0 : Math.max(1, cost - discount - fits.reduce((sum, d) => sum + d.amount, 0))), 'a card costs what it says, less its discounts');
        must(sorted(waiting.map((d) => JSON.stringify(d))) === sorted(events.flatMap((u) => (u.type === 'discountUsed' ? [JSON.stringify(u.discount)] : []))), 'a waiting discount is used by the first unit it fits');
      }
      if (e.type === 'handDiscounted') {
        for (const held of before.players[e.seat].hand) {
          const now = state.players[e.seat].hand.find((c) => c.id === held.id);
          const less = content.cards[held.card].kind === 'unit' ? e.amount : 0;
          must(!now || (now.discount ?? 0) === (held.discount ?? 0) + less, 'only the units in hand become cheaper');
        }
      }
      if (e.type === 'directiveUsed') {
        const { effects } = content.leaders[before.players[e.seat].leader].directive.ability;
        const mine = before.players[e.seat].units;
        for (const effect of effects) {
          if (effect.do !== 'damage' || !e.target) continue;
          const amount = effect.amount + mine.reduce((sum, u) => sum + (printed(u).aura?.damage ?? 0), 0);
          const theirs = before.players[e.seat === 0 ? 1 : 0].units;
          const target = theirs.find((u) => u.id === e.target);
          const first = events.find((h) => (h.type === 'damaged' && h.target === e.target) || h.type === 'keywordLost');
          must((first?.type === 'damaged' ? first.amount : 0) === (target ? lands(amount, target, theirs) : amount), 'a Directive deals the damage it says, and what the units add to it');
        }
      }
      if (e.type === 'attacked') {
        const mine = before.players[e.seat].units;
        const theirs = before.players[e.seat === 0 ? 1 : 0].units;
        const leader = `leader${e.seat === 0 ? 1 : 0}`;
        const attacker = mine.find((u) => u.id === e.unit)!;
        const { left } = turnFor(e.unit);
        must(left > 0, 'a unit attacks once a turn');
        attacks.set(e.unit, { turn: before.turn, left: left - 1 });
        must(attacker.deployedOn < before.turn || has(attacker, mine, 'blitz'), 'a new unit attacks only with Blitz');
        must(sitsOut.get(e.unit) !== before.turn, 'a Suppressed unit does not attack');
        const seen = theirs.filter((u) => !has(u, theirs, 'concealed'));
        const guards = seen.filter((u) => has(u, theirs, 'guard'));
        must(guards.length === 0 || guards.some((u) => u.id === e.target), 'units with Guard are attacked first');
        must(e.target === leader || seen.some((u) => u.id === e.target), 'attacks are aimed at an enemy in sight');

        const expected = fight(attacker, mine, theirs.find((u) => u.id === e.target), theirs, leader);
        const hits = (id: string) => events.reduce((sum, h: GameEvent) => sum + (h.type === 'damaged' && h.cause === 'attack' && h.target === id ? h.amount : 0), 0);
        for (const id of [...mine, ...theirs].map((u) => u.id).concat('leader0', 'leader1')) must(hits(id) === (expected[id] ?? 0), `a fight does the right damage to ${id}`);
        const after = state.players[e.seat].units.find((u) => u.id === e.unit);
        must(!after || !has(after, state.players[e.seat].units, 'concealed'), 'attacking gives a Concealed unit away');
      }
    }

    const began = events.find((e) => e.type === 'turnStarted');
    for (const seat of SEATS) {
      const p = state.players[seat];
      const raised = events.reduce((sum, e) => sum + (e.type === 'maxSupplyRaised' && e.seat === seat ? e.amount : 0), 0);
      if (command) must(p.maxSupply === Math.min(mostSupply(seat), before.players[seat].maxSupply + raised + (began?.seat === seat ? 1 : 0)), 'maximum Supply goes up by 1 a turn, and by what cards add');
      const waiting = p.discounts.filter((d) => !d.always);
      must(new Set(waiting.map((d) => d.type)).size === waiting.length, 'at most one discount waits for each kind of unit');
      const always = (own(seat).cheaper ?? []).map((c) => ({ amount: c.amount, type: c.type, always: true }));
      must(JSON.stringify(p.discounts.filter((d) => d.always)) === JSON.stringify(always), "the battle's own discounts are never used up");
      if (began) for (const { buffs } of p.units) must(buffs.every((b) => b.lasts !== 'thisTurn' && (b.lasts === 'forGood' || b.until === state.turn + 1)), 'bonuses for a while end in time');
      must(p.life <= mostLife(seat), 'life never passes its maximum');
      must(p.life > 0 || state.phase === 'over', 'the game ends when a leader falls');
      must(p.maxSupply <= mostSupply(seat) && p.supply >= 0 && p.supply <= p.maxSupply + 1, 'Supply stays within its limits');
      must(p.hand.length <= rules.handLimit, 'the hand limit holds');
      must(p.units.length <= rules.boardLimit, 'the board limit holds');
      for (const gift of own(seat).gives ?? [])
        for (const unit of p.units.filter((u) => (gift.type === 'land' ? !['air', 'naval'].includes(printed(u).type) : printed(u).type === gift.type)))
          must(gift.keywords.every((k) => has(unit, p.units, k) || unit.lost.includes(k)), "units have the keywords the battle's own rules give them");
      for (const unit of p.units) must(unit.damage >= 0 && unit.damage < maxToughness(unit), 'destroyed units leave play');
      must(new Set(p.hand.map((c) => c.id)).size === p.hand.length, 'card ids are unique');
      const everywhere = [...p.deck, ...p.hand.map((c) => c.card), ...gone[seat]];
      must(sorted(everywhere) === sorted([...players[seat].deck, ...given[seat]]), 'no card is lost or copied');
    }
    if (!command) {
      must(state.first === (special?.first ?? state.first), "the battle's own rules say who goes first");
      for (const seat of SEATS) must(state.players[seat].life === mostLife(seat) && state.players[seat].units.map((u) => u.card).join() === (own(seat).units ?? []).map((u) => u.card).join(), 'both sides begin with what the rules give them');
    }
    if (began) {
      const every = own(began.seat).drawsEvery ?? 1;
      // The first of a player's turns is number 1 or 2, the next 3 or 4.
      const nth = Math.floor((began.turn + 1) / 2);
      const after = events.slice(events.indexOf(began));
      const drew = after.some((e) => (e.type === 'cardDrawn' || e.type === 'cardDiscarded') || (e.type === 'damaged' && e.cause === 'attrition'));
      if (state.phase !== 'over') must(drew === (nth % every === 1 % every), 'a turn begins with a card, unless the battle says otherwise');
    }
    if (events.some((e) => e.type === 'turnEnded')) {
      const enemy: Seat = before.active === 0 ? 1 : 0;
      const held = own(enemy).holdsFor !== undefined && Math.floor((before.turn + 1) / 2) >= own(enemy).holdsFor!;
      must(!held || state.phase === 'over', 'holding out long enough ends the battle');
      if (state.result?.reason === 'held') must(held && state.result.winner === enemy, 'only a side that has held out long enough wins by it');
    } else must(state.result?.reason !== 'held', 'holding out ends with a turn');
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
