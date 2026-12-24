/**
 * This browser's side of online play: the connection, the seat, and the battle. Phones cut connections whenever the
 * screen locks, so losing one is routine: it connects again by itself, shows its key, and is told how the game stands.
 */
import type { Content, PlayerSetup } from '../../engine';
import type { BattleOptions } from '../battle';
import type { Storage } from '../saves';
import { onlineBattle, type OnlineBattle } from './onlineBattle';
import type { ClientMessage, GameNow, Phrase, Room, ServerMessage } from './protocol';
import { loadSeat, saveSeat } from './seat';
import { socketAddress } from './server';

/** `id` counts, so that the same words twice are two things said. */
export interface Said {
  id: number;
  mine: boolean;
  phrase: Phrase;
}

export interface OnlineSnapshot {
  /** `lost` keeps trying by itself. `outdated` and `replaced` have stopped for good. */
  link: 'connecting' | 'on' | 'lost' | 'outdated' | 'replaced';
  /** This device holds a seat, so there is a room or a game to go back to. */
  seated: boolean;
  /** This server only lets people make a game who have its key. */
  needsKey: boolean;
  /** The server's version, once it has said so. */
  version: string;
  /** Something was asked for and has not been answered. */
  asking: boolean;
  room: Room | null;
  /** The last thing said in this room. */
  said: Said | null;
  /** This player does not want to see what the other one says. */
  muted: boolean;
  /** `id` changes with every new game. */
  battle: { id: number; battle: OnlineBattle } | null;
  /** When time runs out for whoever is to move, on this device's own clock. */
  deadline: number | null;
  warned: boolean;
  /** The last thing the server refused, or why the game is gone. */
  notice: string;
}

export interface Session {
  subscribe(listener: () => void): () => void;
  getSnapshot(): OnlineSnapshot;
  /** Connects, and stays connected until `close`. Can be opened again after that. */
  open(): void;
  close(): void;
  create(name: string, deck: PlayerSetup, createKey: string): void;
  join(code: string, name: string, deck: PlayerSetup): void;
  quickMatch(deck: PlayerSetup, createKey: string): void;
  rematch(): void;
  say(phrase: Phrase): void;
  mute(muted: boolean): void;
  /** Gives up the seat. */
  leave(): void;
}

/** The part of a WebSocket the session uses. */
export type Socket = Pick<WebSocket, 'send' | 'close' | 'onopen' | 'onmessage' | 'onclose'>;

export interface SessionOptions {
  server: string;
  build: string;
  content: Content;
  storage: Storage | null;
  pace?: BattleOptions['pace'];
  timing?: BattleOptions['timing'];
  connect?: (address: string) => Socket;
}

/** How long to wait before each new try. After the last it goes on at that pace. */
const TRIES = [300, 1000, 2000, 4000, 8000];
/** With no answer for this long, the connection counts as lost, whatever the browser believes. */
const PATIENCE = 6000;

