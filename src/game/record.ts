/** A battle as text: the log for people, and one line from which the whole game can be played again move by move. */
import { findBattle } from '../content/campaigns';
import { apply, createGame, type Command, type Content, type PlayerSetup, type Seat, type Step } from '../engine';

/** Everything needed to play a game again: how it began, and every command since. */
export interface GameRecord {
  seed: number;
  players: [PlayerSetup, PlayerSetup];
  moves: string[];
  /** The id of a campaign battle, whose rules it was played by. */
  campaign?: string;
}

/** `0Pc4>u5@2`: whose move, what it is, and its details. */
export function moveText(seat: Seat, command: Command): string {
  switch (command.type) {
    case 'swap':
      return `${seat}S${command.cards.join('+')}`;
    case 'play':
      return `${seat}P${command.card}${command.target ? `>${command.target}` : ''}${command.slot === undefined ? '' : `@${command.slot}`}`;
    case 'attack':
      return `${seat}A${command.unit}>${command.target}`;
    case 'directive':
      return `${seat}D${command.target ? `>${command.target}` : ''}`;
    case 'endTurn':
      return `${seat}E`;
    case 'concede':
      return `${seat}C`;
  }
}

export function readMove(text: string): { seat: Seat; command: Command } {
  const [, who, what, about, target, slot] = /^([01])([SPADEC])([\w+]*)(?:>(\w+))?(?:@(\d+))?$/.exec(text) ?? [];
  const seat = Number(who) as Seat;
  const aim = target ? { target } : {};
  switch (what) {
    case 'S':
      return { seat, command: { type: 'swap', cards: about ? about.split('+') : [] } };
    case 'P':
      return { seat, command: { type: 'play', card: about, ...aim, ...(slot ? { slot: Number(slot) } : {}) } };
    case 'A':
      if (target) return { seat, command: { type: 'attack', unit: about, target } };
      break;
    case 'D':
      return { seat, command: { type: 'directive', ...aim } };
    case 'E':
      return { seat, command: { type: 'endTurn' } };
    case 'C':
      return { seat, command: { type: 'concede' } };
  }
  throw new Error(`"${text}" is not a move`);
}

const MARK = 'Replay:';

function deckText({ leader, deck }: PlayerSetup): string {
  const counts = new Map<string, number>();
  for (const id of deck) counts.set(id, (counts.get(id) ?? 0) + 1);
  return `${leader}=${[...counts].map(([id, n]) => (n === 1 ? id : `${id}*${n}`)).join(',')}`;
}

function readDeck(text: string): PlayerSetup {
  const [leader, cards] = text.split('=');
  return { leader, deck: cards.split(',').flatMap((part) => Array<string>(Number(part.split('*')[1] ?? 1)).fill(part.split('*')[0])) };
}

/** The text that "Copy this game" copies. */
export function gameText(title: string, log: string[], record: GameRecord | undefined): string {
  const lines = log.map((line) => (line.startsWith('# ') ? `\n${line.slice(2)}` : line));
  const replay = record ? ['', `${MARK} ${[`${record.seed}${record.campaign ? `@${record.campaign}` : ''}`, ...record.players.map(deckText), record.moves.join(' ')].join('; ')}`] : [];
  return [title, ...lines, ...replay].join('\n');
}

/** Finds the replay line in a copied game, wherever it was pasted. */
export function readGame(text: string): GameRecord {
  const line = text.split(/\r?\n/).find((l) => l.includes(MARK));
  if (!line) throw new Error(`There is no line that starts with "${MARK}"`);
  const [start, first, second, moves] = line.slice(line.indexOf(MARK) + MARK.length).split(';').map((part) => part.trim());
  const [seed, campaign] = start.split('@');
  return { seed: Number(seed), ...(campaign ? { campaign } : {}), players: [readDeck(first), readDeck(second)], moves: moves ? moves.split(' ') : [] };
}

/** Plays a recorded game again. It has to be the same version of the game, or the moves may no longer be possible. */
export function* replay(record: GameRecord, content: Content): Generator<Step & { move: string | null }> {
  const found = findBattle(record.campaign);
  if (record.campaign && !found) throw new Error(`There is no battle "${record.campaign}"`);
  let step = createGame({ ...record, special: found?.battle.rules }, content);
  yield { ...step, move: null };
  for (const move of record.moves) {
    const { seat, command } = readMove(move);
    const next = apply(step.state, seat, command, content);
    if ('error' in next) throw new Error(`"${move}" is not possible here: ${next.error.message}`);
    step = next;
    yield { ...step, move };
  }
}
