/** The campaigns: battles from each leader's war, each with rules of its own. You always sit in seat 0. */
import type { BattleRules, Content, PlayerSetup, Seat, SideRules, TypeGroup } from '../engine';
import data from './campaigns.json';
import type { Source } from './index';
import { KEYWORDS, TYPE_NAMES } from './keywords';

/** Degrees north and east. */
export type Place = [number, number];

export interface CampaignBattle {
  id: string;
  name: string;
  when: string;
  /** Where it happened, and where on the map its button goes, since many battles lie close together. */
  place: Place;
  badge: Place;
  /** What is going on as the battle begins. */
  scene: string[];
  rules: BattleRules;
  enemy: { leader: string; deck: Record<string, number> };
  /** What really happened. Every fact is in one of the sources. */
  note: string;
  sources: Source[];
}

export interface Campaign {
  leader: string;
  /** The part of the world its map shows, in degrees. */
  map: { west: number; east: number; north: number; south: number; /** Draws the borders of Finland as they were in 1939. */ borders?: boolean };
  battles: CampaignBattle[];
}

export const campaigns = data as unknown as Campaign[];

const all = campaigns.flatMap((campaign) => campaign.battles.map((battle) => ({ campaign, battle })));

/** A battle by its id, and the campaign it belongs to. */
export const findBattle = (id: string | undefined): { campaign: Campaign; battle: CampaignBattle } | undefined => all.find(({ battle }) => battle.id === id);

type Extent = Campaign['map'];
/** A degree east is shorter than a degree north, by how far north the middle of the map is. */
const squeeze = ({ north, south }: Extent): number => Math.cos((((north + south) / 2) * Math.PI) / 180);
/** How large a map is, in degrees north. */
export const mapSize = (map: Extent): { width: number; height: number } => ({ width: (map.east - map.west) * squeeze(map), height: map.north - map.south });
/** Where a place is on a map, from its top left corner. */
export const onMap = (map: Extent, [north, east]: Place): [number, number] => [(east - map.west) * squeeze(map), map.north - north];

/** What a campaign is called: "Churchill's war". */
export const campaignName = ({ leader }: Campaign, { leaders }: Content): string => `${leaders[leader].name.split(' ').at(-1)}'s war`;

export const enemySetup = ({ enemy }: CampaignBattle): PlayerSetup => ({ leader: enemy.leader, deck: Object.entries(enemy.deck).flatMap(([id, count]) => Array<string>(count).fill(id)) });

const list = (items: string[]): string => (items.length < 2 ? items.join() : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
/** The units a side begins with, those alike together. */
function startingUnits(units: NonNullable<SideRules['units']>, content: Content): string {
  const counts = new Map<string, number>();
  for (const { card, keywords = [] } of units) {
    const name = `${content.cards[card].name}${keywords.length > 0 ? ` with ${list(keywords.map((k) => KEYWORDS[k].name))}` : ''}`;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return list([...counts].map(([name, count]) => (count > 1 ? `${count} × ${name}` : name)));
}
const unitsOf = (type: TypeGroup): string => `${TYPE_NAMES[type]} units`;
const ORDINAL: Record<number, string> = { 2: 'second', 3: 'third', 4: 'fourth' };

/**
 * A battle's rules in sentences. They are made from the rules themselves, so the screen can never promise anything else
 * than what the engine does.
 */
export function rulesInWords({ rules, enemy }: Pick<CampaignBattle, 'rules' | 'enemy'>, content: Content): string[] {
  const { name } = rules.sides[1];
  const foe = name ? `the ${name}` : content.leaders[enemy.leader].name.split(' ').at(-1)!;
  const lines: string[] = [];
  const say = (side: SideRules, seat: Seat): void => {
    const mine = seat === 0;
    const [who, whose, has] = mine ? ['You', 'Your', 'have'] : [foe, `${foe}'s`, 'has'];
    if (side.holdsFor) lines.push(mine ? `Hold out until ${foe} has had ${side.holdsFor} turns, and you win.` : `${foe} wins after ${side.holdsFor} of your turns.`);
    if (side.life) lines.push(`${who} ${mine ? 'start' : 'starts'} with ${side.life} life instead of ${content.rules.startingLife}.`);
    if (side.units) lines.push(`${who} ${has} units in play from the start: ${startingUnits(side.units, content)}.`);
    for (const { type, keywords } of side.gives ?? []) lines.push(`${whose} ${unitsOf(type)} have ${list(keywords.map((k) => KEYWORDS[k].name))}.`);
    for (const { type, amount } of side.cheaper ?? []) lines.push(`${whose} ${unitsOf(type)} cost ${amount} less.`);
    if (side.maxSupply) lines.push(`${who} never ${has} more than ${side.maxSupply} Supply a turn.`);
    if (side.drawsEvery) lines.push(`${who} ${mine ? 'draw' : 'draws'} a card only on every ${ORDINAL[side.drawsEvery]} turn.`);
  };
  say(rules.sides[0], 0);
  say(rules.sides[1], 1);
  if (rules.first !== undefined) lines.push(rules.first === 0 ? 'You go first.' : `${foe} goes first.`);
  return lines.map((line) => line[0].toUpperCase() + line.slice(1));
}
