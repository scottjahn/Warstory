/**
 * What the browser and the server say to each other over `/ws`, as JSON. The browser says `hello` first, with the key to
 * its seat if it has one, so a connection that broke can be taken up again at any moment.
 */
import type { Command, GameEvent, PlayerSetup, PlayerView } from '../../engine';

/** The longest name a player can have. */
export const PLAYER_NAME_LENGTH = 16;

/** Letters and digits that cannot be mistaken for one another, for the codes people read out to each other. */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
const CODE = new RegExp(`^[${CODE_LETTERS}]{${CODE_LENGTH}}$`);

/** A code as someone may have typed it, or null if it cannot be one. */
export function readCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[\s-]/g, '');
  return CODE.test(code) ? code : null;
}

/** All that players can say to each other. */
export const PHRASES = {
  hello: 'Hello, and good luck.',
  thinking: 'Give me a moment.',
  sorry: 'Sorry, I was away.',
  nice: 'Nice move.',
  surprise: 'I did not see that coming.',
  mistake: 'That was a mistake.',
  thanks: 'Thank you.',
  goodGame: 'Good game.',
} as const;
export type Phrase = keyof typeof PHRASES;
/** Milliseconds from one phrase of a player to their next. */
export const PHRASE_GAP = 4000;

export type ClientMessage =
  /** `build` says which rules this copy of the game has; `key` is a seat's private key. */
  | { type: 'hello'; build: string; key?: string }
  | { type: 'create'; name: string; deck: PlayerSetup; createKey?: string }
  | { type: 'join'; code: string; name: string; deck: PlayerSetup }
  /** Plays against whoever else is waiting. No name: strangers are not told one. */
  | { type: 'quickMatch'; deck: PlayerSetup; createKey?: string }
  /** `number` counts this player's commands in this game from 1, so that one sent twice counts once. */
  | { type: 'command'; game: number; number: number; command: Command }
  | { type: 'rematch' }
  | { type: 'say'; phrase: Phrase }
  | { type: 'leave' }
  /** Asks for a `pong`, to find out whether the connection still works. */
  | { type: 'ping' };

export interface Room {
  code: string;
  kind: 'friend' | 'quick';
  /** This player has asked for a rematch. */
  rematch: boolean;
  /** Null while nobody has joined. */
  opponent: null | {
    /** Empty in a quick match, and when they gave none. */
    name: string;
    leader: string;
    /** They are connected at the moment. */
    here: boolean;
    /** They have gone for good. */
    left: boolean;
    rematch: boolean;
  };
}

/** The game as it is now for one player. */
export interface GameNow {
  /** 1 for the first game in a room, 2 for the rematch, and so on. */
  game: number;
  /** How many of this player's commands have been carried out. */
  number: number;
  view: PlayerView;
  /** Milliseconds until time runs out for whoever is to move, or null when the game is over. */
  left: number | null;
  /** This player's time ran out in their last turn. If it does so again, they lose. */
  warned: boolean;
}

export type ServerMessage =
  | { type: 'hello'; version: string; needsKey: boolean }
  /** The server has other rules than this copy of the game. */
  | { type: 'reload'; version: string }
  /** The private key to the seat just taken. */
  | { type: 'seat'; key: string }
  /** Who is in the room. When there is a game, `welcome` comes first. */
  | { type: 'room'; room: Room }
  /** The whole game, when it begins and after every new connection. `log` is all of it. */
  | ({ type: 'welcome'; log: string[] } & GameNow)
  /** One step of the game. `log` is what it adds. */
  | ({ type: 'update'; events: GameEvent[]; log: string[] } & GameNow)
  /** Somebody in the room said something: the other player, or this one, who hears it back. */
  | { type: 'said'; mine: boolean; phrase: Phrase }
  | { type: 'rejected'; message: string }
  /** The seat is no more. `message` says why, or is empty when the player gave it up. */
  | { type: 'gone'; message: string }
  /** The same seat was opened somewhere else, and this connection is no longer used. */
  | { type: 'replaced' }
  | { type: 'pong' };

/* ---------- Reading what a browser sent ---------- */

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown, longest: number): string | undefined => (typeof value === 'string' && value.length <= longest ? value : undefined);
const id = (value: unknown): string | undefined => (typeof value === 'string' && /^[\w-]{1,40}$/.test(value) ? value : undefined);
const count = (value: unknown, most: number): number | undefined => (Number.isInteger(value) && (value as number) >= 0 && (value as number) <= most ? (value as number) : undefined);
function ids(value: unknown, most: number): string[] | undefined {
  if (!Array.isArray(value) || value.length > most) return undefined;
  const list = value.map(id);
  return list.every((item) => item !== undefined) ? list : undefined;
}

/** A name on one line, without anything invisible, cut to length. */
export const cleanName = (name: string): string => name.replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim().slice(0, PLAYER_NAME_LENGTH).trim();

function readDeck(value: unknown): PlayerSetup | undefined {
  if (!isObject(value)) return undefined;
  const leader = id(value.leader);
  const deck = ids(value.deck, 60);
  return leader !== undefined && deck ? { leader, deck } : undefined;
}

/** Copies out the parts a command has, so that nothing else in the message gets any further. */
function readCommand(value: unknown): Command | undefined {
  if (!isObject(value)) return undefined;
  const target = id(value.target);
  if (value.target !== undefined && target === undefined) return undefined;
  switch (value.type) {
    case 'swap': {
      const cards = ids(value.cards, 10);
      return cards && { type: 'swap', cards };
    }
    case 'play': {
      const card = id(value.card);
      const slot = count(value.slot, 100);
      if (card === undefined || (value.slot !== undefined && slot === undefined)) return undefined;
      return { type: 'play', card, ...(target === undefined ? {} : { target }), ...(slot === undefined ? {} : { slot }) };
    }
    case 'attack': {
      const unit = id(value.unit);
      return unit !== undefined && target !== undefined ? { type: 'attack', unit, target } : undefined;
    }
    case 'directive':
      return { type: 'directive', ...(target === undefined ? {} : { target }) };
    case 'endTurn':
    case 'concede':
      return { type: value.type };
    default:
      return undefined;
  }
}

/** The message in a text from a browser, or null if it is not one. Nothing about it is trusted. */
export function readClientMessage(raw: string): ClientMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(value)) return null;
  switch (value.type) {
    case 'hello': {
      const build = text(value.build, 40);
      const key = text(value.key, 100);
      return build === undefined ? null : { type: 'hello', build, ...(key ? { key } : {}) };
    }
    case 'create':
    case 'join':
    case 'quickMatch': {
      const deck = readDeck(value.deck);
      if (!deck) return null;
      const createKey = text(value.createKey, 100);
      if (value.type === 'quickMatch') return { type: 'quickMatch', deck, ...(createKey ? { createKey } : {}) };
      const name = cleanName(text(value.name, 200) ?? '');
      if (value.type === 'create') return { type: 'create', name, deck, ...(createKey ? { createKey } : {}) };
      return { type: 'join', code: readCode(text(value.code, 20) ?? '') ?? '', name, deck };
    }
    case 'command': {
      const command = readCommand(value.command);
      const game = count(value.game, 1e6);
      const number = count(value.number, 1e6);
      return command && game !== undefined && number !== undefined ? { type: 'command', game, number, command } : null;
    }
    case 'say':
      return typeof value.phrase === 'string' && Object.hasOwn(PHRASES, value.phrase) ? { type: 'say', phrase: value.phrase as Phrase } : null;
    case 'rematch':
    case 'leave':
    case 'ping':
      return { type: value.type };
    default:
      return null;
  }
}
