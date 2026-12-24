/** A battle that is played on a server, with the same face as one on this device. */
import { validate, type Command, type Content, type PlayerView } from '../../engine';
import type { Battle, BattleOptions } from '../battle';
import { framesFor, type Frame } from '../playback';
import { newStage } from '../stage';
import { modelPace } from '../staging';
import type { ServerMessage } from './protocol';

export interface OnlineBattle extends Battle {
  /** One step of the game, as the server tells it. */
  update(message: Extract<ServerMessage, { type: 'update' }>): void;
  /** The whole game again, after the connection was lost. Whatever was missed is in the log. */
  catchUp(message: Extract<ServerMessage, { type: 'welcome' }>): void;
  /** The server did not carry out the last command: time ran out just before it arrived. */
  refused(): void;
}

interface OnlineFrame extends Frame {
  /** Part of the opponent's turn, which is always shown in full. */
  theirs: boolean;
}

interface Options {
  content: Content;
  pace: BattleOptions['pace'];
  /** Sends a command to the server. */
  send: (command: Command, number: number) => void;
}

/** Taps made faster than the server answers wait their turn. More than this many are not meant. */
const WAITING = 3;

export function onlineBattle(first: Extract<ServerMessage, { type: 'welcome' }>, { content, pace, send }: Options): OnlineBattle {
  let { view, log, number } = first;
  /** The number of the command the server has not answered yet, or 0. */
  let asked = 0;
  let waiting: Command[] = [];

  const myMove = () => (view.phase === 'swap' ? !view.you.swapped : view.phase === 'main' && view.active === view.seat);
  const stage = newStage<OnlineFrame>(view, () => ({ ready: myMove() && asked === 0, log }));

  function advance(): void {
    if (!stage.next(advance)) stage.show(view, []);
  }

  function ask(command: Command): void {
    asked = number + 1;
    send(command, asked);
  }

  /** The next command that is still possible, now that the server has answered the one before. */
  function askNext(): void {
    while (asked === 0 && waiting.length > 0) {
      const command = waiting.shift()!;
      if (validate(view, command, content) === null) ask(command);
      else waiting = [];
    }
  }

  function hurry(): void {
    if (!stage.busy() || stage.frames().some((frame) => frame.theirs)) return;
    if (!myMove() && view.phase !== 'over') return;
    stage.clear();
    advance();
  }

  return {
    subscribe: stage.subscribe,
    getSnapshot: stage.getSnapshot,
    hurry,
    dispatch(command) {
      const error = validate(view, command, content);
      if (error) return error;
      stage.clear();
      advance();
      if (asked === 0) ask(command);
      else if (waiting.length < WAITING) waiting.push(command);
      return null;
    },
    leave() {
      waiting = [];
      stage.close();
    },
    record: () => undefined,

    update(message) {
      const before: PlayerView = view;
      ({ view, number } = message);
      log = [...log, ...message.log];
      if (number >= asked) asked = 0;
      const idle = !stage.busy();
      if (pace !== 'instant') {
        // The step that hands over the turn can be hurried along, like the player's own.
        const theirs = before.phase === 'main' && before.active !== before.seat && view.active !== view.seat;
        stage.add(framesFor(before, view, message.events, pace === 'models' ? modelPace : undefined).map((frame) => ({ ...frame, theirs })));
      }
      if (idle) advance();
      askNext();
    },
    catchUp(message) {
      ({ view, number, log } = message);
      // A command that was on its way has either been carried out or is lost. The player can see which.
      asked = 0;
      waiting = [];
      stage.clear();
      stage.show(view, []);
    },
    refused() {
      asked = 0;
      waiting = [];
      if (!stage.busy()) stage.show(view, []);
    },
  };
}
