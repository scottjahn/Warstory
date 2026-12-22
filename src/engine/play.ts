/** What happens in a game. Functions here change the state they are given; `game.ts` hands them a copy. */
import { shuffle } from './rng';
import { targetsIn } from './legal';
import type { Ability, Content, Effect, EndReason, GameEvent, GameState, Reach, Seat, TargetId, Unit } from './types';
import { leaderTarget, otherSeat, unitStats } from './units';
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

/** Removes every destroyed unit together, then ends the game if a leader has fallen. */
export function settle(play: Play): void {
  const { state, events, content } = play;
  if (state.phase === 'over') return;
  for (const seat of [state.active, otherSeat(state.active)]) {
    const player = state.players[seat];
    const destroyed = player.units.filter((u) => unitStats(u, content).toughness <= 0);
    if (destroyed.length === 0) continue;
    player.units = player.units.filter((u) => !destroyed.includes(u));
    for (const unit of destroyed) events.push({ type: 'unitDestroyed', seat, unit: unit.id, card: unit.card });
  }
  const fallen = SEATS.filter((seat) => state.players[seat].life <= 0);
  if (fallen.length === 2) finish(play, 'draw', 'life');
  else if (fallen.length === 1) finish(play, otherSeat(fallen[0]), 'life');
}

function findUnit(state: GameState, id: TargetId): Unit | undefined {
  return state.players[0].units.find((u) => u.id === id) ?? state.players[1].units.find((u) => u.id === id);
}

const leaderSeat = (id: TargetId): Seat | undefined => SEATS.find((seat) => leaderTarget(seat) === id);

function damage(play: Play, target: TargetId, amount: number, cause: 'attack' | 'effect' | 'attrition'): void {
  if (amount <= 0) return;
  const seat = leaderSeat(target);
  if (seat !== undefined) play.state.players[seat].life -= amount;
  else findUnit(play.state, target)!.damage += amount;
  play.events.push({ type: 'damaged', target, amount, cause });
}

function restore(play: Play, target: TargetId, amount: number): void {
  const seat = leaderSeat(target);
  let restored: number;
  if (seat !== undefined) {
    const player = play.state.players[seat];
    restored = Math.min(amount, play.content.rules.startingLife - player.life);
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

function reached(play: Play, seat: Seat, to: Reach, target: TargetId | undefined): TargetId[] {
  if (to !== 'target') return targetsIn(to.all, viewFor(play.state, seat));
  // An earlier effect of the same card may have destroyed the target.
  if (target === undefined || (leaderSeat(target) === undefined && !findUnit(play.state, target))) return [];
  return [target];
}

function runEffect(play: Play, seat: Seat, effect: Effect, target: TargetId | undefined): void {
  switch (effect.do) {
    case 'damage':
      for (const id of reached(play, seat, effect.to, target)) damage(play, id, effect.amount, 'effect');
      return;
    case 'restore':
      for (const id of reached(play, seat, effect.to, target)) restore(play, id, effect.amount);
      return;
    case 'buff':
    case 'giveKeyword':
      for (const id of reached(play, seat, effect.to, target)) {
        const unit = findUnit(play.state, id);
        if (!unit) continue;
        const buff =
          effect.do === 'buff'
            ? { strength: effect.strength ?? 0, toughness: effect.toughness ?? 0, keywords: [], lasts: effect.lasts }
            : { strength: 0, toughness: 0, keywords: [effect.keyword], lasts: effect.lasts };
        unit.buffs.push(buff);
        play.events.push({ type: 'buffed', unit: id, ...buff, keywords: [...buff.keywords] });
      }
      return;
    case 'draw':
      for (let i = 0; i < effect.amount && play.state.phase !== 'over'; i++) draw(play, seat);
      return;
    case 'gainSupply':
      play.state.players[seat].supply += effect.amount;
      play.events.push({ type: 'supplyGained', seat, amount: effect.amount });
      return;
  }
}

/** Runs an ability's effects in order, clearing away destroyed units after each. */
function runAbility(play: Play, seat: Seat, ability: Ability, target: TargetId | undefined): void {
  for (const effect of ability.effects) {
    runEffect(play, seat, effect, target);
    settle(play);
    if (play.state.phase === 'over') return;
  }
}

export function playCard(play: Play, seat: Seat, id: string, target: TargetId | undefined, slot: number | undefined): void {
  const { state, events, content } = play;
  const player = state.players[seat];
  const index = player.hand.findIndex((c) => c.id === id);
  const card = content.cards[player.hand[index].card];
  player.hand.splice(index, 1);
  player.supply -= card.cost;
  events.push({ type: 'cardPlayed', seat, id, card: card.id, cost: card.cost, target: target ?? null });

  if (card.kind === 'operation') {
    runAbility(play, seat, card.play, target);
    return;
  }
  const at = slot ?? player.units.length;
  const unit: Unit = { id: `u${state.nextUnit++}`, card: card.id, damage: 0, buffs: [], deployedOn: state.turn, attackedOn: 0 };
  player.units.splice(at, 0, unit);
  events.push({ type: 'unitDeployed', seat, unit: unit.id, card: card.id, slot: at });
  if (card.deploy) runAbility(play, seat, card.deploy, target);
}

export function attack(play: Play, seat: Seat, id: string, target: TargetId): void {
  const { state, events, content } = play;
  const attacker = findUnit(state, id)!;
  attacker.attackedOn = state.turn;
  events.push({ type: 'attacked', seat, unit: id, target });

  // Both hits are worked out before either lands: combat is simultaneous. A leader does not hit back.
  const defender = findUnit(state, target);
  const dealt = unitStats(attacker, content).strength;
  const returned = defender ? unitStats(defender, content).strength : 0;
  damage(play, target, dealt, 'attack');
  damage(play, id, returned, 'attack');
  settle(play);
}

export function useDirective(play: Play, seat: Seat, target: TargetId | undefined): void {
  const player = play.state.players[seat];
  const { cost, ability } = play.content.leaders[player.leader].directive;
  player.supply -= cost;
  player.directiveUsed = true;
  play.events.push({ type: 'directiveUsed', seat, cost, target: target ?? null });
  runAbility(play, seat, ability, target);
}

export function startTurn(play: Play, seat: Seat): void {
  const { state, events, content } = play;
  state.active = seat;
  state.turn += 1;
  const player = state.players[seat];
  player.maxSupply = Math.min(content.rules.maxSupply, player.maxSupply + 1);
  player.supply = player.maxSupply;
  player.directiveUsed = false;
  events.push({ type: 'turnStarted', seat, turn: state.turn, supply: player.supply });
  draw(play, seat);
}

export function endTurn(play: Play, seat: Seat): void {
  const { state, events } = play;
  for (const player of state.players) {
    for (const unit of player.units) unit.buffs = unit.buffs.filter((b) => b.lasts !== 'thisTurn');
  }
  events.push({ type: 'turnEnded', seat });
  // Losing extra Toughness can destroy a damaged unit.
  settle(play);
  if (state.phase !== 'over') startTurn(play, otherSeat(seat));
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
