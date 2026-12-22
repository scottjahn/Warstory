/** The computer opponent for a battle on this device. It thinks in a web worker where there is one. */
import { computerPlayer, type Level } from '../ai/planner';
import { nextInt, type Command, type Content, type PlayerView, type RngState } from '../engine';
import type { Answer, Question } from './opponentWorker';

/** Chooses a move from what the computer's side can see, now or a little later. */
export type Opponent = (view: PlayerView, content: Content, rng: RngState) => Command | Promise<Command>;

/** Far longer than any move should take. After this the worker counts as lost. */
const PATIENCE = 15_000;

let worker: Worker | null = null;
let questions = 0;

function lose(): void {
  worker?.terminate();
  worker = null;
}

/** Asks the worker, and rejects if it cannot answer. */
function ask(question: Question): Promise<Command> {
  worker ??= new Worker(new URL('./opponentWorker.ts', import.meta.url), { type: 'module' });
  const asked = worker;
  return new Promise((resolve, reject) => {
    const done = () => {
      clearTimeout(timer);
      asked.removeEventListener('message', heard);
      asked.removeEventListener('error', failed);
    };
    const heard = ({ data }: MessageEvent<Answer>) => {
      if (data.id !== question.id) return;
      done();
      resolve(data.command);
    };
    const failed = () => {
      done();
      if (worker === asked) lose();
      reject(new Error('The computer player stopped'));
    };
    const timer = setTimeout(failed, PATIENCE);
    asked.addEventListener('message', heard);
    asked.addEventListener('error', failed);
    asked.postMessage(question);
  });
}

export function opponentAt(level: Level): Opponent {
  const here = computerPlayer(level);
  return (view, content, rng) => {
    if (typeof Worker === 'undefined') return here(view, content, rng);
    // Without a working worker the screen pauses for a moment, which is better than a battle that never goes on.
    const dice: RngState = [...rng];
    nextInt(rng, 0, 1);
    try {
      return ask({ id: ++questions, level, view, rng: dice }).catch(() => here(view, content, dice));
    } catch {
      return here(view, content, dice);
    }
  };
}
