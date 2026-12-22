/**
 * Plays many random games and checks every step of each. The work is split over half the machine's cores.
 *   npm run soak -- --games 10000 --from 1 --jobs 6
 */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { content, testDeck } from '../content';
import type { PlayerSetup } from '../engine';
import { gameChecker } from './check';
import { runGame } from './runGame';

interface Tally {
  turns: number[];
  first: number;
  second: number;
  draw: number;
  attrition: number;
}

function playGames(from: number, games: number): Tally {
  const leaders = Object.keys(content.leaders);
  const tally: Tally = { turns: [], first: 0, second: 0, draw: 0, attrition: 0 };
  for (let seed = from; seed < from + games; seed++) {
    // Every pairing in turn, mirror matches included.
    const players: [PlayerSetup, PlayerSetup] = [
      { leader: leaders[seed % leaders.length], deck: testDeck },
      { leader: leaders[Math.floor(seed / leaders.length) % leaders.length], deck: testDeck },
    ];
    try {
      const final = runGame({ seed, players, content, onStep: gameChecker(players, content) });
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

/** Runs this script again in another process for one share of the games. */
function playElsewhere(from: number, games: number): Promise<Tally> {
  return new Promise((resolve, reject) => {
    const args = [...process.execArgv, process.argv[1], '--share', '--from', String(from), '--games', String(games)];
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    child.stdout.on('data', (chunk: Buffer) => (out += chunk));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(JSON.parse(out) as Tally) : reject(new Error(`Games from seed ${from} stopped early.`))));
  });
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      games: { type: 'string', default: '10000' },
      from: { type: 'string', default: '1' },
      jobs: { type: 'string', default: String(Math.max(1, availableParallelism() >> 1)) },
      share: { type: 'boolean', default: false },
    },
  });
  const [games, from, jobs] = [Number(values.games), Number(values.from), Number(values.jobs)];
  if (![games, from, jobs].every(Number.isInteger) || games < 1 || jobs < 1) throw new Error('--games, --from and --jobs must be whole numbers');
  if (values.share) {
    process.stdout.write(JSON.stringify(playGames(from, games)));
    return;
  }

  const started = Date.now();
  const share = Math.ceil(games / jobs);
  const shares: Promise<Tally>[] = [];
  for (let done = 0; done < games; done += share) shares.push(playElsewhere(from + done, Math.min(share, games - done)));
  const tallies = await Promise.all(shares);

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
