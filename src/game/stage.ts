/** Shows what happens in a battle one frame after another. Battles on this device and online ones both play on one. */
import type { GameEvent, PlayerView } from '../engine';
import type { Frame } from './playback';

export interface BattleSnapshot {
  /** The view to draw. While something is being shown this can be behind the game itself. */
  view: PlayerView;
  /** What is being shown right now. */
  events: GameEvent[];
  /** What follows in the same step. */
  coming: GameEvent[];
  /** Counts frames, so the screen can tell two alike apart. */
  frame: number;
  /** The player may act: it is their move and everything has been shown. */
  ready: boolean;
  log: string[];
}

export interface Stage<F extends Frame> {
  subscribe(listener: () => void): () => void;
  getSnapshot(): BattleSnapshot;
  /** Draws this now. */
  show(view: PlayerView, events: GameEvent[], coming?: GameEvent[]): void;
  add(frames: F[]): void;
  /** Draws the next frame and calls `then` when its time is up. False when there is none left. */
  next(then: () => void): boolean;
  after(ms: number, then: () => void): void;
  /** The frame on screen, if its time is not up, and those to come. */
  frames(): F[];
  /** Something is on screen for a while, or `after` is still waiting. */
  busy(): boolean;
  /** Drops every frame and timer. */
  clear(): void;
  close(): void;
}

/** `now` says whether it is the player's move, and what the log says. */
export function newStage<F extends Frame>(first: PlayerView, now: () => { ready: boolean; log: string[] }): Stage<F> {
  const listeners = new Set<() => void>();
  let queue: F[] = [];
  let current: F | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let snapshot: BattleSnapshot = { view: first, events: [], coming: [], frame: 0, ...now() };

  function after(ms: number, then: () => void): void {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      current = undefined;
      then();
    }, ms);
  }
  function clear(): void {
    clearTimeout(timer);
    timer = undefined;
    current = undefined;
    queue = [];
  }
  function show(view: PlayerView, events: GameEvent[], coming: GameEvent[] = []): void {
    const { ready, log } = now();
    snapshot = { view, events, coming, frame: snapshot.frame + 1, ready: ready && events.length === 0 && queue.length === 0, log };
    listeners.forEach((listener) => listener());
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    show,
    add: (frames) => queue.push(...frames),
    next(then) {
      const frame = queue.shift();
      if (!frame) return false;
      after(frame.ms, then);
      current = frame;
      show(frame.view, frame.events, frame.coming);
      return true;
    },
    after,
    frames: () => (current ? [current, ...queue] : queue),
    busy: () => timer !== undefined || queue.length > 0,
    clear,
    close() {
      clear();
      listeners.clear();
    },
  };
}
