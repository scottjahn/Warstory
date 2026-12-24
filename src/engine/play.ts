/** What happens in a game. Functions here change the state they are given; `game.ts` hands them a copy. */
import { shuffle } from './rng';
import { everythingIn } from './legal';
import type { Ability, Buff, Condition, Content, Discount, Effect, EndReason, GameEvent, GameState, HandCard, Keyword, Reach, Seat, TargetId, Unit } from './types';
import { costOf, directiveDamage, discountFits, freshUnit, isOfType, leaderTarget, mostLife, mostSupply, otherSeat, ownTurn, sideRules, turnsToHold, unitCard, unitStats, type UnitStats } from './units';
import { viewFor } from './view';

/** A game being changed, and what has happened so far. */
export interface Play {
  state: GameState;
  events: GameEvent[];
  content: Content;
}

const SEATS: Seat[] = [0, 1];

export function finish(play: Play, winner: Seat | 'draw', reason: EndReason): void {
  play.state.phase = 'over';
  play.state.result = { winner, reason };
  play.events.push({ type: 'gameOver', result: play.state.result });
}

/** Unit ids count up, so they tell which of two units arrived first. */
const arrival = (a: Unit, b: Unit): number => a.deployedOn - b.deployedOn || Number(a.id.slice(1)) - Number(b.id.slice(1));

/**
 * Removes every destroyed unit together, ends the game if a leader has fallen, then carries out the Last Stands: the
 * active player's first, in the order the units were deployed. A Last Stand that destroys more units settles those first.
 */
export function settle(play: Play): void {
  const { state, events, content } = play;
  if (state.phase === 'over') return;
  const lastStands: { seat: Seat; unit: Unit; ability: Ability }[] = [];
  for (const seat of [state.active, otherSeat(state.active)]) {
    const player = state.players[seat];
    const destroyed = player.units.filter((u) => unitStats(u, player.units, content).toughness <= 0);
    if (destroyed.length === 0) continue;
    player.units = player.units.filter((u) => !destroyed.includes(u));
    player.lostUnitOn = state.turn;
    for (const unit of destroyed) events.push({ type: 'unitDestroyed', seat, unit: unit.id, card: unit.card });
    for (const unit of destroyed.sort(arrival)) {
      const ability = unitCard(unit, content).lastStand;
      if (ability) lastStands.push({ seat, unit, ability });
    }
  }
  const fallen = SEATS.filter((seat) => state.players[seat].life <= 0);
  if (fallen.length === 2) finish(play, 'draw', 'life');
  else if (fallen.length === 1) finish(play, otherSeat(fallen[0]), 'life');
  for (const { seat, unit, ability } of lastStands) runOwn(play, seat, unit, 'lastStand', ability);
}

const ownerOf = (state: GameState, id: TargetId): Seat | undefined => SEATS.find((seat) => state.players[seat].units.some((u) => u.id === id));

function findUnit(state: GameState, id: TargetId): Unit | undefined {
  return state.players[0].units.find((u) => u.id === id) ?? state.players[1].units.find((u) => u.id === id);
}

function statsOf(play: Play, id: TargetId): UnitStats {
  const row = play.state.players[ownerOf(play.state, id)!].units;
  return unitStats(row.find((u) => u.id === id)!, row, play.content);
}

const leaderSeat = (id: TargetId): Seat | undefined => SEATS.find((seat) => leaderTarget(seat) === id);

function loseKeyword(play: Play, id: TargetId, keyword: Keyword): void {
  findUnit(play.state, id)!.lost.push(keyword);
  play.events.push({ type: 'keywordLost', unit: id, keyword });
}

