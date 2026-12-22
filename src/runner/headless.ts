/**
 * Plays one game between two random players and prints it.
 *   npm run headless -- --seed 1 --leaders churchill,rommel
 */
import { parseArgs } from 'node:util';
import { content } from '../content';
import type { GameState } from '../engine';
import { describeBoard, describeEvents, sideName } from '../game/log';
import { starter } from './decks';
import { runGame } from './runGame';

const board = (state: GameState) => describeBoard(state, content).forEach((line) => console.log(`    ${line}`));

function main(): void {
  const { values } = parseArgs({ options: { seed: { type: 'string', default: '1' }, leaders: { type: 'string', default: 'churchill,rommel' } } });
  const seed = Number(values.seed);
  if (!Number.isInteger(seed)) throw new Error('--seed must be a whole number');
  const [one, two, ...rest] = values.leaders.split(',');
  if (!two || rest.length > 0) throw new Error('--leaders takes two leaders, such as churchill,rommel');

  for (const leader of [one, two]) if (!content.leaders[leader]) throw new Error(`There is no leader called "${leader}"`);

  console.log(`Warstory: ${one} against ${two}, seed ${seed}. Both players pick at random.\n`);
  const final = runGame({
    seed,
    content,
    players: [starter(one), starter(two)],
    onStep: ({ state, events }, before) => {
      const lines = (part: typeof events) => describeEvents(part, before, state, content).forEach((line) => console.log(`  ${line}`));
      // A new turn's heading goes above the card drawn for it, and the board as the turn begins goes below.
      const at = events.findIndex((e) => e.type === 'turnStarted');
      if (at < 0) return lines(events);
      lines(events.slice(0, at));
      const { supply, maxSupply } = state.players[state.active];
      console.log(`\nTurn ${state.turn}: ${sideName(state, state.active, content)}, Supply ${supply}/${maxSupply}`);
      lines(events.slice(at));
      if (state.phase !== 'over') board(state);
    },
  });
  console.log('');
  board(final);
}

try {
  main();
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
