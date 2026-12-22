/**
 * What a player may do. Everything here works from a PlayerView, so whether a command is legal can never depend on
 * something that player cannot see.
 */
import type { Ability, Card, Command, Content, PlayerView, RuleCode, RuleError, TargetGroup, TargetId, Unit } from './types';
import { hasKeyword, leaderTarget, otherSeat, unitStats } from './units';

const refuse = (code: RuleCode, message: string): RuleError => ({ code, message });

/** Everything in a group, seen by the player whose view this is. */
export function targetsIn(group: TargetGroup, view: PlayerView): TargetId[] {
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
  }
}

/** What an enemy attack could be aimed at: units with Guard if there are any, otherwise everything. */
export function attackTargets(view: PlayerView, content: Content): TargetId[] {
  const guards = view.opponent.units.filter((u) => hasKeyword(u, 'guard', content));
  if (guards.length > 0) return guards.map((u) => u.id);
  return [...view.opponent.units.map((u) => u.id), leaderTarget(otherSeat(view.seat))];
}

/** Why one of the player's units cannot attack now, or null if it can. */
export function attackBar(unit: Unit, view: PlayerView, content: Content): RuleError | null {
  if (unit.attackedOn === view.turn) return refuse('alreadyAttacked', 'This unit has already attacked this turn.');
  if (unit.deployedOn === view.turn && !hasKeyword(unit, 'blitz', content))
    return refuse('justDeployed', 'This unit has just arrived. It can attack next turn.');
  if (unitStats(unit, content).strength === 0) return refuse('noStrength', 'A unit with no Strength cannot attack.');
  return null;
}

/** Why a card or the Directive cannot be paid for or has nothing to act on, or null. */
function useBar(card: Card, view: PlayerView, content: Content): RuleError | null {
  if (card.cost > view.you.supply) return refuse('notEnoughSupply', `This costs ${card.cost} Supply and you have ${view.you.supply}.`);
  if (card.kind === 'unit') {
    if (view.you.units.length >= content.rules.boardLimit) return refuse('boardFull', `You already have ${content.rules.boardLimit} units in play.`);
  } else if (card.play.target && targetsIn(card.play.target, view).length === 0) {
    return refuse('needsTarget', 'There is nothing to use this on.');
  }
  return null;
}

function checkTarget(ability: Ability | undefined, target: TargetId | undefined, optional: boolean, view: PlayerView): RuleError | null {
  if (!ability?.target) return target === undefined ? null : refuse('badTarget', 'This does not take a target.');
  if (target === undefined) return optional ? null : refuse('needsTarget', 'Choose a target.');
  return targetsIn(ability.target, view).includes(target) ? null : refuse('badTarget', 'This cannot be used on that.');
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
      const bar = useBar(card, view, content);
      if (bar) return bar;
      if (command.slot !== undefined) {
        const slots = card.kind === 'unit' ? view.you.units.length : -1;
        if (!Number.isInteger(command.slot) || command.slot < 0 || command.slot > slots) return refuse('badSlot', 'A unit cannot go there.');
      }
      // A unit may arrive without using its Deploy effect; an operation is nothing but its effect.
      return card.kind === 'unit' ? checkTarget(card.deploy, command.target, true, view) : checkTarget(card.play, command.target, false, view);
    }
    case 'attack': {
      const unit = view.you.units.find((u) => u.id === command.unit);
      if (!unit) return refuse('noSuchUnit', 'You have no such unit in play.');
      const bar = attackBar(unit, view, content);
      if (bar) return bar;
      if (attackTargets(view, content).includes(command.target)) return null;
      const exists = command.target === leaderTarget(otherSeat(view.seat)) || view.opponent.units.some((u) => u.id === command.target);
      return exists ? refuse('guarded', 'A unit with Guard must be attacked first.') : refuse('badTarget', 'That cannot be attacked.');
    }
    case 'directive': {
      const { cost, ability } = content.leaders[view.you.leader].directive;
      if (view.you.directiveUsed) return refuse('directiveUsed', 'You have already used your Directive this turn.');
      if (cost > view.you.supply) return refuse('notEnoughSupply', `Your Directive costs ${cost} Supply and you have ${view.you.supply}.`);
      if (ability.target && targetsIn(ability.target, view).length === 0) return refuse('needsTarget', 'There is nothing to use this on.');
      return checkTarget(ability, command.target, false, view);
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
    if (useBar(card, view, content)) continue;
    const ability = card.kind === 'unit' ? card.deploy : card.play;
    if (card.kind === 'unit' || !ability?.target) commands.push({ type: 'play', card: held.id });
    if (ability?.target) for (const target of targetsIn(ability.target, view)) commands.push({ type: 'play', card: held.id, target });
  }

  const targets = attackTargets(view, content);
  for (const unit of view.you.units) {
    if (attackBar(unit, view, content)) continue;
    for (const target of targets) commands.push({ type: 'attack', unit: unit.id, target });
  }

  const { cost, ability } = content.leaders[view.you.leader].directive;
  if (!view.you.directiveUsed && cost <= view.you.supply) {
    if (!ability.target) commands.push({ type: 'directive' });
    else for (const target of targetsIn(ability.target, view)) commands.push({ type: 'directive', target });
  }

  commands.push({ type: 'endTurn' });
  return commands;
}