/** Deals one hit and returns how much of it landed. */
function damage(play: Play, target: TargetId, amount: number, cause: 'attack' | 'effect' | 'attrition'): number {
  if (amount <= 0) return 0;
  const seat = leaderSeat(target);
  let landed = amount;
  if (seat !== undefined) {
    play.state.players[seat].life -= amount;
  } else {
    const { keywords } = statsOf(play, target);
    if (keywords.includes('dugIn')) {
      loseKeyword(play, target, 'dugIn');
      return 0;
    }
    const armor = keywords.includes('armor2') ? 2 : keywords.includes('armor1') ? 1 : 0;
    landed = Math.max(1, amount - armor);
    findUnit(play.state, target)!.damage += landed;
  }
  play.events.push({ type: 'damaged', target, amount: landed, cause });
  return landed;
}

function restore(play: Play, target: TargetId, amount: number): void {
  const seat = leaderSeat(target);
  let restored: number;
  if (seat !== undefined) {
    const player = play.state.players[seat];
    // A battle saved before starting life came down can have a leader above the most they can have now.
    restored = Math.max(0, Math.min(amount, mostLife(play.state, seat, play.content) - player.life));
    player.life += restored;
  } else {
    const unit = findUnit(play.state, target)!;
    restored = Math.min(amount, unit.damage);
    unit.damage -= restored;
  }
  if (restored > 0) play.events.push({ type: 'restored', target, amount: restored });
}

/** Puts a card in a player's hand. The caller has checked there is room. */
function takeCard(play: Play, seat: Seat, card: string, type: 'cardDrawn' | 'cardGiven'): void {
  const player = play.state.players[seat];
  const held = { id: `c${player.nextCard++}`, card };
  player.hand.push(held);
  play.events.push({ type, seat, card: held });
}

export function draw(play: Play, seat: Seat): void {
  const player = play.state.players[seat];
  const card = player.deck.pop();
  if (card === undefined) {
    player.attrition += 1;
    damage(play, leaderTarget(seat), player.attrition, 'attrition');
    settle(play);
  } else if (player.hand.length >= play.content.rules.handLimit) {
    play.events.push({ type: 'cardDiscarded', seat, card });
  } else {
    takeCard(play, seat, card, 'cardDrawn');
  }
}

/** How an ability is being used. */
interface Use {
  /** What the player chose. */
  target?: TargetId;
  /** The unit whose ability it is, if it is a unit's. */
  self?: TargetId;
  /** Added to every hit. */
  extraDamage?: number;
}

/** Everything an effect reaches. */
function reached(play: Play, seat: Seat, to: Reach, { target, self }: Use): TargetId[] {
  const { state } = play;
  if (to === 'yourLeader') return [leaderTarget(seat)];
  if (to === 'enemyLeader') return [leaderTarget(otherSeat(seat))];
  if (to === 'target' || to === 'self') {
    const id = to === 'target' ? target : self;
    // An earlier effect of the same card may have destroyed it.
    return id !== undefined && (leaderSeat(id) !== undefined || findUnit(state, id)) ? [id] : [];
  }
  const view = viewFor(state, seat);
  if ('all' in to) return everythingIn(to.all, view);
  if ('others' in to) return everythingIn(to.others, view).filter((id) => id !== self);
  const group = everythingIn(to.random, view);
  if (group.length <= to.count) return group;
  const mixed = [...group];
  shuffle(state.rng, mixed);
  const targets = group.filter((id) => mixed.indexOf(id) < to.count);
  play.events.push({ type: 'pickedAtRandom', targets });
  return targets;
}

function holds(condition: Condition, state: GameState, seat: Seat, content: Content): boolean {
  if (condition === 'enemyLostUnit') return state.players[otherSeat(seat)].lostUnitOn === state.turn;
  return state.players[seat].units.some((u) => unitCard(u, content).type === condition.have);
}

/** Sends a unit back to its owner's hand as a fresh card, or discards it if that hand is full. */
function returnToHand(play: Play, id: TargetId, discount: number): void {
  const { state, content } = play;
  const seat = ownerOf(state, id)!;
  const player = state.players[seat];
  const { card } = findUnit(state, id)!;
  player.units = player.units.filter((u) => u.id !== id);
  const full = player.hand.length >= content.rules.handLimit;
  const held: HandCard | null = full ? null : { id: `c${player.nextCard++}`, card, ...(discount > 0 ? { discount } : {}) };
  if (held) player.hand.push(held);
  play.events.push({ type: 'returned', seat, unit: id, card, held, full });
}

