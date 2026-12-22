/**
 * One battle as the screen sees it: a view to draw, what is happening right now, and a way to send commands. It has no
 * React in it. Online play will offer the same face in milestone 6.
 */
import { apply, createGame, eventsFor, seedRng, viewFor, type Command, type Content, type GameEvent, type PlayerSetup, type PlayerView, type RngState, type RuleError, type Seat, type Step } from '../engine';
import { describeEvents, sideName, sidesOf } from './log';
import { framesFor, type Frame } from './playback';
import { saveBattle, type SavedBattle, type Storage } from './saves';

export interface BattleSnapshot {
  /** The view to draw. While something is being shown this can be behind the game itself. */
  view: PlayerView;
  /** What is being shown right now. */
  events: GameEvent[];
  /** Counts frames, so the screen can tell two alike apart. */
  frame: number;
  /** The player may act: it is their move and everything has been shown. */
  ready: boolean;
  log: string[];
}

export interface Battle {
  subscribe(listener: () => void): () => void;
  getSnapshot(): BattleSnapshot;
  /** Carries out the player's command, or says why not. */
  dispatch(command: Command): RuleError | null;
  /** Shows the end of the player's own action at once. Does nothing while the opponent is moving. */
  hurry(): void;
  /** Stops all timers. The battle can be carried on later from its save. */
  leave(): void;
}

export interface BattleOptions {
  content: Content;
  opponent: (view: PlayerView, content: Content, rng: RngState) => Command;
  storage: Storage | null;
  /** `instant` shows nothing on the way, for tests. */
  pace?: 'normal' | 'instant';
}

/** The pause before each of the computer's actions, so a person can follow. */
const THINKING = 400;

export function newBattle(setup: { seed: number; players: [PlayerSetup, PlayerSetup]; human: Seat }, options: BattleOptions): Battle {
  const { state } = createGame(setup, options.content);
  return openBattle({ state, human: setup.human, log: [] }, options);
}

export function openBattle(saved: SavedBattle, { content, opponent, storage, pace = 'normal' }: BattleOptions): Battle {
  const { human } = saved;
  const computer: Seat = human === 0 ? 1 : 0;
  let { state, log } = saved;
  // The computer's own dice, not the game's. They only settle ties between equally good moves.
  const dice = seedRng(state.nextUnit * 1000 + state.turn);
  const listeners = new Set<() => void>();
  let queue: Frame[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  let snapshot: BattleSnapshot;

  const waitsFor = (seat: Seat) => (state.phase === 'swap' ? !state.players[seat].swapped : state.phase === 'main' && state.active === seat);

  function publish(view: PlayerView, events: GameEvent[]): void {
    const ready = events.length === 0 && queue.length === 0 && waitsFor(human);
    snapshot = { view, events, frame: ++frame, ready, log };
    listeners.forEach((listener) => listener());
  }

  function commit(step: Step): void {
    const before = viewFor(state, human);
    const after = viewFor(step.state, human);
    const events = eventsFor(step.events, human);
    log = [...log, ...describeStep(events, before, after, content)];
    state = step.state;
    saveBattle({ state, human, log }, storage);
    if (pace === 'normal') queue.push(...framesFor(before, after, events));
  }

  /** Shows the next frame, or lets the computer move, or hands over to the player. */
  function advance(): void {
    timer = undefined;
    const next = queue.shift();
    if (next) {
      publish(next.view, next.events);
      timer = setTimeout(advance, next.ms);
      return;
    }
    if (waitsFor(computer) && pace === 'normal') {
      publish(viewFor(state, human), []);
      timer = setTimeout(() => {
        computerMoves();
        advance();
      }, THINKING);
      return;
    }
    while (waitsFor(computer)) computerMoves();
    publish(viewFor(state, human), []);
  }

  function computerMoves(): void {
    const step = apply(state, computer, opponent(viewFor(state, computer), content, dice), content);
    if ('error' in step) throw new Error(`The computer tried something illegal: ${step.error.message}`);
    commit(step);
  }

  function hurry(): void {
    if (queue.length === 0 && timer === undefined) return;
    if (!waitsFor(human) && state.phase !== 'over') return;
    clearTimeout(timer);
    queue = [];
    advance();
  }

  function dispatch(command: Command): RuleError | null {
    const step = apply(state, human, command, content);
    if ('error' in step) return step.error;
    hurry();
    clearTimeout(timer);
    queue = [];
    commit(step);
    advance();
    return null;
  }

  snapshot = { view: viewFor(state, human), events: [], frame, ready: waitsFor(human), log };
  // Swapping opening cards happens at the same time for both, so the computer settles its own straight away.
  if (state.phase === 'swap' && waitsFor(computer)) {
    computerMoves();
    queue = [];
    snapshot = { ...snapshot, view: viewFor(state, human), log };
  } else if (!waitsFor(human)) {
    advance();
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    dispatch,
    hurry,
    leave() {
      clearTimeout(timer);
      timer = undefined;
      queue = [];
      listeners.clear();
    },
  };
}

/** One step's log lines, with a heading where a new turn begins. */
function describeStep(events: GameEvent[], before: PlayerView, after: PlayerView, content: Content): string[] {
  const at = events.findIndex((e) => e.type === 'turnStarted');
  const lines = (part: GameEvent[]) => describeEvents(part, sidesOf(before), sidesOf(after), content);
  if (at < 0) return lines(events);
  const { seat, turn } = events[at] as Extract<GameEvent, { type: 'turnStarted' }>;
  return [...lines(events.slice(0, at)), `# Turn ${turn}: ${sideName(sidesOf(after), seat, content)}`, ...lines(events.slice(at + 1))];
}
