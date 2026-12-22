/** Splits a long run of games over several processes by running the same script again for each share. */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';

/** Half the machine, so it stays usable. */
export const usualJobs = (): number => Math.max(1, availableParallelism() >> 1);

export function wholeNumber(name: string, value: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw new Error(`--${name} must be a whole number above 0`);
  return n;
}

function playElsewhere<T>(from: number, games: number, args: string[]): Promise<T> {
  return new Promise((resolve, reject) => {
    const all = [...process.execArgv, process.argv[1], '--share', '--from', String(from), '--games', String(games), ...args];
    const child = spawn(process.execPath, all, { stdio: ['ignore', 'pipe', 'inherit'] });
    const out: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => out.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(JSON.parse(Buffer.concat(out).toString()) as T) : reject(new Error(`Games from seed ${from} stopped early.`))));
  });
}

/** Runs this script once for each share. With `--share` the script prints its result as JSON and does nothing else. */
export function inShares<T>(from: number, games: number, jobs: number, args: string[] = []): Promise<T[]> {
  const share = Math.ceil(games / jobs);
  const shares: Promise<T>[] = [];
  for (let done = 0; done < games; done += share) shares.push(playElsewhere<T>(from + done, Math.min(share, games - done), args));
  return Promise.all(shares);
}