/** Gives a unit keywords that it keeps. */
function giveForGood(play: Play, unit: Unit, keywords: Keyword[]): void {
  const buff: Buff = { strength: 0, toughness: 0, keywords: [...keywords], lasts: 'forGood' };
  unit.buffs.push(buff);
  play.events.push({ type: 'buffed', unit: unit.id, ...buff, keywords: [...keywords] });
}

/** Puts a new unit in the row, with whatever the battle's own rules give to units like it. */
export function arrive(play: Play, seat: Seat, card: string, slot: number, keywords: Keyword[] = []): Unit {
  const { state, events, content } = play;
  const unit = freshUnit(`u${state.nextUnit++}`, card, state.turn);
  state.players[seat].units.splice(slot, 0, unit);
  events.push({ type: 'unitDeployed', seat, unit: unit.id, card, slot });
  if (keywords.length > 0) giveForGood(play, unit, keywords);
  for (const gift of sideRules(state, seat).gives ?? []) if (isOfType(unitCard(unit, content), gift.type)) giveForGood(play, unit, gift.keywords);
  return unit;
}

function deployExtra(play: Play, seat: Seat, card: string): void {
  const { units } = play.state.players[seat];
  if (units.length < play.content.rules.boardLimit) arrive(play, seat, card, units.length);
}

function runEffect(play: Play, seat: Seat, effect: Effect, use: Use): void {
  const { state, events, content } = play;
  const player = state.players[seat];
  if (effect.if && !holds(effect.if, state, seat, content)) return;
  const ids = 'to' in effect ? reached(play, seat, effect.to, use) : [];
  switch (effect.do) {
    case 'damage':
      for (const id of ids) {
        const unit = findUnit(state, id);
        const { amount } = effect.instead && unit && isOfType(unitCard(unit, content), effect.instead.type) ? effect.instead : effect;
        damage(play, id, amount + (use.extraDamage ?? 0), 'effect');
      }
      return;
    case 'destroy':
      // Settling comes straight after and sends it away, which is when the event is made.
      for (const id of ids) findUnit(state, id)!.damage = Math.max(findUnit(state, id)!.damage, statsOf(play, id).maxToughness);
      return;
    case 'restore':
      for (const id of ids) restore(play, id, effect.amount === 'full' ? Infinity : effect.amount);
      return;
    case 'buff':
    case 'giveKeyword':
      for (const id of ids) {
        const unit = findUnit(state, id);
        if (!unit) continue;
        const buff: Buff = {
          ...(effect.do === 'buff' ? { strength: effect.strength ?? 0, toughness: effect.toughness ?? 0, keywords: [] } : { strength: 0, toughness: 0, keywords: [effect.keyword] }),
          lasts: effect.lasts,
          ...(effect.lasts === 'untilYourNextTurn' ? { until: state.turn + (seat === state.active ? 2 : 1) } : {}),
        };
        unit.buffs.push(buff);
        // Being given a keyword again brings back one that was used up.
        unit.lost = unit.lost.filter((k) => !buff.keywords.includes(k));
        events.push({ type: 'buffed', unit: id, ...buff, keywords: [...buff.keywords] });
      }
      return;
    case 'suppress':
      for (const id of ids) {
        const unit = findUnit(state, id)!;
        unit.suppressedOn = state.turn + (ownerOf(state, id) === state.active ? 2 : 1);
        events.push({ type: 'suppressed', unit: id, turn: unit.suppressedOn });
      }
      return;
    case 'readyAgain':
      for (const id of ids) {
        findUnit(state, id)!.attackedOn = 0;
        events.push({ type: 'readied', unit: id });
      }
      return;
    case 'returnToHand':
      for (const id of ids) returnToHand(play, id, effect.discount);
      return;
    case 'deploy':
      for (let i = 0; i < effect.amount; i++) deployExtra(play, seat, effect.card);
      return;
    case 'draw':
      for (let i = 0; i < effect.amount && state.phase !== 'over'; i++) draw(play, seat);
      return;
    case 'gainSupply':
      player.supply += effect.amount;
      events.push({ type: 'supplyGained', seat, amount: effect.amount });
      return;
    case 'raiseMaxSupply': {
      const amount = Math.min(effect.amount, mostSupply(state, seat, content) - player.maxSupply);
      if (amount <= 0) return;
      player.maxSupply += amount;
      events.push({ type: 'maxSupplyRaised', seat, amount });
      return;
    }
    case 'discountHand': {
      // A computer player thinks ahead with cards it cannot see, and those have no entry in the content.
      const held = player.hand.filter((c) => content.cards[c.card]?.kind === 'unit');
      for (const card of held) card.discount = (card.discount ?? 0) + effect.amount;
      if (held.length > 0) events.push({ type: 'handDiscounted', seat, cards: held.map((c) => c.id), amount: effect.amount });
      return;
    }
    case 'discountNext': {
      const { amount, type } = effect;
      if (player.discounts.some((d) => !d.always && d.type === type && d.amount >= amount)) return;
      const discount: Discount = { amount, ...(type ? { type } : {}) };
      player.discounts = [...player.discounts.filter((d) => d.always || d.type !== type), discount];
      events.push({ type: 'discountWaiting', seat, discount: { ...discount } });
      return;
    }
  }
}

