/** Finds mistakes in the cards, leaders and decks that no type can catch, because they are read from JSON. */
import { deckProblems, type Ability, type Aura, type Card, type Condition, type Content, type Duration, type Effect, type Reach, type TypeGroup, type UnitType } from '../engine';
import type { Deck, Source } from './index';
import { KEYWORDS, TYPE_NAMES } from './keywords';

const TYPES: UnitType[] = ['infantry', 'tank', 'artillery', 'air', 'naval'];
const GROUPS = ['unit', 'friendlyUnit', 'enemyUnit', 'friendlyUnitOrLeader', 'enemyUnitOrLeader'];
/** What the text must say when a leader can be chosen too. */
const OR_LEADER: Record<string, string> = { friendlyUnitOrLeader: 'a friendly unit or your leader', enemyUnitOrLeader: 'an enemy unit or the enemy leader' };
const COUNTS = ['', 'a', 'two', 'three', 'four'];
const LASTS: [Duration, RegExp][] = [['thisTurn', /this turn/], ['untilYourNextTurn', /until your next turn/]];
const signed = (n = 0) => (n < 0 ? `−${-n}` : `+${n}`);

/** What a card's text has to say for each effect, and a word that may only be there if one of these effects is. */
const WORDING: { [K in Effect['do']]: { says: (effect: Extract<Effect, { do: K }>, all: Effect[]) => string | RegExp; only?: RegExp } } = {
  // "Deal 3 damage to an enemy unit and 3 to the enemy leader."
  damage: { says: (e) => (e.to === 'enemyLeader' ? `${e.amount} to the enemy leader` : e.instead ? `Deal ${e.amount} damage to a unit, or ${e.instead.amount} if it is a ${TYPE_NAMES[e.instead.type]}` : `Deal ${e.amount} damage`), only: /\bDeal \d/ },
  destroy: { says: () => 'Destroy ', only: /\bDestroy / },
  restore: { says: (e) => (e.amount === 'full' ? 'Restore this to full Toughness' : `Restore ${e.amount} life`), only: /\bRestore / },
  buff: { says: (e) => (e.toughness ? `${signed(e.strength)}/${signed(e.toughness)}` : `${signed(e.strength)} Strength`) },
  giveKeyword: { says: (e) => KEYWORDS[e.keyword].name },
  suppress: { says: () => 'Suppress ', only: /\bSuppress / },
  readyAgain: { says: () => 'can attack again', only: /attack again/ },
  returnToHand: { says: (e) => (e.discount > 0 ? `costs ${e.discount} less` : 'to your hand'), only: /to your hand/ },
  deploy: { says: () => 'Deploy ', only: /\bDeploy (a|\d|two|three)/ },
  // Two draws in a row read as one: "Draw a card. If ..., draw 2 instead."
  draw: { says: (e, all) => (e.if ? `draw ${all.reduce((n, x) => n + (x.do === 'draw' ? x.amount : 0), 0)} instead` : e.amount === 1 ? 'Draw a card' : `Draw ${e.amount} cards`), only: /\b[Dd]raw / },
  gainSupply: { says: (e) => `Gain ${e.amount} Supply`, only: /\bGain \d+ Supply/ },
  raiseMaxSupply: { says: (e) => `Raise your maximum Supply by ${e.amount}`, only: /\bRaise / },
  discountHand: { says: (e) => `Units in your hand cost ${e.amount} less`, only: /in your hand cost/ },
  discountNext: { says: (e) => `Your next ${e.type ? TYPE_NAMES[e.type] : 'unit'} costs ${e.amount} less`, only: /[Yy]our next \w+ costs/ },
};

