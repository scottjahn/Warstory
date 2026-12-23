/**
 * What a player may do. Everything here works from a PlayerView, so whether a command is legal can never depend on
 * something that player cannot see.
 */
import type { Ability, Command, Content, Effect, HandCard, PlayerView, RuleCode, RuleError, TargetGroup, TargetId, Unit } from './types';
import { costOf, hasKeyword, isOfType, leaderTarget, mostSupply, otherSeat, unitCard, unitStats } from './units';

const refuse = (code: RuleCode, message: string): RuleError => ({ code, message });

/** Everything in a group, seen by the player whose view this is. Concealed units count: this is what "all" reaches. */
export function everythingIn(group: TargetGroup, view: PlayerView): TargetId[] {
  const own = view.you.units.map((u) => u.id);
  const enemy = view.opponent.units.map((u) => u.id);
  switch (group) {
    case 'unit':
      return [...own, ...enemy];
    case 'friendlyUnit':
      return own;
    case 'enemyUnit':
      return enemy;
    case 'friendlyUnitOrLeader':
      return [...own, leaderTarget(view.seat)];
    case 'enemyUnitOrLeader':
      return [...enemy, leaderTarget(otherSeat(view.seat))];
  }
}

/** The enemy units a player may attack or choose. Guard does nothing on a unit that is Concealed. */
const seenEnemies = (view: PlayerView, content: Content): Unit[] => view.opponent.units.filter((u) => !hasKeyword(u, 'concealed', view.opponent.units, content));

/** What the player may choose for an ability that asks for a target. */
export function choicesFor(ability: Ability, view: PlayerView, content: Content): TargetId[] {
  if (!ability.target) return [];
  const { type, hasAttacked } = ability.only ?? {};
  const units = [...view.you.units, ...seenEnemies(view, content)];
  return everythingIn(ability.target, view).filter((id) => {
    if (id === leaderTarget(view.seat) || id === leaderTarget(otherSeat(view.seat))) return true;
    const unit = units.find((u) => u.id === id);
    return unit !== undefined && (!type || isOfType(unitCard(unit, content), type)) && (!hasAttacked || unit.attackedOn === view.turn);
  });
}

/** What an attack could be aimed at: units with Guard if there are any, otherwise everything in sight. */
export function attackTargets(view: PlayerView, content: Content): TargetId[] {
  const seen = seenEnemies(view, content);
  const guards = seen.filter((u) => hasKeyword(u, 'guard', view.opponent.units, content));
  if (guards.length > 0) return guards.map((u) => u.id);
  return [...seen.map((u) => u.id), leaderTarget(otherSeat(view.seat))];
}

/** Why one of the player's units cannot attack now, or null if it can. */
export function attackBar(unit: Unit, view: PlayerView, content: Content): RuleError | null {
  if (unit.attackedOn === view.turn) return refuse('alreadyAttacked', 'This unit has already attacked this turn.');
  if (unit.suppressedOn === view.turn) return refuse('suppressed', 'This unit is Suppressed and cannot attack this turn.');
  const { strength, keywords } = unitStats(unit, view.you.units, content);
  if (unit.deployedOn === view.turn && !keywords.includes('blitz')) return refuse('justDeployed', 'This unit has just arrived. It can attack next turn.');
  if (strength === 0) return refuse('noStrength', 'A unit with no Strength cannot attack.');
  return null;
}

/** Why an effect would be Supply thrown away, or null. Only for effects on the player's own side, which never surprise. */
function waste(effect: Effect, view: PlayerView, content: Content): RuleError | null {
  const { you, seat } = view;
  const { rules, cards } = content;
  const most = mostSupply(view, seat, content);
  switch (effect.do) {
    case 'deploy':
      return you.units.length >= rules.boardLimit ? refuse('boardFull', `You already have ${rules.boardLimit} units in play.`) : null;
    case 'raiseMaxSupply':
      return you.maxSupply >= most ? refuse('pointless', `Your maximum Supply is already ${most}.`) : null;
    case 'discountHand':
      return you.hand.some((c) => cards[c.card]?.kind === 'unit') ? null : refuse('pointless', 'You have no units in your hand.');
    case 'discountNext':
      return you.discounts.some((d) => !d.always && d.type === effect.type && d.amount >= effect.amount) ? refuse('pointless', `Your next unit already costs ${effect.amount} less.`) : null;
    default:
      return null;
  }
}

/** Why a card or Directive would do nothing at all, or null if any part of it might do something. */
function wasteBar(ability: Ability, view: PlayerView, content: Content): RuleError | null {
  const reasons = ability.effects.map((effect) => waste(effect, view, content));
  return reasons.every((r) => r !== null) ? (reasons[0] ?? null) : null;
}

/** Why a card in hand cannot be paid for or has nothing to act on, or null. */
function useBar(held: HandCard, view: PlayerView, content: Content): RuleError | null {
  const card = content.cards[held.card];
  const cost = costOf(held, view.you.discounts, content);
  if (cost > view.you.supply) return refuse('notEnoughSupply', `This costs ${cost} Supply and you have ${view.you.supply}.`);
  if (card.kind === 'unit') {
    if (view.you.units.length >= content.rules.boardLimit) return refuse('boardFull', `You already have ${content.rules.boardLimit} units in play.`);
  } else if (card.play.target && choicesFor(card.play, view, content).length === 0) {
    return refuse('needsTarget', 'There is nothing to use this on.');
  } else {
    return wasteBar(card.play, view, content);
  }
  return null;
}

