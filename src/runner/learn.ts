/**
 * Works out what the computer player should think of a position, from games it plays against itself: every turn's
 * starting position is measured, and the weights are chosen that best tell who went on to win. Run it again after the
 * cards or the rules change, two or three times over, because a better player learns from better games.
 *   npm run learn -- --games 4000
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { MEASURES, measure, type SideWeights, type Weights } from '../ai/judge';
import { planCommand } from '../ai/planner';
import { randomCommand } from '../ai/randomPlayer';
import { content } from '../content';
import { nextInt, otherSeat, type Seat } from '../engine';
import { starter } from './decks';
import { fit, test, type Row } from './fit';
import { runGame, type Policy } from './runGame';
import { inShares, usualJobs, wholeNumber } from './shares';

/** Good play with a few random moves, so that it also learns what the positions it would avoid are worth. */
const learner: Policy = (view, cards, rng) => (view.phase === 'main' && nextInt(rng, 1, 100) <= 3 ? randomCommand(view, cards, rng) : planCommand(view, cards, rng, { width: 6 }));

const LEADERS = Object.keys(content.leaders);
const N = MEASURES.length;

/** One turn: who leads the side to move and the other side, what was measured about each, and whether the first won. */
interface Turn {
  leaders: [number, number];
  toMove: number[];
  waiting: number[];
  won: boolean;
}

function playGame(seed: number): Turn[] {
  const leaders = [seed % LEADERS.length, Math.floor(seed / LEADERS.length) % LEADERS.length];
  const turns: (Omit<Turn, 'won'> & { active: Seat })[] = [];
  const { result } = runGame({
    seed,
    content,
    players: [starter(LEADERS[leaders[0]]), starter(LEADERS[leaders[1]])],
    policies: [learner, learner],
    onStep: ({ state, events }) => {
      if (state.phase !== 'main' || !events.some((e) => e.type === 'turnStarted')) return;
      const { active } = state;
      turns.push({ active, leaders: [leaders[active], leaders[otherSeat(active)]], ...measure(state, content) });
    },
  });
  const { winner } = result!;
  return winner === 'draw' ? [] : turns.map(({ active, ...turn }) => ({ ...turn, won: winner === active }));
}

/**
 * What the weights are multiplied by for one turn, leaving out everything that is 0. First come the weights everyone
 * shares, then how far each leader's own differ from those, then how strong each leader is, so that does not colour the
 * weights of their cards.
 */
const SIZE = 2 * N * (1 + LEADERS.length) + LEADERS.length + 1;
function rowOf({ leaders: [own, foe], toMove, waiting, won }: Turn): Row {
  const row: Row = { at: [], x: [], won };
  const add = (at: number, x: number) => {
    if (x === 0) return;
    row.at.push(at);
    row.x.push(x);
  };
  toMove.forEach((x, i) => add(i, x));
  waiting.forEach((x, i) => add(N + i, -x));
  // `at` has to go up all the way, so the lower numbered leader comes first.
  const ofOwn = () => toMove.forEach((x, i) => add(2 * N * (1 + own) + i, x));
  const ofFoe = () => waiting.forEach((x, i) => add(2 * N * (1 + foe) + N + i, -x));
  for (const part of own <= foe ? [ofOwn, ofFoe] : [ofFoe, ofOwn]) part();
  const rest = 2 * N * (1 + LEADERS.length);
  if (own !== foe) {
    add(rest + Math.min(own, foe), own < foe ? 1 : -1);
    add(rest + Math.max(own, foe), own < foe ? -1 : 1);
  }
  add(SIZE - 1, 1);
  return row;
}
/** How strongly each weight is drawn towards 0. A leader needs good reason to differ from the others. */
const PULL = Array.from({ length: SIZE }, (_, i) => (i >= 2 * N && i < 2 * N * (1 + LEADERS.length) ? 60 : 20));

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      games: { type: 'string', default: '4000' },
      from: { type: 'string', default: '1' },
      jobs: { type: 'string', default: String(usualJobs()) },
      share: { type: 'boolean', default: false },
    },
  });
  const [games, from, jobs] = [wholeNumber('games', values.games), wholeNumber('from', values.from), wholeNumber('jobs', values.jobs)];
  if (values.share) {
    process.stdout.write(JSON.stringify(Array.from({ length: games }, (_, i) => playGame(from + i))));
    return;
  }
  const played = (await inShares<Turn[][]>(from, games, jobs)).flat().map((turns) => turns.map(rowOf));
  // One game in five is kept back to see how good the weights are on games they have not learned from.
  console.log(`On games kept back: ${test(played.filter((_, i) => i % 5 === 0).flat(), fit(played.filter((_, i) => i % 5 !== 0).flat(), PULL))}`);

  const w = fit(played.flat(), PULL);
  const side = (weight: (i: number) => number): SideWeights => ({
    toMove: Array.from({ length: N }, (_, i) => Number(weight(i).toFixed(4))),
    waiting: Array.from({ length: N }, (_, i) => Number(weight(N + i).toFixed(4))),
  });
  const file = fileURLToPath(new URL('../ai/weights.json', import.meta.url));
  const own = (leader: number, i: number) => w[i] + w[2 * N * (1 + leader) + i];
  const weights: Weights = {
    // A leader it has never played is taken for an average one.
    base: side((i) => LEADERS.reduce((sum, _, l) => sum + own(l, i), 0) / LEADERS.length),
    leaders: Object.fromEntries(LEADERS.map((id, l) => [id, side((i) => own(l, i))])),
    keep: (JSON.parse(readFileSync(file, 'utf8')) as Weights).keep,
  };
  const text = ({ toMove, waiting }: SideWeights) => `{ "toMove": ${JSON.stringify(toMove)}, "waiting": ${JSON.stringify(waiting)} }`;
  writeFileSync(file, `{\n  "base": ${text(weights.base)},\n  "leaders": {\n${Object.entries(weights.leaders).map(([id, weights]) => `    "${id}": ${text(weights)}`).join(',\n')}\n  },\n  "keep": ${weights.keep}\n}\n`);

  const columns = [weights.base, ...Object.values(weights.leaders)];
  console.log(`${''.padEnd(12)}${['everyone', ...LEADERS].map((name) => name.padStart(18)).join('')}\n${''.padEnd(12)}${columns.map(() => '  to move  waiting').join('')}`);
  MEASURES.forEach((name, i) => console.log(`${name.padEnd(12)}${columns.map((c) => c.toMove[i].toFixed(3).padStart(9) + c.waiting[i].toFixed(3).padStart(9)).join('')}`));
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
