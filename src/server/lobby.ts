/**
 * Every room on the server, who is connected to it, and the clock. It knows nothing about sockets: a connection is
 * something to send messages to, so tests can play whole evenings without a network.
 */
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { deckProblems, type Content, type PlayerSetup, type RngState, type Seat } from '../engine';
import { CODE_LENGTH, CODE_LETTERS, PHRASE_GAP, readClientMessage, type ClientMessage, type GameNow, type Room, type ServerMessage } from '../game/online/protocol';
import { begin, gameFor, isPlaying, newPlace, play, timeUp, type Match, type News } from './match';
import type { Store } from './store';

export interface LobbyOptions {
  content: Content;
  store: Store;
  /** Which rules this server has. A browser with others is told to reload. */
  build: string;
  version: string;
  /** If set, making a room takes this key, so strangers cannot. */
  createKey?: string;
  maxRooms: number;
  turnSeconds: number;
  log?: (message: string) => void;
}

/** One browser, as far as the lobby can tell. */
export interface Link {
  /** Where it comes from, to limit how fast one address can guess. */
  address: string;
  send(message: ServerMessage): void;
  close(): void;
}

/** What the lobby wants to hear about a connection. */
export interface Line {
  receive(text: string): void;
  closed(): void;
}

interface OpenRoom {
  match: Match;
  links: (Link | null)[];
  timer?: ReturnType<typeof setTimeout>;
  /** The game and turn the clock is running for, or null when it is not. */
  turn: string | null;
  /** When time runs out for whoever is to move. */
  deadline: number | null;
  /** When something last happened that shows the room is still wanted. */
  touched: number;
}

const MINUTE = 60_000;
/** A move sent just before time ran out may take a moment to arrive, so the clock on the server runs a little longer. */
const GRACE = 1000;
/** A room in which nothing is being played goes after this long, or sooner with nobody in it. */
const UNUSED = 60 * MINUTE;
const DESERTED = 10 * MINUTE;
/** Wrong codes and keys one address may try in a minute. */
const GUESSES = 30;
/** Messages one connection may send in ten seconds. Nobody plays that fast. */
const MESSAGES = 60;

const hash = (key: string): string => createHash('sha256').update(key).digest('hex');
const same = (a: string, b: string): boolean => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const randomSeed = (): RngState => [0, 1, 2, 3].map(() => randomBytes(4).readInt32LE()) as RngState;

/** Something the player asked for that cannot be done, in words for them. */
class Refusal extends Error {}

export class Lobby {
  private readonly rooms = new Map<string, OpenRoom>();
  /** Which seat a key opens, by the key's fingerprint. */
  private readonly seats = new Map<string, { room: OpenRoom; seat: Seat }>();
  private guesses = new Map<string, number>();
  private readonly sweeper: ReturnType<typeof setInterval>;
  private readonly note: (message: string) => void;

  constructor(private readonly options: LobbyOptions) {
    this.note = options.log ?? (() => {});
    for (const match of options.store.load()) {
      const room = this.keep(match);
      // Whoever was to move gets their whole time again, since it was the server that went away.
      if (isPlaying(match)) this.wind(room);
    }
    this.sweeper = setInterval(() => this.sweep(), MINUTE);
  }

  /** How busy the server is. */
  count(): { rooms: number; playing: number } {
    return { rooms: this.rooms.size, playing: [...this.rooms.values()].filter((room) => isPlaying(room.match)).length };
  }

  /** Stops every timer. The matches stay on disk for the next start. */
  close(): void {
    clearInterval(this.sweeper);
    for (const room of this.rooms.values()) clearTimeout(room.timer);
  }

