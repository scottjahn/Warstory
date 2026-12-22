/** Every computer player by name, for the command line. */
import { computerPlayer, LEVELS } from '../ai/planner';
import { randomCommand } from '../ai/randomPlayer';
import { simpleCommand } from '../ai/simplePlayer';
import type { Policy } from './runGame';

export const PLAYERS: Record<string, Policy> = {
  random: randomCommand,
  simple: simpleCommand,
  ...Object.fromEntries(LEVELS.map((level) => [level, computerPlayer(level)])),
};

export function playerNamed(name: string): Policy {
  if (!PLAYERS[name]) throw new Error(`There is no player "${name}". There are: ${Object.keys(PLAYERS).join(', ')}.`);
  return PLAYERS[name];
}
