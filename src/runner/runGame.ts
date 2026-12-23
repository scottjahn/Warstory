import { randomCommand } from '../ai/randomPlayer';
import { apply, createGame, seedRng, viewFor, type BattleRules, type Command, type Content, type GameState, type PlayerSetup, type PlayerView, type RngState, type Seat, type Step } from '../engine';

/** Chooses a command from what one player can see. */
export type Policy = (view: PlayerView, content: Content, rng: RngState) => Command;

export interface GameOptions {
  seed: number;
  players: [PlayerSetup, PlayerSetup];
  special?: BattleRules;
  content: Content;
  /** Who plays each seat; random players if left out. */
  policies?: [Policy, Policy];
  /** Called after the deal (with no command) and after every command. */
  onStep?: (step: Step, before: GameState, command: Command | null) => void;
}

/** Far more commands than any real game takes. Reaching it means a game that cannot end. */
const MAX_COMMANDS = 20_000;

/** Plays one whole game and returns how it ended. */
export function runGame({ seed, players, special, content, policies = [randomCommand, randomCommand], onStep }: GameOptions): GameState {
  const deal = createGame({ seed, players, special }, content);
  let state = deal.state;
  onStep?.(deal, state, null);
  // The players' own dice, kept apart from the game's.
  const rng = seedRng(seed ^ 0x5ca1ab1e);
  for (let i = 0; i < MAX_COMMANDS; i++) {
    if (state.phase === 'over') return state;
    const seat: Seat = state.phase === 'swap' ? (state.players[0].swapped ? 1 : 0) : state.active;
    const command = policies[seat](viewFor(state, seat), content, rng);
    const step = apply(state, seat, command, content);
    if ('error' in step) throw new Error(`Seed ${seed}: ${JSON.stringify(command)} was refused: ${step.error.message}`);
    onStep?.(step, state, command);
    state = step.state;
  }
  throw new Error(`Seed ${seed}: the game did not end`);
}