/** Runs an ability's effects in order, settling after each. Does nothing once the game is over. */
function runAbility(play: Play, seat: Seat, ability: Ability, use: Use): void {
  for (const effect of ability.effects) {
    if (play.state.phase === 'over') return;
    runEffect(play, seat, effect, use);
    settle(play);
  }
}

/** Runs an ability that is a unit's own, and says whose it is if anything came of it. */
function runOwn(play: Play, seat: Seat, { id, card }: Unit, when: 'deploy' | 'endOfTurn' | 'lastStand', ability: Ability, target?: TargetId): void {
  const { events } = play;
  events.push({ type: 'abilityUsed', seat, unit: id, card, when });
  const before = events.length;
  runAbility(play, seat, ability, { target, self: id });
  if (events.length === before) events.pop();
}

export function playCard(play: Play, seat: Seat, id: string, target: TargetId | undefined, slot: number | undefined): void {
  const { state, events, content } = play;
  const player = state.players[seat];
  const index = player.hand.findIndex((c) => c.id === id);
  const [held] = player.hand.splice(index, 1);
  const card = content.cards[held.card];
  const cost = costOf(held, player.discounts, content);
  player.supply -= cost;
  events.push({ type: 'cardPlayed', seat, id, card: card.id, cost, target: target ?? null });

  if (card.kind === 'operation') {
    runAbility(play, seat, card.play, { target });
    return;
  }
  const used = player.discounts.filter((d) => !d.always && discountFits(d, card));
  for (const discount of used) events.push({ type: 'discountUsed', seat, discount });
  player.discounts = player.discounts.filter((d) => !used.includes(d));
  const unit = arrive(play, seat, card.id, slot ?? player.units.length);
  if (card.deploy) runOwn(play, seat, unit, 'deploy', card.deploy, target);
}

