/**
 * One battle as the screen sees it: a view to draw, what is happening right now, and a way to send commands. It has no
 * React in it. `online/onlineBattle.ts` offers the same face for a game on a server.
 */
import type { Level } from '../ai/planner';
import { apply, createGame, eventsFor, seedRng, viewFor, type BattleRules, type Command, type Content, type PlayerSetup, type RuleError, type Seat, type Step } from '../engine';
import { describeStep } from './log';
import type { Opponent } from './opponent';
import { framesFor } from './playback';
import { addProgress } from './progress';
import { moveText, type GameRecord } from './record';
import { saveBattle, type SavedBattle, type Storage } from './saves';
import { newStage, type BattleSnapshot } from './stage';
import { modelPace } from './staging';

export interface Battle {
  subscribe(listener: () => void): () => void;
  getSnapshot(): BattleSnapshot;
  /** Carries out the player's command, or says why not. */
  dispatch(command: Command): RuleError | null;
  /** Shows the end of the player's own action at once. Does nothing while the opponent is moving. */
  hurry(): void;
  /** Stops all timers. The battle can be carried on later from its save. */
  leave(): void;
  /** How the battle began and every move since, or undefined if it did not begin with a deal or is played online. */
  record(): GameRecord | undefined;
  /** Missing when the opponent is a person. */
  level?: Level;
  /** The id of a campaign battle. */
  campaign?: string;
}

export interface BattleOptions {
  content: Content;
  opponent: Opponent;
  storage: Storage | null;
  /** `models` leaves time for what the models on the board do. `instant` shows nothing on the way, for tests. */
  pace?: 'normal' | 'models' | 'instant';
}

/** The least time each of the computer's actions takes, so a person can follow. */
const THINKING = 400;

interface NewBattle {
  seed: number;
  players: [PlayerSetup, PlayerSetup];
  human: Seat;
  level?: Level;
  /** For a campaign battle, its id and its own rules. */
  campaign?: { id: string; rules: BattleRules };
}

export function newBattle({ seed, players, human, level = 'normal', campaign }: NewBattle, options: BattleOptions): Battle {
  const { state } = createGame({ seed, players, special: campaign?.rules }, options.content);
  const story = campaign ? { campaign: campaign.id } : {};
  return openBattle({ state, human, log: [], level, record: { seed, players, moves: [], ...story }, ...story }, options);
}

export function openBattle(saved: SavedBattle, { content, opponent, storage, pace = 'normal' }: BattleOptions): Battle {
  const { human, level, campaign } = saved;
  const computer: Seat = human === 0 ? 1 : 0;
  let { state, log, record } = saved;
  // The computer's own dice, not the game's. They only settle ties between equally good moves.
  const dice = seedRng(state.nextUnit * 1000 + state.turn);
  /** Goes up whenever an answer the computer is still thinking about would come too late. */
  let question = 0;

  const waitsFor = (seat: Seat) => (state.phase === 'swap' ? !state.players[seat].swapped : state.phase === 'main' && state.active === seat);

  const stage = newStage(viewFor(state, human), () => ({ ready: waitsFor(human), log }));

  function commit(step: Step, seat: Seat, command: Command): void {
    const before = viewFor(state, human);
    const after = viewFor(step.state, human);
    const events = eventsFor(step.events, human);
    log = [...log, ...describeStep(events, before, after, content)];
    state = step.state;
    record = record && { ...record, moves: [...record.moves, moveText(seat, command)] };
    // At the same moment as the save goes, so that a page closed too soon cannot lose the victory.
    if (campaign && state.result?.winner === human) addProgress({ [campaign]: level }, storage);
    saveBattle({ state, human, log, level, record, ...(campaign ? { campaign } : {}) }, storage);
    if (pace !== 'instant') stage.add(framesFor(before, after, events, pace === 'models' ? modelPace : undefined));
  }

  /** Shows the next frame, or lets the computer move, or hands over to the player. */
  function advance(): void {
    if (stage.next(advance)) return;
    if (waitsFor(computer) && pace !== 'instant') {
      stage.show(viewFor(state, human), []);
      // The screen is drawn first, in case the computer has to think here and not in a worker.
      stage.after(0, () => computerMoves(THINKING));
      return;
    }
    while (waitsFor(computer)) if (!computerMoves()) return;
    stage.show(viewFor(state, human), []);
  }

  function carryOut(command: Command): void {
    const step = apply(state, computer, command, content);
    if ('error' in step) throw new Error(`The computer tried something illegal: ${step.error.message}`);
    commit(step, computer, command);
  }

  /** Asks the computer for its move. True if it was made at once; otherwise the battle goes on by itself later. */
  function computerMoves(pause = 0): boolean {
    const asked = ++question;
    const answer = opponent(viewFor(state, computer), content, dice);
    const goOn = (command: Command) => {
      if (asked !== question) return;
      carryOut(command);
      // The player may still be choosing which opening cards to swap, and has no need to see this.
      if (state.phase === 'swap') stage.clear();
      advance();
    };
    if (answer instanceof Promise) {
      const paused = new Promise<void>((resolve) => stage.after(pause, resolve));
      void Promise.all([answer, paused]).then(([command]) => goOn(command));
      return false;
    }
    if (pause > 0) {
      stage.after(pause, () => goOn(answer));
      return false;
    }
    carryOut(answer);
    return true;
  }

  function hurry(): void {
    if (!stage.busy()) return;
    if (!waitsFor(human) && state.phase !== 'over') return;
    stage.clear();
    question++;
    advance();
  }

  function dispatch(command: Command): RuleError | null {
    const step = apply(state, human, command, content);
    if ('error' in step) return step.error;
    hurry();
    stage.clear();
    question++;
    commit(step, human, command);
    advance();
    return null;
  }

  // Swapping opening cards happens at the same time for both, so the computer settles its own straight away.
  // The player settles theirs without waiting for it.
  if (state.phase === 'swap' && waitsFor(computer)) {
    if (computerMoves()) {
      stage.clear();
      stage.show(viewFor(state, human), []);
    }
  } else if (!waitsFor(human)) {
    advance();
  }

  return {
    subscribe: stage.subscribe,
    getSnapshot: stage.getSnapshot,
    dispatch,
    hurry,
    leave() {
      question++;
      stage.close();
    },
    record: () => record,
    level,
    campaign,
  };
}