export function contentProblems(content: Content, decks: Record<string, Deck> = {}): string[] {
  const problems: string[] = [];
  const { cards, leaders, rules } = content;

  function checkCondition(at: string, condition: Condition | undefined): void {
    if (condition === undefined || condition === 'enemyLostUnit') return;
    if (typeof condition !== 'object' || !TYPES.includes(condition.have)) problems.push(`${at}: unknown condition ${JSON.stringify(condition)}`);
  }

  function checkReach(at: string, text: string, to: Reach, ability: Ability, unit: boolean): void {
    if (to === 'yourLeader' || to === 'enemyLeader') return;
    // An effect on "the target" needs the card to ask for one.
    if (to === 'target') return void (ability.target || problems.push(`${at}: acts on a target but never asks for one`));
    if (to === 'self') return void (unit || problems.push(`${at}: only a unit can act on itself`));
    const group = 'all' in to ? to.all : 'others' in to ? to.others : to.random;
    if (!GROUPS.includes(group)) problems.push(`${at}: unknown group "${group}"`);
    if ('random' in to && !(to.count >= 1)) problems.push(`${at}: picks no targets`);
    if ('random' in to !== / random /.test(text)) problems.push(`${at}: the text and the effect disagree on "random"`);
  }

  function checkAbility(at: string, text: string, ability: Ability, unit: boolean, choose: boolean): void {
    if (ability.target && !GROUPS.includes(ability.target)) problems.push(`${at}: unknown group "${ability.target}"`);
    if (ability.target && OR_LEADER[ability.target] && !text.includes(OR_LEADER[ability.target])) problems.push(`${at}: the text should say "${OR_LEADER[ability.target]}"`);
    if (ability.target && !choose) problems.push(`${at}: happens by itself, so nobody can choose a target`);
    if (ability.only && !ability.target) problems.push(`${at}: narrows a choice it never asks for`);
    if (ability.only?.type) {
      const name = TYPE_NAMES[ability.only.type];
      if (!name) problems.push(`${at}: unknown type "${ability.only.type}"`);
      else if (!text.includes(name)) problems.push(`${at}: the text should say "${name}"`);
    }
    // A unit named after a type in the text has to be one the effect is really limited to.
    const promised = (Object.keys(TYPE_NAMES) as TypeGroup[]).find((type) => new RegExp(`(a|an|enemy|friendly) ${TYPE_NAMES[type]}\\b`).test(text));
    if (promised && !ability.only?.type && ability.target && !ability.effects.some((e) => e.do === 'damage' && e.instead?.type === promised)) problems.push(`${at}: the text names a type and the card does not`);
    if (ability.effects.length === 0) problems.push(`${at}: does nothing`);
    for (const effect of ability.effects) {
      const wording = WORDING[effect.do] as { says: (e: Effect, all: Effect[]) => string } | undefined;
      if (!wording) {
        problems.push(`${at}: unknown effect "${(effect as { do: string }).do}"`);
        continue;
      }
      if (effect.do === 'giveKeyword' && !KEYWORDS[effect.keyword]) {
        problems.push(`${at}: unknown keyword "${effect.keyword}"`);
        continue;
      }
      checkCondition(at, effect.if);
      if ('to' in effect) checkReach(at, text, effect.to, ability, unit);
      if (effect.do === 'deploy') {
        const made = cards[effect.card];
        const phrase = made?.kind === 'unit' && `Deploy ${COUNTS[effect.amount]} ${made.strength}/${made.toughness} ${made.name}${effect.amount > 1 ? 's' : ''}`;
        if (!phrase) problems.push(`${at}: deploys "${effect.card}", which is not a unit`);
        else if (!text.includes(phrase)) problems.push(`${at}: the text should say "${phrase}"`);
        else for (const keyword of made.keywords) if (!text.includes(KEYWORDS[keyword].name)) problems.push(`${at}: the text should say "${KEYWORDS[keyword].name}"`);
      }
      if ('lasts' in effect) for (const [lasts, words] of LASTS) if ((effect.lasts === lasts) !== words.test(text)) problems.push(`${at}: the text and the effect disagree on how long it lasts`);
      const says = wording.says(effect, ability.effects);
      if (!text.includes(says)) problems.push(`${at}: the text should say "${says}"`);
    }
  }

  function checkText(at: string, text: string, abilities: Ability[]): void {
    const used = new Set(abilities.flatMap((a) => a.effects.map((e) => e.do)));
    for (const [kind, { only }] of Object.entries(WORDING)) {
      if (only?.test(text) && !used.has(kind as Effect['do'])) problems.push(`${at}: the text promises something the card does not do (${kind})`);
    }
  }

  function checkAura(at: string, text: string, aura: Aura): void {
    checkCondition(at, aura.if);
    if ((aura.to === 'directive') !== Boolean(aura.damage)) problems.push(`${at}: only a Directive can deal more damage`);
    if (aura.damage && !text.includes(`Your Directive deals ${aura.damage} more damage`)) problems.push(`${at}: the text should say "Your Directive deals ${aura.damage} more damage"`);
    if (aura.strength && !text.includes(`${signed(aura.strength)} Strength`)) problems.push(`${at}: the text should say "${signed(aura.strength)} Strength"`);
    for (const keyword of aura.keywords ?? []) {
      if (!KEYWORDS[keyword]) problems.push(`${at}: unknown keyword "${keyword}"`);
      else if (!text.includes(KEYWORDS[keyword].name)) problems.push(`${at}: the text should say "${KEYWORDS[keyword].name}"`);
    }
  }

  function checkCard(card: Card): void {
    const at = card.id;
    if (card.pool !== 'common' && card.pool !== 'token' && !leaders[card.pool]) problems.push(`${at}: unknown pool "${card.pool}"`);
    if (!Number.isInteger(card.cost) || card.cost < 0 || card.cost > rules.maxSupply) problems.push(`${at}: cost ${card.cost}`);
    if (card.kind === 'operation') {
      checkAbility(at, card.text, card.play, false, true);
      checkText(at, card.text, [card.play]);
      return;
    }
    if (!TYPES.includes(card.type)) problems.push(`${at}: unknown type "${card.type}"`);
    if (!(card.strength >= 0) || !(card.toughness >= 1)) problems.push(`${at}: ${card.strength}/${card.toughness}`);
    for (const keyword of card.keywords) if (!KEYWORDS[keyword]) problems.push(`${at}: unknown keyword "${keyword}"`);
    const { deploy, lastStand, endOfTurn, aura } = card;
    const parts: [string, Ability | undefined, boolean][] = [['Deploy: ', deploy, true], ['Last Stand: ', lastStand, false], ['At the end of your turn, ', endOfTurn, false]];
    for (const [label, ability, choose] of parts) {
      if ((ability !== undefined) !== card.text.includes(label)) problems.push(`${at}: the text and the card disagree on "${label.trim()}"`);
      // The words after "At the end of your turn," carry on the sentence, so they start small.
      if (ability) checkAbility(at, label.startsWith('At') ? card.text.replace(/, ([a-z])/, (_, c: string) => `, ${c.toUpperCase()}`) : card.text, ability, true, choose);
    }
    if (aura) checkAura(at, card.text, aura);
    if ((card.text !== '') !== Boolean(deploy || lastStand || endOfTurn || aura)) problems.push(`${at}: has text without an effect, or an effect without text`);
    checkText(at, card.text, [deploy, lastStand, endOfTurn].filter((a) => a !== undefined));
  }

  Object.values(cards).forEach(checkCard);
  for (const { id, directive } of Object.values(leaders)) checkAbility(`${id}'s Directive`, directive.text, directive.ability, false, true);
  if (rules.secondPlayerCard !== null && cards[rules.secondPlayerCard]?.pool !== 'token') problems.push('The second player is given a card that is not a token');
  for (const [leader, deck] of Object.entries(decks)) problems.push(...deckProblems(deck.cards, leader, content).map((p) => `${deck.name}: ${p}`));
  return problems;
}

/** More than this is a paragraph, and nobody reads a paragraph in the middle of a game. */
const LONGEST_CARD_NOTE = 270;

/** Every card has a short note on the history behind it, and every note says where it was checked. */
export function noteProblems(notes: Record<string, { text: string; sources: Source[] }>, content: Content): string[] {
  const problems = Object.keys(content.cards).filter((id) => !notes[id]).map((id) => `${id}: has no note`);
  for (const [id, { text, sources }] of Object.entries(notes)) {
    if (!content.cards[id]) problems.push(`${id}: a note, but no such card`);
    if (text.length < 60 || text.length > LONGEST_CARD_NOTE || !/[.!?”]$/.test(text)) problems.push(`${id}: its note has ${text.length} letters, or no end`);
    if (sources.length === 0) problems.push(`${id}: its note has no source`);
    problems.push(...sourceProblems(sources).map((problem) => `${id}: ${problem}`));
  }
  return problems;
}

/** A source needs a name, and an address that is written so that a browser can open it. */
export const sourceProblems = (sources: Source[]): string[] => sources.filter(({ name, url }) => !name || !/^https:\/\/[\w.-]+\/\S+$/.test(url)).map(({ name }) => `source "${name}" has no address`);
