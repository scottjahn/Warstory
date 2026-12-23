/** Which campaign battles have been won, kept on this device. A code takes it to another one. */
import { LEVELS, type Level } from '../ai/planner';
import { codeNumbers } from '../content';
import { findBattle, type Campaign, type CampaignBattle } from '../content/campaigns';
import { BROKEN, NEWER, sealed, unsealed } from './codeLetters';
import type { Storage } from './saves';

/** For each battle that was won, the hardest level it was won at. */
export type Progress = Record<string, Level>;

const KEY = 'warstory.progress';

/** Both together. Nothing that was won is ever lost. */
export function bestOf(one: Progress, two: Progress): Progress {
  const best = { ...one };
  for (const [id, level] of Object.entries(two)) if (LEVELS.indexOf(level) > LEVELS.indexOf(best[id])) best[id] = level;
  return best;
}

export function loadProgress(storage: Storage | null): Progress {
  try {
    const kept = JSON.parse(storage?.getItem(KEY) ?? '{}') as Progress;
    return Object.fromEntries(Object.entries(kept).filter(([id, level]) => findBattle(id) && LEVELS.includes(level)));
  } catch {
    return {};
  }
}

/** Adds what was won to what is kept, and returns everything. */
export function addProgress(won: Progress, storage: Storage | null): Progress {
  const all = bestOf(loadProgress(storage), won);
  try {
    storage?.setItem(KEY, JSON.stringify(all));
  } catch {
    // Storage is full or switched off. The campaign can still be played.
  }
  return all;
}

/** The battle to play next: the first one not won yet, or undefined when all of them are. */
export const nextBattle = ({ battles }: Campaign, progress: Progress): CampaignBattle | undefined => battles.find(({ id }) => !progress[id]);

const VERSION = 1;

/** `WP-` and then a version, two bits for each battle in the order of `codeNumbers.json` up to the last one won, and a check. */
export function progressCode(progress: Progress): string {
  const bytes = [VERSION];
  codeNumbers.battles.forEach((id, i) => {
    bytes[1 + (i >> 2)] = (bytes[1 + (i >> 2)] ?? 0) | ((LEVELS.indexOf(progress[id]) + 1) << (2 * (i & 3)));
  });
  while (!bytes.at(-1)) bytes.pop();
  return `WP-${sealed(bytes)}`;
}

/** What "Copy progress" copies. */
export const progressText = (progress: Progress): string => `Warstory campaign progress: ${progressCode(progress)}`;

/** Finds the code in whatever was pasted. */
export function readProgress(text: string): { progress: Progress } | { problem: string } {
  const [, letters] = /\bWP-([0-9A-Z]{5,200})/i.exec(text) ?? [];
  if (!letters) return { problem: 'There is no progress code in this. A code starts with "WP-".' };
  const bytes = unsealed(letters);
  if (!bytes) return { problem: BROKEN };
  if (bytes[0] !== VERSION) return { problem: NEWER };
  const progress: Progress = {};
  // A battle this version does not know yet is one more reason to update, but not to lose the others.
  for (const [i, id] of codeNumbers.battles.entries()) {
    const level = LEVELS[(((bytes[1 + (i >> 2)] ?? 0) >> (2 * (i & 3))) & 3) - 1];
    if (level) progress[id] = level;
  }
  return { progress };
}
