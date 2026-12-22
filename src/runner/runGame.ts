import { randomCommand } from '../ai/randomPlayer';
import { apply, createGame, seedRng, viewFor, type Command, type Content, type GameState, type PlayerSetup, type Seat, type Step } from '../engine';

export interface GameOptions {
  seed: number;
  players: [PlayerSetup, PlayerSetup];
  content: Content;
  /** Called after the deal (with no command) and after every command. */
  onStep?: (step: Step, before: GameState, command: Command | null) => void;
}

/** Far more commands than any real game takes. Reaching it means a game that cannot end. */
const MAX_COMMANDS = 20_000;

/** Plays one whole game between two random players and returns how it ended. */
export function runGame({ seed, players, content, onStep }: GameOptions): GameState {
  const deal = createGame({ seed, players }, content);
  let state = deal.state;
  onStep?.(deal, state, null);
  // The players' own dice, kept apart from the game's.
  const rng = seedRng(seed ^ 0x5ca1ab1e);
  for (let i = 0; i < MAX_COMMANDS; i++) {
    if (state.phase === 'over') return state;
    const seat: Seat = state.phase === 'swap' ? (state.players[0].swapped ? 1 : 0) : state.active;
    const command = randomCommand(viewFor(state, seat), content, rng);
    const step = apply(state, seat, command, content);
    if ('error' in step) throw new Error(`Seed ${seed}: ${JSON.stringify(command)} was refused: ${step.error.message}`);
    onStep?.(step, state, command);
    state = step.state;
  }
  throw new Error(`Seed ${seed}: the game did not end`);
}