  connect(link: Link): Line {
    let greeted = false;
    let at: { room: OpenRoom; seat: Seat } | null = null;
    let messages = 0;
    let since = Date.now();
    let lastSaid = 0;

    /** The seat this connection holds, unless the room has gone or the seat was opened somewhere else. */
    const held = () => (at && this.rooms.get(at.room.match.code) === at.room && at.room.links[at.seat] === link ? at : null);

    const handle = (message: ClientMessage): void => {
      if (message.type === 'ping') return link.send({ type: 'pong' });
      if (message.type === 'hello') {
        const { version, createKey, build } = this.options;
        if (message.build !== build) return link.send({ type: 'reload', version });
        // Turned away without a word, a browser waits longer before each new try.
        if (message.key && this.triedTooMuch(link)) return link.close();
        greeted = true;
        link.send({ type: 'hello', version, needsKey: createKey !== undefined });
        if (message.key && !held()) at = this.comeBack(link, message.key);
        return;
      }
      if (!greeted) return;
      const mine = held();
      if (!mine) {
        if (message.type === 'create' || message.type === 'join' || message.type === 'quickMatch') at = this.enter(link, message);
        // Anything else is about a seat that is gone, and its owner has been told.
        return;
      }
      const { room, seat } = mine;
      switch (message.type) {
        case 'command':
          return this.command(room, seat, message);
        case 'rematch':
          return this.rematch(room, seat);
        case 'say':
          // Sooner than any page allows, so it is not passed on. The page still has to hear that the connection works.
          if (Date.now() - lastSaid < PHRASE_GAP - GRACE) return link.send({ type: 'pong' });
          lastSaid = Date.now();
          return room.links.forEach((to, n) => to?.send({ type: 'said', mine: n === seat, phrase: message.phrase }));
        case 'leave':
          at = null;
          return this.leave(room, seat);
        default:
          throw new Refusal('You already have a game.');
      }
    };

    return {
      receive: (text) => {
        const now = Date.now();
        if (now - since > 10_000) [messages, since] = [0, now];
        if (++messages > MESSAGES) return link.close();
        const message = readClientMessage(text);
        if (!message) return;
        try {
          handle(message);
        } catch (e) {
          if (!(e instanceof Refusal)) this.note(`Something went wrong: ${(e as Error).stack}`);
          link.send({ type: 'rejected', message: e instanceof Refusal ? e.message : 'Something went wrong on the server.' });
        }
      },
      closed: () => {
        const mine = held();
        if (!mine) return;
        mine.room.links[mine.seat] = null;
        this.tell(mine.room);
      },
    };
  }

  /* ---------- Taking and leaving a seat ---------- */

  private enter(link: Link, message: Extract<ClientMessage, { type: 'create' | 'join' | 'quickMatch' }>): { room: OpenRoom; seat: Seat } {
    const { content, createKey } = this.options;
    if (deckProblems(message.deck.deck, message.deck.leader, content).length > 0) throw new Refusal('That deck is not legal, so you cannot play with it.');
    if (message.type !== 'join' && createKey !== undefined) {
      this.mayGuess(link);
      if (!same(hash(message.createKey ?? ''), hash(createKey))) {
        this.wrong(link);
        throw new Refusal('This server only makes games for people who have its key. Check the key.');
      }
    }
    if (message.type === 'join') {
      this.mayGuess(link);
      const room = this.rooms.get(message.code);
      if (!room || room.match.kind !== 'friend' || room.match.seats[0].left) {
        this.wrong(link);
        throw new Refusal('There is no game with that code. Check it with the person who sent it.');
      }
      if (room.match.seats.length > 1) throw new Refusal('That game already has two players.');
      return this.sit(link, room, message.deck, message.name);
    }
    if (message.type === 'quickMatch') {
      // Someone whose phone is asleep would only keep the other waiting.
      const waiting = [...this.rooms.values()].find(({ match, links }) => match.kind === 'quick' && match.seats.length === 1 && links[0]);
      if (waiting) return this.sit(link, waiting, message.deck, '');
    }
    this.makeRoom();
    const room = this.keep({ format: 1, code: this.newCode(), kind: message.type === 'create' ? 'friend' : 'quick', game: 0, seats: [], state: null });
    return this.sit(link, room, message.deck, message.type === 'create' ? message.name : '');
  }

