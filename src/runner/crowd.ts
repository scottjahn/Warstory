/**
 * Sends a crowd of pretend players to a running server and reports how long it takes to answer.
 *   npm run crowd -- --server warstory.example.com --games 50 --pace 500
 * `--pace` is how many milliseconds each player thinks before a move. Below about 200, the server cuts players off for
 * sending too much. `--key` is the server's CREATE_KEY, if it has one.
 * The server has to be built from the same version of the game. For one started with `npm run server`, add `--build dev`.
 */
import { parseArgs } from 'node:util';
import { rulesPrint } from '../../pwa/rulesPrint';
import { randomCommand } from '../ai/randomPlayer';
import { content } from '../content';
import { seedRng, type PlayerView } from '../engine';
import { applyEvent } from '../game/playback';
import type { ClientMessage, ServerMessage } from '../game/online/protocol';
import { readServer, socketAddress } from '../game/online/server';
import { starter } from './decks';

const { values } = parseArgs({
  options: {
    server: { type: 'string', default: 'localhost:8080' },
    games: { type: 'string', default: '50' },
    pace: { type: 'string', default: '500' },
    key: { type: 'string', default: '' },
    build: { type: 'string', default: rulesPrint() },
  },
});
const server = readServer(values.server);
if (!server) throw new Error(`"${values.server}" is not an address`);
const games = Number(values.games);
const pace = Number(values.pace);

const waits: number[] = [];
let over = 0;
let most = 0;
let playing = 0;
const problems = new Map<string, number>();
const problem = (what: string) => problems.set(what, (problems.get(what) ?? 0) + 1);

/** One player, who plays any legal move until the game is over. Resolves with the room's code once there is one. */
function seat(index: number, leader: string, code: string | null, done: () => void, fail: (reason: Error) => void): Promise<string> {
  const dice = seedRng(index);
  const socket = new WebSocket(socketAddress(server!));
  const say = (message: ClientMessage) => socket.send(JSON.stringify(message));
  let view: PlayerView | null = null;
  let asked = 0;
  let ended = false;

  return new Promise((resolve, reject) => {
    socket.onopen = () => say({ type: 'hello', build: values.build });
    socket.onerror = () => reject(new Error(`No connection to ${server}`));
    socket.onclose = ({ code: why }) => {
      if (ended) return;
      problem(`the server closed a connection (${why})`);
      fail(new Error('A connection was closed in the middle of a game'));
    };
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(String(data)) as ServerMessage;
      switch (message.type) {
        case 'hello': {
          const deck = starter(leader);
          return say(code ? { type: 'join', code, name: '', deck } : { type: 'create', name: '', deck, createKey: values.key });
        }
        case 'room':
          return resolve(message.room.code);
        case 'reload':
          return reject(new Error(`The server has other rules (version ${message.version}). Run this from the same version of the game.`));
        case 'rejected':
        case 'gone':
          problem(message.message);
          return reject(new Error(message.message));
        case 'welcome':
        case 'update': {
          if (message.type === 'update' && view && view.phase !== 'swap' && JSON.stringify(message.events.reduce(applyEvent, view)) !== JSON.stringify(message.view)) problem('the events did not lead to the new view');
          if (asked && message.number === asked) {
            waits.push(performance.now() - sent);
            asked = 0;
          }
          ({ view } = message);
          if (view.phase === 'over') {
            ended = true;
            say({ type: 'leave' });
            socket.close();
            return done();
          }
          const mine = view.phase === 'swap' ? !view.you.swapped : view.active === view.seat;
          if (!mine || asked) return;
          asked = message.number + 1;
          setTimeout(() => {
            sent = performance.now();
            say({ type: 'command', game: message.game, number: asked, command: randomCommand(view!, content, dice) });
          }, pace * (0.5 + Math.random()));
          return;
        }
      }
    };
    let sent = 0;
  });
}

async function game(index: number): Promise<void> {
  let seats = 2;
  let finish: () => void;
  let fail: (reason: Error) => void;
  const finished = new Promise<void>((resolve, reject) => ([finish, fail] = [resolve, reject]));
  finished.catch(() => {});
  const done = () => --seats === 0 && finish();
  const code = await seat(index * 2, 'churchill', null, done, (e) => fail(e));
  await seat(index * 2 + 1, 'rommel', code, done, (e) => fail(e));
  most = Math.max(most, ++playing);
  await finished.finally(() => playing--);
  over++;
}

const began = performance.now();
const results = await Promise.allSettled(Array.from({ length: games }, (_, i) => game(i)));
const failed = results.filter((r) => r.status === 'rejected');
waits.sort((a, b) => a - b);
const at = (part: number) => `${(waits[Math.floor((waits.length - 1) * part)] ?? 0).toFixed(1)} ms`;
console.log(`${over} of ${games} games played to the end in ${((performance.now() - began) / 1000).toFixed(0)} s, at most ${most} at once.`);
console.log(`${waits.length} moves. Half were answered within ${at(0.5)}, 99 of 100 within ${at(0.99)}, the slowest in ${at(1)}.`);
for (const [what, times] of problems) console.log(`Problem, ${times} times: ${what}`);
for (const { reason } of failed.slice(0, 3)) console.log(`Failed: ${(reason as Error).message}`);
process.exit(problems.size > 0 || failed.length > 0 ? 1 : 0);
