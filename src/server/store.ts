/** Matches on disk, one JSON file each, so a restart or an update of the server ends no game. */
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Content } from '../engine';
import { readCode } from '../game/online/protocol';
import { bringUpToDate, canCarryOn } from '../game/saves';
import type { Match } from './match';

export interface Store {
  load(): Match[];
  save(match: Match): void;
  remove(code: string): void;
}

export function diskStore(dir: string, content: Content, log: (message: string) => void): Store {
  const folder = join(dir, 'matches');
  mkdirSync(folder, { recursive: true });
  const file = (code: string) => join(folder, `${code}.json`);

  return {
    load() {
      const matches: Match[] = [];
      for (const name of readdirSync(folder)) {
        if (!name.endsWith('.json')) continue;
        try {
          const match = JSON.parse(readFileSync(join(folder, name), 'utf8')) as Match;
          if (match.format !== 1 || readCode(match.code) !== match.code || `${match.code}.json` !== name) throw new Error('this is not a match');
          if (match.state && !canCarryOn(match.state, content)) match.state = null;
          else if (match.state) bringUpToDate(match.state, content);
          matches.push(match);
        } catch (e) {
          // Left on disk as it is, for a person to look at.
          log(`Could not load ${name}: ${(e as Error).message}`);
        }
      }
      return matches;
    },
    save(match) {
      // Written beside the file and then put in its place, so a crash never leaves half a file.
      const path = file(match.code);
      writeFileSync(`${path}.tmp`, JSON.stringify(match), { mode: 0o600 });
      renameSync(`${path}.tmp`, path);
    },
    remove: (code) => rmSync(file(code), { force: true }),
  };
}
