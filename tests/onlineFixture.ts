/** A server and connections to it without a network. Messages take a moment each way, on the test's own clock. */
import { content, starterDecks } from '../src/content';
import type { Content, PlayerSetup } from '../src/engine';
import type { ClientMessage, ServerMessage } from '../src/game/online/protocol';
import type { Socket } from '../src/game/online/session';
import { Lobby, type LobbyOptions } from '../src/server/lobby';
import type { Match } from '../src/server/match';
import type { Store } from '../src/server/store';

export const LATENCY = 20;
export const setupFor = (leader: string): PlayerSetup => ({ leader, deck: starterDecks[leader].cards });

/** Keeps matches as text, as a disk does, so nothing is shared by accident. */
export function memoryStore(files = new Map<string, string>()): Store & { files: Map<string, string>; match(code?: string): Match } {
  return {
    files,
    load: () => [...files.values()].map((text) => JSON.parse(text) as Match),
    save: (match) => void files.set(match.code, JSON.stringify(match)),
    remove: (code) => void files.delete(code),
    match: (code = [...files.keys()][0]) => JSON.parse(files.get(code)!) as Match,
  };
}

export const newLobby = (store: Store, options: Partial<LobbyOptions> = {}): Lobby => new Lobby({ content: content as Content, store, build: 'dev', version: '0.0.1', maxRooms: 50, turnSeconds: 90, ...options });

/** A WebSocket as far as the session can tell, joined to a lobby. */
export class FakeSocket implements Socket {
  onopen: Socket['onopen'] = null;
  onmessage: Socket['onmessage'] = null;
  onclose: Socket['onclose'] = null;
  /** Everything that reached the browser. */
  readonly heard: ServerMessage[] = [];
  private line: ReturnType<Lobby['connect']> | null = null;
  /** The browser hears nothing more. */
  private dead = false;
  /** What the browser sent and has not arrived yet never will. */
  private cut = false;

  constructor(lobby: Lobby | null, address = 'home') {
    setTimeout(() => {
      if (this.dead) return;
      if (!lobby) return this.end();
      this.line = lobby.connect({ address, send: (message) => this.arrive(JSON.stringify(message)), close: () => setTimeout(() => this.end(), LATENCY) });
      (this.onopen as (() => void) | null)?.();
    }, LATENCY);
  }
  private arrive(text: string): void {
    setTimeout(() => {
      if (this.dead) return;
      this.heard.push(JSON.parse(text) as ServerMessage);
      (this.onmessage as ((event: { data: string }) => void) | null)?.({ data: text });
    }, LATENCY);
  }
  send(text: string): void {
    setTimeout(() => !this.cut && this.line?.receive(text), LATENCY);
  }
  /** As in a real one, what was sent before still arrives. */
  close(): void {
    this.dead = true;
    setTimeout(() => this.line?.closed(), LATENCY);
  }
  /** The connection breaks and both ends notice. */
  private end(): void {
    if (this.dead) return;
    this.cut = true;
    this.close();
    (this.onclose as (() => void) | null)?.();
  }
  drop = (): void => this.end();
  /** Nothing gets through any more, but neither end has noticed. */
  freeze(): void {
    this.dead = this.cut = true;
  }
}

/** A player who says exactly what the test wants, heard without delay. */
export function player(lobby: Lobby, address = 'home') {
  const heard: ServerMessage[] = [];
  let open = true;
  const line = lobby.connect({ address, send: (message) => heard.push(JSON.parse(JSON.stringify(message)) as ServerMessage), close: () => void (open = false) });
  const say = (message: ClientMessage | Record<string, unknown>) => line.receive(JSON.stringify(message));
  const last = <T extends ServerMessage['type']>(type: T) => heard.filter((m) => m.type === type).at(-1) as Extract<ServerMessage, { type: T }> | undefined;
  return {
    heard,
    say,
    last,
    raw: line.receive,
    hangUp: line.closed,
    isOpen: () => open,
    /** The game as this player last heard it. */
    now: () => heard.filter((m) => m.type === 'welcome' || m.type === 'update').at(-1) as Extract<ServerMessage, { type: 'welcome' | 'update' }>,
    key: () => last('seat')!.key,
    hello(key?: string) {
      say({ type: 'hello', build: 'dev', ...(key ? { key } : {}) });
      return this;
    },
    act(command: unknown) {
      const { game, number } = this.now();
      say({ type: 'command', game, number: number + 1, command });
    },
  };
}
export type Player = ReturnType<typeof player>;

/** Two players in a game that has just begun: `one` made the room. */
export function pair(lobby: Lobby, leaders: [string, string] = ['churchill', 'rommel']): [Player, Player] {
  const [one, two] = [player(lobby, 'one').hello(), player(lobby, 'two').hello()];
  one.say({ type: 'create', name: 'Ada', deck: setupFor(leaders[0]) });
  two.say({ type: 'join', code: one.last('room')!.room.code, name: 'Ben', deck: setupFor(leaders[1]) });
  return [one, two];
}