export function attack(play: Play, seat: Seat, id: string, target: TargetId): void {
  const { state, events } = play;
  findUnit(state, id)!.attackedOn = state.turn;
  events.push({ type: 'attacked', seat, unit: id, target });
  const attacker = statsOf(play, id);
  if (attacker.keywords.includes('concealed')) loseKeyword(play, id, 'concealed');

  if (leaderSeat(target) !== undefined) {
    // A leader does not hit back.
    damage(play, target, attacker.strength, 'attack');
    settle(play);
    return;
  }
  // Both hits are worked out before either lands: combat is simultaneous, unless the defender has Ambush.
  const defender = statsOf(play, target);
  const returned = attacker.keywords.includes('bombard') ? 0 : defender.strength;
  const ambush = returned > 0 && defender.keywords.includes('ambush');
  if (ambush) {
    events.push({ type: 'ambushed', unit: target, target: id });
    damage(play, id, returned, 'attack');
    if (statsOf(play, id).toughness <= 0) return settle(play);
  }
  const extra = damage(play, target, attacker.strength, 'attack') - defender.toughness;
  if (!ambush) damage(play, id, returned, 'attack');
  if (attacker.keywords.includes('overrun')) damage(play, leaderTarget(otherSeat(seat)), extra, 'attack');
  settle(play);
}

export function useDirective(play: Play, seat: Seat, target: TargetId | undefined): void {
  const player = play.state.players[seat];
  const { cost, ability } = play.content.leaders[player.leader].directive;
  player.supply -= cost;
  player.directiveUsed = true;
  play.events.push({ type: 'directiveUsed', seat, cost, target: target ?? null });
  runAbility(play, seat, ability, { target, extraDamage: directiveDamage(player.units, play.content) });
}

export function startTurn(play: Play, seat: Seat): void {
  const { state, events, content } = play;
  const { drawsEvery = 1 } = sideRules(state, seat);
  state.active = seat;
  state.turn += 1;
  const player = state.players[seat];
  player.maxSupply = Math.min(mostSupply(state, seat, content), player.maxSupply + 1);
  player.supply = player.maxSupply;
  player.directiveUsed = false;
  for (const { units } of state.players) for (const unit of units) unit.buffs = unit.buffs.filter((b) => b.until !== state.turn);
  events.push({ type: 'turnStarted', seat, turn: state.turn, supply: player.supply });
  // Losing extra Toughness can destroy a damaged unit.
  settle(play);
  if (state.phase === 'over') return;
  if ((ownTurn(state.turn) - 1) % drawsEvery === 0) draw(play, seat);
  else events.push({ type: 'drawMissed', seat });
}

export function endTurn(play: Play, seat: Seat): void {
  const { state, events, content } = play;
  for (const { id } of [...state.players[seat].units]) {
    const unit = state.players[seat].units.find((u) => u.id === id);
    const ability = unit && unitCard(unit, content).endOfTurn;
    if (ability) runOwn(play, seat, unit, 'endOfTurn', ability);
  }
  if (state.result) return;
  for (const player of state.players) {
    for (const unit of player.units) unit.buffs = unit.buffs.filter((b) => b.lasts !== 'thisTurn');
  }
  events.push({ type: 'turnEnded', seat });
  // Here too, losing extra Toughness can destroy a unit.
  settle(play);
  if (state.phase === 'over') return;
  // This turn still counts as going on, so it was the last one that had to be held out.
  if (turnsToHold(state, otherSeat(seat)) === 1) return finish(play, otherSeat(seat), 'held');
  startTurn(play, otherSeat(seat));
}

/** Sets cards aside, draws as many, then shuffles the others back in, so a swapped card cannot come straight back. */
export function swapCards(play: Play, seat: Seat, ids: string[]): void {
  const { state, events, content } = play;
  const player = state.players[seat];
  const aside = player.hand.filter((c) => ids.includes(c.id)).map((c) => c.card);
  player.hand = player.hand.filter((c) => !ids.includes(c.id));
  player.swapped = true;
  events.push({ type: 'cardsSwapped', seat, count: aside.length });
  for (let i = 0; i < aside.length; i++) draw(play, seat);
  if (aside.length > 0) {
    player.deck.push(...aside);
    shuffle(state.rng, player.deck);
  }

  if (!state.players.every((p) => p.swapped)) return;
  state.phase = 'main';
  events.push({ type: 'gameStarted', first: state.first });
  const extra = content.rules.secondPlayerCard;
  if (extra !== null) takeCard(play, otherSeat(state.first), extra, 'cardGiven');
  startTurn(play, state.first);
}
