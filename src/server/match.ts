/**
 * Two seats and the game between them. Nothing here touches the network, the disk or the clock. A match is plain JSON, so
 * it can be kept as it is, and is changed in place.
 */
import { apply, createGame, eventsFor, viewFor, type Command, type Content, type GameEvent, type GameState, type PlayerSetup, type RuleError, type Seat, type Seed } from '../engine';
import { describeStep } from '../game/log';
import type { GameNow, Room } from '../game/online/protocol';

export interface Place extends PlayerSetup {
  name: string;
  /** A fingerprint of the seat's private key; the key itself is never kept. */
  keyHash: string;
  /** Commands carried out in this game. */
  number: number;
  /** Turns in a row in which this player's time ran out. */
  missed: number;
  log: string[];
  rematch: boolean;
  /** Gone for good. */
  left: boolean;
}

export interface Match {
  format: 1;
  code: string;
  kind: Room['kind'];
  /** 0 until the first game begins. */
  game: number;
  /** The first is whoever made the room. */
  seats: Place[];
  state: GameState | null;
}

/** What one step means for one player. */
export interface News {
  events: GameEvent[];
  log: string[];
}

export const newPlace = (setup: PlayerSetup, name: string, keyHash: string): Place => ({ ...setup, name, keyHash, number: 0, missed: 0, log: [], rematch: false, left: false });

export const isPlaying = ({ state }: Match): boolean => state !== null && state.phase !== 'over';

/** Whoever the game is waiting for. Opening cards are swapped by both at once. */
export function waitingFor({ state }: Match): Seat[] {
  if (!state || state.phase === 'over') return [];
  return state.phase === 'main' ? [state.active] : ([0, 1] as const).filter((seat) => !state.players[seat].swapped);
}

/** Begins a game: the first one, or a rematch. */
export function begin(match: Match, seed: Seed, content: Content): void {
  const [one, two] = match.seats;
  match.state = createGame({ seed, players: [one, two] }, content).state;
  match.game++;
  for (const place of match.seats) Object.assign(place, { number: 0, missed: 0, log: [], rematch: false });
}

/** Carries out one command, and says what each player gets to know of it. */
function step(match: Match, seat: Seat, command: Command, content: Content, note: string[] = []): [News, News] | RuleError {
  const before = match.state!;
  const next = apply(before, seat, command, content);
  if ('error' in next) return next.error;
  const news = ([0, 1] as const).map((viewer): News => {
    const events = eventsFor(next.events, viewer);
    return { events, log: [...note, ...describeStep(events, viewFor(before, viewer), viewFor(next.state, viewer), content)] };
  }) as [News, News];
  match.state = next.state;
  match.seats.forEach((place, viewer) => place.log.push(...news[viewer].log));
  return news;
}

export function play(match: Match, seat: Seat, command: Command, content: Content): [News, News] | RuleError {
  const news = step(match, seat, command, content);
  if ('code' in news) return news;
  match.seats[seat].number++;
  if (command.type === 'endTurn') match.seats[seat].missed = 0;
  return news;
}

/** Someone's time has run out. Opening cards are kept, a turn ends, and the second turn missed in a row loses the game. */
export function timeUp(match: Match, content: Content): [News, News][] {
  return waitingFor(match).map((seat) => {
    const place = match.seats[seat];
    let command: Command = { type: 'swap', cards: [] };
    const note: string[] = [];
    if (match.state!.phase === 'main') {
      const lost = ++place.missed >= 2;
      command = lost ? { type: 'concede', timeout: true } : { type: 'endTurn' };
      if (!lost) note.push('Time is up.');
    }
    const news = step(match, seat, command, content, note);
    if ('code' in news) throw new Error(`Time was up, but the rules said: ${news.message}`);
    return news;
  });
}

/** The game as this player may see it, without the time left, which only the server's clock knows. */
export const gameFor = (match: Match, seat: Seat): Omit<GameNow, 'left'> => ({
  game: match.game,
  number: match.seats[seat].number,
  view: viewFor(match.state!, seat),
  warned: match.seats[seat].missed > 0,
});