export function openSession({ server, build, content, storage, pace = 'normal', timing, connect = (address) => new WebSocket(address) }: SessionOptions): Session {
  const listeners = new Set<() => void>();
  const storedKey = () => {
    const seat = loadSeat(storage);
    return seat?.server === server ? seat.key : undefined;
  };
  // Also kept here, for browsers that store nothing.
  let key = storedKey();
  let state: OnlineSnapshot = { link: 'connecting', seated: key !== undefined, needsKey: false, version: '', asking: false, room: null, said: null, muted: false, battle: null, deadline: null, warned: false, notice: '' };
  let socket: Socket | null = null;
  let tries = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let doubt: ReturnType<typeof setTimeout> | undefined;
  let battles = 0;
  let sayings = 0;
  let game = 0;

  function change(part: Partial<OnlineSnapshot>): void {
    state = { ...state, ...part };
    listeners.forEach((listener) => listener());
  }

  function send(message: ClientMessage): void {
    if (!socket || (state.link !== 'on' && message.type !== 'hello')) return;
    socket.send(JSON.stringify(message));
    // Anything sent gets an answer. Without one the connection is dead, though the browser may not know it for minutes.
    doubt ??= setTimeout(lose, PATIENCE);
  }

  function drop(): void {
    clearTimeout(doubt);
    clearTimeout(retry);
    doubt = retry = undefined;
    if (!socket) return;
    const old = socket;
    socket = old.onopen = old.onmessage = old.onclose = null;
    old.close();
  }

  function lose(): void {
    drop();
    change({ link: 'lost', ...(state.asking ? { asking: false, notice: 'The connection was lost before the server could answer. Try again.' } : {}) });
    retry = setTimeout(dial, TRIES[Math.min(tries++, TRIES.length - 1)]);
  }

  function dial(): void {
    drop();
    let made: Socket;
    try {
      made = connect(socketAddress(server));
    } catch {
      return lose();
    }
    socket = made;
    doubt = setTimeout(lose, PATIENCE);
    made.onopen = () => send({ type: 'hello', build, ...(key ? { key } : {}) });
    made.onmessage = ({ data }) => {
      clearTimeout(doubt);
      doubt = undefined;
      hear(JSON.parse(String(data)) as ServerMessage);
    };
    made.onclose = lose;
  }

  const now = ({ left, warned }: GameNow) => ({ deadline: left === null ? null : Date.now() + left, warned });

  function forget(notice: string): void {
    const held = key;
    key = undefined;
    // Another window may have taken a new seat since.
    if (loadSeat(storage)?.key === held) saveSeat(null, storage);
    state.battle?.battle.leave();
    change({ seated: false, asking: false, room: null, said: null, muted: false, battle: null, deadline: null, warned: false, notice });
  }

  function hear(message: ServerMessage): void {
    switch (message.type) {
      case 'hello':
        tries = 0;
        return change({ link: 'on', needsKey: message.needsKey, version: message.version });
      case 'reload':
        drop();
        return change({ link: 'outdated', version: message.version });
      case 'replaced':
        drop();
        return change({ link: 'replaced' });
      case 'seat':
        ({ key } = message);
        saveSeat({ server, key }, storage);
        return change({ seated: true, asking: false, notice: '' });
      case 'room':
        return change({ room: message.room });
      case 'said':
        if (message.mine || !state.muted) change({ said: { id: ++sayings, mine: message.mine, phrase: message.phrase } });
        return;
      case 'welcome':
        if (state.battle && message.game === game) {
          change({ ...now(message), notice: '' });
          return state.battle.battle.catchUp(message);
        }
        state.battle?.battle.leave();
        ({ game } = message);
        return change({
          ...now(message),
          notice: '',
          battle: { id: ++battles, battle: onlineBattle(message, { content, pace, timing, send: (command, number) => send({ type: 'command', game: message.game, number, command }) }) },
        });
      case 'update':
        change(now(message));
        return state.battle?.battle.update(message);
      case 'rejected':
        state.battle?.battle.refused();
        return change({ asking: false, notice: message.message });
      case 'gone':
        return forget(message.message);
      case 'pong':
        return;
    }
  }

  /** Back from a locked screen or a tunnel: find out at once whether the connection still works. */
  function wake(): void {
    if (document.visibilityState === 'hidden') return;
    if (state.link === 'on') send({ type: 'ping' });
    else if (retry !== undefined) dial();
  }

  function ask(message: ClientMessage): void {
    change({ asking: true, notice: '' });
    send(message);
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => state,
    open() {
      window.addEventListener('online', wake);
      document.addEventListener('visibilitychange', wake);
      tries = 0;
      key = storedKey() ?? key;
      change({ link: 'connecting', seated: key !== undefined });
      dial();
    },
    close() {
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', wake);
      drop();
      state.battle?.battle.leave();
      game = 0;
      change({ link: 'connecting', asking: false, room: null, said: null, battle: null, deadline: null });
    },
    create: (name, deck, createKey) => ask({ type: 'create', name, deck, ...(createKey ? { createKey } : {}) }),
    join: (code, name, deck) => ask({ type: 'join', code, name, deck }),
    quickMatch: (deck, createKey) => ask({ type: 'quickMatch', deck, ...(createKey ? { createKey } : {}) }),
    rematch: () => send({ type: 'rematch' }),
    say: (phrase) => send({ type: 'say', phrase }),
    mute: (muted) => change({ muted, ...(muted && !state.said?.mine ? { said: null } : {}) }),
    leave() {
      send({ type: 'leave' });
      forget('');
    },
  };
}
