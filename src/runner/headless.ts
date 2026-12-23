/**
 * Prints one game as a readable log.
 *   npm run headless -- --seed 1 --leaders churchill,rommel --players hard,normal
 *   npm run headless -- --battle dunkirk        a campaign battle, you first and then the enemy in --players
 *   npm run headless -- --replay TODO.md        a game from "Copy this game", pasted into any file
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { content } from '../content';
import { enemySetup, findBattle, rulesInWords } from '../content/campaigns';
import type { GameState, Step } from '../engine';
import { describeBoard, describeEvents, sideName } from '../game/log';
import { readGame, replay } from '../game/record';
import { starter } from './decks';
import { playerNamed } from './players';
import { runGame } from './runGame';

const board = (state: GameState) => describeBoard(state, content).forEach((line) => console.log(`    ${line}`));

function print({ state, events }: Step, before: GameState): void {
  const lines = (part: typeof events) => describeEvents(part, before, state, content).forEach((line) => console.log(`  ${line}`));
  // A new turn's heading goes above the card drawn for it, and the board as the turn begins goes below.
  const at = events.findIndex((e) => e.type === 'turnStarted');
  if (at < 0) return lines(events);
  lines(events.slice(0, at));
  const { supply, maxSupply } = state.players[state.active];
  console.log(`\nTurn ${state.turn}: ${sideName(state, state.active, content)}, Supply ${supply}/${maxSupply}`);
  lines(events.slice(at));
  if (state.phase !== 'over') board(state);
}

function printReplay(file: string): void {
  const record = readGame(readFileSync(file, 'utf8'));
  console.log(`Warstory: ${record.players.map((p) => p.leader).join(' against ')}, seed ${record.seed}, ${record.moves.length} moves.\n`);
  let before: GameState | null = null;
  for (const step of replay(record, content)) {
    print(step, before ?? step.state);
    before = step.state;
  }
  console.log('');
  board(before!);
}

function main(): void {
  const { values } = parseArgs({
    options: {
      seed: { type: 'string', default: '1' },
      leaders: { type: 'string', default: 'churchill,rommel' },
      players: { type: 'string', default: 'random,random' },
      battle: { type: 'string' },
      replay: { type: 'string' },
    },
  });
  if (values.replay) return printReplay(values.replay);
  const seed = Number(values.seed);
  if (!Number.isInteger(seed)) throw new Error('--seed must be a whole number');
  const [first, second = first] = values.players.split(',');
  const policies: Parameters<typeof runGame>[0]['policies'] = [playerNamed(first), playerNamed(second)];
  if (values.battle) {
    const found = findBattle(values.battle);
    if (!found) throw new Error(`There is no battle "${values.battle}"`);
    const { battle, campaign } = found;
    console.log(`Warstory: ${battle.name}, ${campaign.leader} (${first}) against ${second}, seed ${seed}.\n${rulesInWords(battle, content).join('\n')}\n`);
    const final = runGame({ seed, content, players: [starter(campaign.leader), enemySetup(battle)], special: battle.rules, policies, onStep: print });
    console.log('');
    return board(final);
  }
  const [one, two, ...rest] = values.leaders.split(',');
  if (!two || rest.length > 0) throw new Error('--leaders takes two leaders, such as churchill,rommel');
  for (const leader of [one, two]) if (!content.leaders[leader]) throw new Error(`There is no leader called "${leader}"`);

  console.log(`Warstory: ${one} (${first}) against ${two} (${second}), seed ${seed}.\n`);
  const final = runGame({ seed, content, players: [starter(one), starter(two)], policies, onStep: print });
  console.log('');
  board(final);
}

try {
  main();
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
