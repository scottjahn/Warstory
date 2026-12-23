/** Trying a command out, using only what one player can see. */
import { apply } from './game';
import { unitStats } from './units';
import type { Command, Content, GameState, OwnSide, PlayerState, PlayerView, TargetId } from './types';

/** Stands for a card the player cannot see. It has no entry in the content, so it can be drawn but not played. */
export const UNKNOWN = '?';

const unknown = (count: number): string[] => Array<string>(count).fill(UNKNOWN);

/** A full game that looks just like `view`, with every hidden card unknown. */
export function imagine(view: PlayerView): GameState {
  const { hand, handCount: _, deckCount, ...you } = view.you;
  const { handCount, deckCount: theirDeck, ...them } = view.opponent as OwnSide;
  const own: PlayerState = { ...you, hand, deck: unknown(deckCount), nextCard: 1_000_000 };
  const other: PlayerState = { ...them, hand: unknown(handCount).map((card, i) => ({ id: `?${i}`, card })), deck: unknown(theirDeck), nextCard: 1_000_000 };
  return {
    rules: view.rules,
    rng: [1, 2, 3, 4],
    phase: view.phase,
    turn: view.turn,
    first: view.first,
    active: view.active,
    players: view.seat === 0 ? [own, other] : [other, own],
    nextUnit: 1_000_000,
    result: view.result,
    ...(view.special ? { special: view.special } : {}),
  };
}

export interface Change {
  damage: number;
  restored: number;
  destroyed: boolean;
  /** Dug In takes a hit for it. */
  blocked: boolean;
  suppressed: boolean;
  /** How much Strength it loses for a while. */
  weakened: number;
}

/** Everything about the command that is certain. Where chance decides, the outcome stops there. */
export interface Outcome {
  /** What happens to each unit and leader the command touches. */
  changes: Record<TargetId, Change>;
  /** The command wins the game at once. */
  wins: boolean;
  /** More happens than is shown here, and chance decides what. */
  random: boolean;
}

function strengthIn(state: GameState, id: TargetId, content: Content): number {
  const row = state.players.find((p) => p.units.some((u) => u.id === id))?.units ?? [];
  const unit = row.find((u) => u.id === id);
  return unit ? unitStats(unit, row, content).strength : 0;
}

/** What a command would do, or null if it is not legal. */
export function preview(view: PlayerView, command: Command, content: Content): Outcome | null {
  const before = imagine(view);
  const step = apply(before, view.seat, command, content);
  if ('error' in step) return null;
  const changes: Record<TargetId, Change> = {};
  const change = (id: TargetId) => (changes[id] ??= { damage: 0, restored: 0, destroyed: false, blocked: false, suppressed: false, weakened: 0 });
  const chance = step.events.findIndex((e) => e.type === 'pickedAtRandom');
  const certain = chance < 0 ? step.events : step.events.slice(0, chance);
  for (const event of certain) {
    if (event.type === 'damaged') change(event.target).damage += event.amount;
    if (event.type === 'restored') change(event.target).restored += event.amount;
    if (event.type === 'unitDestroyed') change(event.unit).destroyed = true;
    if (event.type === 'keywordLost' && event.keyword === 'dugIn') change(event.unit).blocked = true;
    if (event.type === 'suppressed') change(event.unit).suppressed = true;
    if (event.type === 'buffed' && event.strength < 0) change(event.unit).weakened = Math.max(0, strengthIn(before, event.unit, content) - strengthIn(step.state, event.unit, content));
  }
  return { changes, wins: certain.some((e) => e.type === 'gameOver' && e.result.winner === view.seat), random: chance >= 0 };
}