  private sit(link: Link, room: OpenRoom, deck: PlayerSetup, name: string): { room: OpenRoom; seat: Seat } {
    const key = randomBytes(24).toString('base64url');
    const seat = room.match.seats.length as Seat;
    room.match.seats.push(newPlace(deck, name, hash(key)));
    room.links[seat] = link;
    this.seats.set(hash(key), { room, seat });
    this.save(room);
    link.send({ type: 'seat', key });
    this.tell(room);
    this.beginIfReady(room);
    return { room, seat };
  }

  private comeBack(link: Link, key: string): { room: OpenRoom; seat: Seat } | null {
    const found = this.seats.get(hash(key));
    if (!found) {
      this.wrong(link);
      link.send({ type: 'gone', message: 'That game is over.' });
      return null;
    }
    const { room, seat } = found;
    if (room.match.game > 0 && !room.match.state) {
      link.send({ type: 'gone', message: 'The game was updated and this battle could not go on. It counts as a draw.' });
      this.leave(room, seat);
      return null;
    }
    const before = room.links[seat];
    room.links[seat] = link;
    // Only the newest connection counts, so nothing that is still on its way over the old one can do anything.
    before?.send({ type: 'replaced' });
    before?.close();
    if (room.match.state) this.welcome(room, seat);
    this.tell(room);
    this.beginIfReady(room);
    return found;
  }

  private leave(room: OpenRoom, seat: Seat): void {
    const { match, links } = room;
    if (isPlaying(match)) this.carryOut(room, [this.must(play(match, seat, { type: 'concede' }, this.options.content))]);
    links[seat]?.send({ type: 'gone', message: '' });
    links[seat] = null;
    match.seats[seat].left = true;
    this.seats.delete(match.seats[seat].keyHash);
    if (match.seats.every((place) => place.left)) return this.remove(room, '');
    // Before the first game there is nothing to stay for.
    if (match.game === 0) return this.remove(room, 'The other player has left.');
    this.save(room);
    this.tell(room);
  }

  /* ---------- Playing ---------- */

  /** The game begins when both are here, so that nobody loses time before they know it has started. */
  private beginIfReady(room: OpenRoom): void {
    if (room.match.game > 0 || room.match.seats.length < 2 || !room.links.every(Boolean)) return;
    this.begin(room);
  }

  private begin(room: OpenRoom): void {
    begin(room.match, randomSeed(), this.options.content);
    this.wind(room);
    this.save(room);
    for (const seat of [0, 1] as const) this.welcome(room, seat);
    this.tell(room);
    this.note(`${room.match.code}: game ${room.match.game} begins, ${this.count().playing} being played`);
  }

  private command(room: OpenRoom, seat: Seat, { game, number, command }: Extract<ClientMessage, { type: 'command' }>): void {
    const { match } = room;
    if (!match.state || game !== match.game) return;
    const expected = match.seats[seat].number + 1;
    // Already carried out: it was sent again because the answer got lost.
    if (number < expected) return;
    if (number > expected) return this.welcome(room, seat);
    this.carryOut(room, [this.must(play(match, seat, command, this.options.content))]);
  }

  private must(news: ReturnType<typeof play>): [News, News] {
    if ('code' in news) throw new Refusal(news.message);
    return news;
  }

  /** Saves what has happened, sets the clock, and tells both players. */
  private carryOut(room: OpenRoom, steps: [News, News][]): void {
    this.wind(room);
    this.save(room);
    for (const news of steps) room.links.forEach((link, seat) => link?.send({ type: 'update', ...this.now(room, seat as Seat), ...news[seat] }));
  }

  private rematch(room: OpenRoom, seat: Seat): void {
    const { match } = room;
    if (match.state?.phase !== 'over') return;
    if (match.seats.some((place) => place.left)) throw new Refusal('The other player has left.');
    match.seats[seat].rematch = true;
    if (match.seats.every((place) => place.rematch)) return this.begin(room);
    this.save(room);
    this.tell(room);
  }

  private now(room: OpenRoom, seat: Seat): GameNow {
    return { ...gameFor(room.match, seat), left: room.deadline === null ? null : Math.max(0, room.deadline - Date.now()) };
  }

