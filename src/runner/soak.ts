/**
 * Plays many random games, every fourth one a campaign battle, and checks every step of each. The work is split over half the machine's cores.
 *   npm run soak -- --games 10000 --from 1 --jobs 6
 */
import { parseArgs } from 'node:util';
import { content } from '../content';
import { gameChecker } from './check';
import { gameFor } from './decks';
import { runGame } from './runGame';
import { inShares, usualJobs, wholeNumber } from './shares';

interface Tally {
  turns: number[];
  first: number;
  second: number;
  draw: number;
  attrition: number;
}

function playGames(from: number, games: number): Tally {
  const tally: Tally = { turns: [], first: 0, second: 0, draw: 0, attrition: 0 };
  for (let seed = from; seed < from + games; seed++) {
    const { players, special } = gameFor(seed);
    try {
      const final = runGame({ seed, players, special, content, onStep: gameChecker(players, content, special) });
      tally.turns.push(final.turn);
      const winner = final.result!.winner;
      tally[winner === 'draw' ? 'draw' : winner === final.first ? 'first' : 'second']++;
      if (final.players.some((p) => p.attrition > 0)) tally.attrition++;
    } catch (e) {
      throw new Error(`Seed ${seed}: ${(e as Error).message}`);
    }
  }
  return tally;
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      games: { type: 'string', default: '10000' },
      from: { type: 'string', default: '1' },
      jobs: { type: 'string', default: String(usualJobs()) },
      share: { type: 'boolean', default: false },
    },
  });
  const [games, from, jobs] = [wholeNumber('games', values.games), wholeNumber('from', values.from), wholeNumber('jobs', values.jobs)];
  if (values.share) {
    process.stdout.write(JSON.stringify(playGames(from, games)));
    return;
  }

  const started = Date.now();
  const tallies = await inShares<Tally>(from, games, jobs);

  const turns = tallies.flatMap((t) => t.turns).sort((a, b) => a - b);
  const percent = (key: 'first' | 'second' | 'draw' | 'attrition') => `${((100 * tallies.reduce((sum, t) => sum + t[key], 0)) / games).toFixed(1)}%`;
  console.log(`${turns.length} random games finished with no broken rule in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
  console.log(`Turns, both players together: shortest ${turns[0]}, middle ${turns[games >> 1]}, longest ${turns[games - 1]}.`);
  console.log(`Going first won ${percent('first')}, going second ${percent('second')}, draws ${percent('draw')}. Attrition was reached in ${percent('attrition')}.`);
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
