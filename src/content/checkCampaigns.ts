/** Finds mistakes in the campaigns that no type can catch, because they are read from JSON. */
import { deckProblems, type Content, type SideRules } from '../engine';
import { enemySetup, mapSize, onMap, rulesInWords, type Campaign, type CampaignBattle } from './campaigns';
import { KEYWORDS, TYPE_NAMES } from './keywords';

/** Every rule a side can have. A name that is not here would do nothing at all. */
const RULES: Record<keyof SideRules, true> = { name: true, life: true, maxSupply: true, units: true, gives: true, cheaper: true, drawsEvery: true, holdsFor: true, anyDeck: true };
/** The narrowest screen, and how far apart the middles of two buttons have to be on it, in pixels. */
const [SCREEN, APART] = [360, 52];
/** So that a scene or a note never becomes a page to read. */
const [LONGEST_SCENE, LONGEST_NOTE] = [340, 480];

function sideProblems(side: SideRules, content: Content): string[] {
  const problems: string[] = [];
  const { cards, rules } = content;
  const whole = (n: number | undefined, least: number, most: number) => n === undefined || (Number.isInteger(n) && n >= least && n <= most);
  for (const rule of Object.keys(side)) if (!(rule in RULES)) problems.push(`there is no rule "${rule}"`);
  if (!whole(side.life, 1, 60)) problems.push(`life ${side.life}`);
  if (!whole(side.maxSupply, 1, rules.maxSupply)) problems.push(`Supply ${side.maxSupply}`);
  if (!whole(side.drawsEvery, 2, 4)) problems.push(`draws every ${side.drawsEvery} turns`);
  if (!whole(side.holdsFor, 1, 20)) problems.push(`holds for ${side.holdsFor} turns`);
  if ((side.units?.length ?? 0) > rules.boardLimit) problems.push(`starts with ${side.units!.length} units`);
  for (const { card, keywords = [] } of side.units ?? []) {
    if (cards[card]?.kind !== 'unit') problems.push(`"${card}" is not a unit`);
    for (const keyword of keywords) if (!KEYWORDS[keyword]) problems.push(`there is no keyword "${keyword}"`);
  }
  for (const { type, keywords } of side.gives ?? []) {
    if (!TYPE_NAMES[type]) problems.push(`there is no type "${type}"`);
    if (keywords.length === 0) problems.push(`gives ${type} units nothing`);
    for (const keyword of keywords) if (!KEYWORDS[keyword]) problems.push(`there is no keyword "${keyword}"`);
  }
  for (const { type, amount } of side.cheaper ?? []) {
    if (!TYPE_NAMES[type]) problems.push(`there is no type "${type}"`);
    if (!whole(amount, 1, 5)) problems.push(`${type} units cost ${amount} less`);
  }
  return problems;
}

function battleProblems(battle: CampaignBattle, { map }: Campaign, content: Content): string[] {
  const { rules, enemy, scene, note, sources, place, badge } = battle;
  if (!content.leaders[enemy.leader]) return [`there is no leader "${enemy.leader}"`];
  const [mine, theirs] = rules.sides;
  const problems = rules.sides.flatMap((side) => sideProblems(side, content));
  for (const rule of Object.keys(rules)) if (!['first', 'sides'].includes(rule)) problems.push(`there is no rule "${rule}"`);
  if (![undefined, 0, 1].includes(rules.first)) problems.push(`seat ${rules.first} goes first`);
  // You bring a deck of your own, and lead under your leader's name.
  if (mine.anyDeck || mine.name) problems.push('changes your name or what your deck may hold');
  if (problems.length === 0 && rulesInWords(battle, content).length === 0) problems.push('has no rule of its own');
  const { deck } = enemySetup(battle);
  problems.push(...deckProblems(deck, enemy.leader, content, theirs.anyDeck));

  if (scene.length < 1 || scene.length > 3 || scene.join(' ').length > LONGEST_SCENE) problems.push(`its scene has ${scene.length} paragraphs and ${scene.join(' ').length} letters`);
  if (!note || note.length > LONGEST_NOTE) problems.push(`its note has ${note.length} letters`);
  if (sources.length === 0) problems.push('its note has no source');
  for (const { name, url } of sources) if (!name || !url.startsWith('https://')) problems.push(`source "${name}" has no address`);
  const { width, height } = mapSize(map);
  const margin = (APART / 2) * (width / SCREEN);
  for (const [what, spot, edge] of [['place', place, 0], ['button', badge, margin]] as const) {
    const [x, y] = onMap(map, spot);
    if (x < edge || y < edge || x > width - edge || y > height - edge) problems.push(`its ${what} is off the map`);
  }
  return problems;
}

export function campaignProblems(campaigns: Campaign[], content: Content): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const campaign of campaigns) {
    const { leader, battles, map } = campaign;
    if (!content.leaders[leader]) problems.push(`There is no leader "${leader}"`);
    for (const [i, battle] of battles.entries()) {
      // An id goes into saves, codes and copied games, where other signs would get in the way.
      if (!/^[a-z-]+$/.test(battle.id) || seen.has(battle.id)) problems.push(`${battle.name}: its id "${battle.id}" is used twice or has odd signs in it`);
      seen.add(battle.id);
      problems.push(...battleProblems(battle, campaign, content).map((p) => `${battle.name}: ${p}`));
      for (const other of battles.slice(i + 1)) {
        const [[x, y], [ox, oy]] = [onMap(map, battle.badge), onMap(map, other.badge)];
        const apart = (Math.hypot(x - ox, y - oy) * SCREEN) / mapSize(map).width;
        if (apart < APART) problems.push(`${battle.name}: its button is ${apart.toFixed(0)} pixels from ${other.name}'s`);
      }
    }
  }
  return problems;
}