  /** Starts the clock again when a new turn has begun, and stops it when the game is over. */
  private wind(room: OpenRoom): void {
    const { match } = room;
    const turn = isPlaying(match) ? `${match.game}:${match.state!.turn}` : null;
    if (turn !== null && turn === room.turn) return;
    clearTimeout(room.timer);
    room.turn = turn;
    room.deadline = null;
    if (turn === null) return;
    const ms = this.options.turnSeconds * 1000;
    room.deadline = Date.now() + ms;
    room.timer = setTimeout(() => this.timeUp(room), ms + GRACE);
  }

  private timeUp(room: OpenRoom): void {
    try {
      this.carryOut(room, timeUp(room.match, this.options.content));
    } catch (e) {
      this.note(`Something went wrong when time ran out: ${(e as Error).stack}`);
    }
  }

  private welcome(room: OpenRoom, seat: Seat): void {
    room.links[seat]?.send({ type: 'welcome', ...this.now(room, seat), log: room.match.seats[seat].log });
  }

  private tell(room: OpenRoom): void {
    const { match, links } = room;
    links.forEach((link, seat) => {
      const them = match.seats[seat === 0 ? 1 : 0];
      const opponent: Room['opponent'] = them ? { name: them.name, leader: them.leader, here: !!links[seat === 0 ? 1 : 0], left: them.left, rematch: them.rematch } : null;
      link?.send({ type: 'room', room: { code: match.code, kind: match.kind, rematch: match.seats[seat].rematch, opponent } });
    });
  }

  /* ---------- Keeping rooms ---------- */

  private keep(match: Match): OpenRoom {
    const room: OpenRoom = { match, links: [null, null], turn: null, deadline: null, touched: Date.now() };
    this.rooms.set(match.code, room);
    match.seats.forEach((place, seat) => !place.left && this.seats.set(place.keyHash, { room, seat: seat as Seat }));
    return room;
  }

  private save(room: OpenRoom): void {
    room.touched = Date.now();
    try {
      this.options.store.save(room.match);
    } catch (e) {
      // A full disk should not stop a game that people are playing.
      this.note(`Could not save ${room.match.code}: ${(e as Error).message}`);
    }
  }

  private remove(room: OpenRoom, why: string): void {
    clearTimeout(room.timer);
    this.rooms.delete(room.match.code);
    for (const place of room.match.seats) this.seats.delete(place.keyHash);
    for (const link of room.links) link?.send({ type: 'gone', message: why });
    try {
      this.options.store.remove(room.match.code);
    } catch (e) {
      this.note(`Could not remove ${room.match.code}: ${(e as Error).message}`);
    }
  }

  /** Clears away rooms nobody uses. A game being played always ends by itself, by its clock. */
  private sweep(): void {
    this.guesses = new Map();
    const now = Date.now();
    for (const room of [...this.rooms.values()]) {
      if (isPlaying(room.match)) continue;
      const quiet = now - room.touched;
      if (quiet > UNUSED || (quiet > DESERTED && !room.links.some(Boolean))) this.remove(room, 'Nothing happened in this game for a long time, so it was closed.');
    }
  }

  /** Finds place for one more room, if need be by closing the one that was left alone the longest. */
  private makeRoom(): void {
    if (this.rooms.size < this.options.maxRooms) return;
    const [spare] = [...this.rooms.values()].filter((room) => !isPlaying(room.match) && !room.links.some(Boolean)).sort((a, b) => a.touched - b.touched);
    if (!spare) throw new Refusal('The server is full right now. Try again later.');
    this.remove(spare, '');
  }

  private newCode(): string {
    for (;;) {
      const code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
      if (!this.rooms.has(code)) return code;
    }
  }

  /** Asked before a code or key is looked at. An address that got too many wrong is not told about any more of them. */
  private readonly triedTooMuch = ({ address }: Link): boolean => (this.guesses.get(address) ?? 0) >= GUESSES;
  private mayGuess(link: Link): void {
    if (this.triedTooMuch(link)) throw new Refusal('Too many tries. Wait a minute.');
  }
  private wrong({ address }: Link): void {
    this.guesses.set(address, (this.guesses.get(address) ?? 0) + 1);
  }
}
