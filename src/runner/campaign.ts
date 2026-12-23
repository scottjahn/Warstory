/**
 * How hard the campaign battles are: the computer plays both sides, with your leader's starter deck against the enemy's.
 *   npm run campaign -- --games 400
 *   npm run campaign -- --battles dunkirk,tobruk --levels hard      how good the enemy is
 *   npm run campaign -- --you hard                                  how good you are
 */
import { parseArgs } from 'node:util';
import { content } from '../content';
import { campaigns, enemySetup, findBattle, type CampaignBattle } from '../content/campaigns';
import type { EndReason } from '../engine';
import { gameChecker } from './check';
import { starter } from './decks';
import { playerNamed } from './players';
import { runGame } from './runGame';
import { inShares, usualJobs, wholeNumber } from './shares';

/** The enemy should win this often on Normal, in percent. See DESIGN.md section 8. */
const [LEAST, MOST] = [30, 60];

interface Played {
  battle: string;
  level: string;
  /** Missing for a draw. */
  won?: boolean;
  reason: EndReason;
  turns: number;
  life: number;
}

function playBattle(battle: CampaignBattle, leader: string, seed: number, you: string, level: string): Played {
  const players: Parameters<typeof runGame>[0]['players'] = [starter(leader), enemySetup(battle)];
  const special = battle.rules;
  const final = runGame({ seed, players, special, content, policies: [playerNamed(you), playerNamed(level)], onStep: gameChecker(players, content, special) });
  const { winner, reason } = final.result!;
  return { battle: battle.id, level, ...(winner === 'draw' ? {} : { won: winner === 0 }), reason, turns: Math.ceil(final.turn / 2), life: final.players[0].life };
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      games: { type: 'string', default: '400' },
      from: { type: 'string', default: '1' },
      jobs: { type: 'string', default: String(usualJobs()) },
      battles: { type: 'string', default: campaigns.flatMap((c) => c.battles.map((b) => b.id)).join() },
      levels: { type: 'string', default: 'normal' },
      you: { type: 'string', default: 'normal' },
      share: { type: 'boolean', default: false },
    },
  });
  const [games, from, jobs] = [wholeNumber('games', values.games), wholeNumber('from', values.from), wholeNumber('jobs', values.jobs)];
  const battles = values.battles.split(',').map((id) => findBattle(id) ?? (() => { throw new Error(`There is no battle "${id}".`); })());
  const levels = values.levels.split(',');
  [...levels, values.you].forEach(playerNamed);
  if (values.share) {
    const seeds = Array.from({ length: games }, (_, i) => from + i);
    process.stdout.write(JSON.stringify(seeds.flatMap((seed) => battles.flatMap(({ campaign, battle }) => levels.map((level) => playBattle(battle, campaign.leader, seed, values.you, level))))));
    return;
  }

  const started = Date.now();
  const played = (await inShares<Played[]>(from, games, jobs, ['--battles', values.battles, '--levels', values.levels, '--you', values.you])).flat();
  console.log(`You: ${values.you}, with the starter deck. ${games} games for each line, so give or take ${(100 * 0.98 / Math.sqrt(games)).toFixed(0)}%.\n`);
  console.log('| Battle | Enemy | Enemy wins | By holding out | Turns each, middle game | Target |\n| --- | --- | --- | --- | --- | --- |');
  for (const { battle } of battles) {
    for (const level of levels) {
      const these = played.filter((p) => p.battle === battle.id && p.level === level);
      const percent = (count: number) => (100 * count) / these.length;
      const lost = percent(these.filter((p) => p.won === false).length);
      const middle = these.map((p) => p.turns).sort((a, b) => a - b)[these.length >> 1];
      const target = level !== 'normal' || values.you !== 'normal' ? '' : lost < LEAST ? 'too easy' : lost > MOST ? 'too hard' : 'met';
      console.log(`| ${battle.name} | ${level} | ${lost.toFixed(1)}% | ${percent(these.filter((p) => p.reason === 'held').length).toFixed(0)}% | ${middle} | ${target} |`);
    }
  }
  console.log(`\n${((Date.now() - started) / 1000).toFixed(0)} seconds.`);
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