/** Why the player cannot use their Directive now, or null. */
function directiveBar(view: PlayerView, content: Content): RuleError | null {
  const { cost, ability } = content.leaders[view.you.leader].directive;
  if (view.you.directiveUsed) return refuse('directiveUsed', 'You have already used your Directive this turn.');
  if (cost > view.you.supply) return refuse('notEnoughSupply', `Your Directive costs ${cost} Supply and you have ${view.you.supply}.`);
  if (ability.target && choicesFor(ability, view, content).length === 0) return refuse('needsTarget', 'There is nothing to use this on.');
  return wasteBar(ability, view, content);
}

function checkTarget(ability: Ability | undefined, target: TargetId | undefined, optional: boolean, view: PlayerView, content: Content): RuleError | null {
  if (!ability?.target) return target === undefined ? null : refuse('badTarget', 'This does not take a target.');
  if (target === undefined) return optional ? null : refuse('needsTarget', 'Choose a target.');
  if (choicesFor(ability, view, content).includes(target)) return null;
  const hidden = view.opponent.units.some((u) => u.id === target) && everythingIn(ability.target, view).includes(target) && !seenEnemies(view, content).some((u) => u.id === target);
  return hidden ? refuse('concealed', 'A Concealed unit cannot be chosen until it attacks.') : refuse('badTarget', 'This cannot be used on that.');
}

/** Why a command is refused, or null if it is legal. */
export function validate(view: PlayerView, command: Command, content: Content): RuleError | null {
  if (view.phase === 'over') return refuse('gameOver', 'The game is over.');
  if (command.type === 'concede') return null;

  if (command.type === 'swap') {
    if (view.phase !== 'swap' || view.you.swapped) return refuse('notNow', 'You can no longer swap your opening cards.');
    const held = view.you.hand.map((c) => c.id);
    const unique = new Set(command.cards).size === command.cards.length;
    return unique && command.cards.every((id) => held.includes(id)) ? null : refuse('badSwap', 'Choose cards from your opening hand.');
  }

  if (view.phase === 'swap') return refuse('notNow', 'Both players must settle their opening cards first.');
  if (view.active !== view.seat) return refuse('notYourTurn', 'It is not your turn.');

  switch (command.type) {
    case 'play': {
      const held = view.you.hand.find((c) => c.id === command.card);
      if (!held) return refuse('noSuchCard', 'That card is not in your hand.');
      const card = content.cards[held.card];
      const bar = useBar(held, view, content);
      if (bar) return bar;
      if (command.slot !== undefined) {
        const slots = card.kind === 'unit' ? view.you.units.length : -1;
        if (!Number.isInteger(command.slot) || command.slot < 0 || command.slot > slots) return refuse('badSlot', 'A unit cannot go there.');
      }
      // A unit may arrive without using its Deploy effect; an operation is nothing but its effect.
      return card.kind === 'unit' ? checkTarget(card.deploy, command.target, true, view, content) : checkTarget(card.play, command.target, false, view, content);
    }
    case 'attack': {
      const unit = view.you.units.find((u) => u.id === command.unit);
      if (!unit) return refuse('noSuchUnit', 'You have no such unit in play.');
      const bar = attackBar(unit, view, content);
      if (bar) return bar;
      if (attackTargets(view, content).includes(command.target)) return null;
      const enemy = view.opponent.units.find((u) => u.id === command.target);
      if (enemy && hasKeyword(enemy, 'concealed', view.opponent.units, content)) return refuse('concealed', 'A Concealed unit cannot be attacked until it attacks.');
      return enemy || command.target === leaderTarget(otherSeat(view.seat)) ? refuse('guarded', 'A unit with Guard must be attacked first.') : refuse('badTarget', 'That cannot be attacked.');
    }
    case 'directive': {
      const { ability } = content.leaders[view.you.leader].directive;
      return directiveBar(view, content) ?? checkTarget(ability, command.target, false, view, content);
    }
    case 'endTurn':
      return null;
  }
}

/** Every way to pick some of the cards, including none. */
function subsets(ids: string[]): string[][] {
  return ids.reduce<string[][]>((sets, id) => [...sets, ...sets.map((s) => [...s, id])], [[]]);
}

/**
 * Every legal command, except that conceding is left out (it is always possible) and units are placed at the right end.
 * Empty when it is not this player's move.
 */
export function legalCommands(view: PlayerView, content: Content): Command[] {
  if (view.phase === 'over') return [];
  if (view.phase === 'swap') return view.you.swapped ? [] : subsets(view.you.hand.map((c) => c.id)).map((cards) => ({ type: 'swap', cards }));
  if (view.active !== view.seat) return [];

  const commands: Command[] = [];
  for (const held of view.you.hand) {
    const card = content.cards[held.card];
    if (useBar(held, view, content)) continue;
    const ability = card.kind === 'unit' ? card.deploy : card.play;
    if (card.kind === 'unit' || !ability?.target) commands.push({ type: 'play', card: held.id });
    if (ability?.target) for (const target of choicesFor(ability, view, content)) commands.push({ type: 'play', card: held.id, target });
  }

  const targets = attackTargets(view, content);
  for (const unit of view.you.units) {
    if (attackBar(unit, view, content)) continue;
    for (const target of targets) commands.push({ type: 'attack', unit: unit.id, target });
  }

  const { ability } = content.leaders[view.you.leader].directive;
  if (!directiveBar(view, content)) {
    if (!ability.target) commands.push({ type: 'directive' });
    else for (const target of choicesFor(ability, view, content)) commands.push({ type: 'directive', target });
  }

  commands.push({ type: 'endTurn' });
  return commands;
}
