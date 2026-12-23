/**
 * Computer against computer, thousands of times, to see how fair the game is.
 *   npm run balance -- --games 2000 --players normal
 *   npm run balance -- --players hard,normal                 one level against another, taking turns with each leader
 *   npm run balance -- --set rules.startingLife=25           try a change without editing any file
 *   npm run balance -- --leaders churchill,rommel --out balance.md
 *   npm run balance -- --mirrors                             every leader against the same leader
 */
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { content as real, starterDecks } from '../content';
import type { Content, Seat } from '../engine';
import { balanceReport, EARLY, type GameRecord } from './balanceReport';
import { withChange } from './change';
import { playerNamed } from './players';
import { runGame } from './runGame';
import { inShares, usualJobs, wholeNumber } from './shares';

interface Setup {
  content: Content;
  players: string[];
  leaders: string[];
  mirrors: boolean;
}

/** One game. Over four seeds in a row each player gets each side of a pairing, and the coin decides who goes first. */
function playGame(seed: number, { content, players, leaders, mirrors }: Setup): GameRecord {
  // Two of the same leader say nothing about which is stronger, only about going first, so they are played apart.
  const pairings = mirrors || leaders.length === 1 ? leaders.map((a) => [a, a]) : leaders.flatMap((a, i) => leaders.slice(i + 1).map((b) => [a, b]));
  const pairing = pairings[Math.floor(seed / 4) % pairings.length];
  const sides = (seed & 1 ? [pairing[1], pairing[0]] : pairing) as [string, string];
  const names = [players[0], players[1] ?? players[0]];
  const levels = (seed & 2 ? [names[1], names[0]] : names) as [string, string];
  const drawn: [Set<string>, Set<string>] = [new Set(), new Set()];
  const played: [Set<string>, Set<string>] = [new Set(), new Set()];
  const final = runGame({
    seed,
    content,
    players: [{ leader: sides[0], deck: starterDecks[sides[0]].cards }, { leader: sides[1], deck: starterDecks[sides[1]].cards }],
    policies: [playerNamed(levels[0]), playerNamed(levels[1])],
    onStep: ({ state, events }) => {
      if (state.phase === 'main' && state.turn <= 2 * EARLY) for (const seat of [0, 1] as Seat[]) for (const held of state.players[seat].hand) drawn[seat].add(held.card);
      for (const e of events) if (e.type === 'cardPlayed') played[e.seat].add(e.card);
    },
  });
  const { winner } = final.result!;
  return {
    leaders: sides,
    players: levels,
    first: final.first,
    winner: winner === 'draw' ? null : winner,
    turns: final.turn,
    attrition: final.players.some((p) => p.attrition > 0),
    drawn: [[...drawn[0]], [...drawn[1]]],
    played: [[...played[0]], [...played[1]]],
  };
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      games: { type: 'string', default: '2000' },
      from: { type: 'string', default: '1' },
      jobs: { type: 'string', default: String(usualJobs()) },
      players: { type: 'string', default: 'normal' },
      leaders: { type: 'string', default: Object.keys(real.leaders).join() },
      mirrors: { type: 'boolean', default: false },
      set: { type: 'string', multiple: true, default: [] },
      out: { type: 'string' },
      share: { type: 'boolean', default: false },
    },
  });
  const [games, from, jobs] = [wholeNumber('games', values.games), wholeNumber('from', values.from), wholeNumber('jobs', values.jobs)];
  const setup: Setup = { content: values.set.reduce(withChange, real), players: values.players.split(','), leaders: values.leaders.split(','), mirrors: values.mirrors };
  setup.players.forEach(playerNamed);
  for (const id of setup.leaders) if (!starterDecks[id]) throw new Error(`There is no leader "${id}".`);
  if (values.share) {
    process.stdout.write(JSON.stringify(Array.from({ length: games }, (_, i) => playGame(from + i, setup))));
    return;
  }
  const started = Date.now();
  const pass = ['--players', values.players, '--leaders', values.leaders, ...(values.mirrors ? ['--mirrors'] : []), ...values.set.flatMap((s) => ['--set', s])];
  const records = (await inShares<GameRecord[]>(from, games, jobs, pass)).flat();
  const report = balanceReport(records, setup.content, values.set);
  console.log(`${report}\n${((Date.now() - started) / 1000).toFixed(0)} seconds.`);
  if (values.out) writeFileSync(values.out, `${report}\n`);
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
