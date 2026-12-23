// @vitest-environment jsdom
/** The browser's side of online play, with connections that break at the worst moments. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomCommand } from '../src/ai/randomPlayer';
import { content } from '../src/content';
import { legalCommands, seedRng, viewFor, type Seat } from '../src/engine';
import type { Battle } from '../src/game/battle';
import { loadSeat, saveSeat } from '../src/game/online/seat';
import { inviteLink, readServer, socketAddress } from '../src/game/online/server';
import { openSession, type Session } from '../src/game/online/session';
import type { Lobby } from '../src/server/lobby';
import { onlineBattle } from '../src/game/online/onlineBattle';
import { FakeSocket, LATENCY, memoryStore, newLobby, setupFor } from './onlineFixture';

const SERVER = 'https://warstory.example.com/';
let store: ReturnType<typeof memoryStore>;
let lobby: Lobby | null;
let open: Browser[];

/** One browser, with its own storage. */
class Browser {
  sockets: FakeSocket[] = [];
  readonly storage: Storage | null;
  readonly session: Session;
  constructor(pace: 'normal' | 'instant' = 'instant', storage: Storage | null = freshStorage(), build = 'dev') {
    this.storage = storage;
    this.session = openSession({
      server: SERVER,
      build,
      content,
      storage,
      pace,
      connect: (address) => {
        expect(address).toBe('wss://warstory.example.com/ws');
        this.sockets.push(new FakeSocket(lobby, `browser${open.length}`));
        return this.sockets.at(-1)!;
      },
    });
    open.push(this);
    this.session.open();
    wait(100);
  }
  get now() {
    return this.session.getSnapshot();
  }
  get battle(): Battle {
    return this.now.battle!.battle;
  }
  get view() {
    return this.battle.getSnapshot().view;
  }
  get line() {
    return this.sockets.at(-1)!;
  }
}

function freshStorage(): Storage {
  const map = new Map<string, string>();
  return { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => void map.set(key, value), removeItem: (key: string) => void map.delete(key) } as unknown as Storage;
}
const wait = (ms: number) => vi.advanceTimersByTime(ms);

function pair(pace?: 'normal' | 'instant'): [Browser, Browser] {
  const [one, two] = [new Browser(pace), new Browser(pace)];
  one.session.create('Ada', setupFor('churchill'), '');
  wait(100);
  two.session.join(one.now.room!.code, 'Ben', setupFor('rommel'));
  wait(100);
  return [one, two];
}
/** Both keep their cards; the one who is to move comes first. */
function started(pace?: 'normal' | 'instant'): [Browser, Browser] {
  const [one, two] = pair(pace);
  for (const b of [one, two]) b.battle.dispatch({ type: 'swap', cards: [] });
  wait(3000);
  return one.view.active === one.view.seat ? [one, two] : [two, one];
}
const truth = (b: Browser) => viewFor(store.match().state!, b.view.seat as Seat);

beforeEach(() => {
  vi.useFakeTimers();
  store = memoryStore();
  lobby = newLobby(store);
  open = [];
});
afterEach(() => {
  open.forEach((b) => b.session.close());
  lobby?.close();
  vi.useRealTimers();
});

describe('playing online', () => {
  it('goes from an invitation to the end of a game', () => {
    const [one, two] = pair();
    expect(one.now).toMatchObject({ link: 'on', seated: true, asking: false, room: { opponent: { name: 'Ben', leader: 'rommel', here: true } } });
    const dice = seedRng(5);
    for (let i = 0; i < 600 && one.view.phase !== 'over'; i++) {
      const mover = [one, two].find((b) => b.battle.getSnapshot().ready)!;
      expect(mover.battle.dispatch(randomCommand(mover.view, content, dice))).toBeNull();
      wait(300);
      for (const b of [one, two]) expect(b.view).toEqual(truth(b));
    }
    expect(one.view.result).not.toBeNull();
    expect(one.now.deadline).toBeNull();
    expect(one.battle.getSnapshot().log.length).toBeGreaterThan(20);
    one.session.rematch();
    wait(100);
    const before = one.now.battle!.id;
    two.session.rematch();
    wait(100);
    expect(one.now.battle!.id).not.toBe(before);
    expect(one.view.phase).toBe('swap');
    two.session.leave();
    wait(100);
    expect(two.now).toMatchObject({ seated: false, room: null, battle: null, notice: '' });
    expect(loadSeat(two.storage)).toBeNull();
    expect(one.view.result).toMatchObject({ reason: 'concede' });
  });

  it('knows what is not allowed without asking the server', () => {
    const [mover, other] = started();
    expect(other.battle.dispatch({ type: 'endTurn' })!.code).toBe('notYourTurn');
    expect(mover.battle.dispatch({ type: 'attack', unit: 'u9', target: 'leader0' })!.code).toBe('noSuchUnit');
    expect(mover.line.heard.some((m) => m.type === 'rejected')).toBe(false);
  });

  it('carries out taps made faster than the server answers, in order', () => {
    let [mover, other] = started();
    const play = () => legalCommands(mover.view, content).find((c) => c.type === 'play');
    while (!play()) {
      mover.battle.dispatch({ type: 'endTurn' });
      wait(200);
      [mover, other] = [other, mover];
    }
    const { number } = store.match().seats[mover.view.seat];
    mover.battle.dispatch(play()!);
    expect(mover.battle.dispatch({ type: 'endTurn' })).toBeNull();
    mover.battle.dispatch({ type: 'endTurn' });
    expect(mover.battle.getSnapshot().ready).toBe(false);
    wait(500);
    expect(other.view.active).toBe(other.view.seat);
    expect(store.match().seats[mover.view.seat].number, 'the card and one end of the turn').toBe(number + 2);
    expect(mover.line.heard.some((m) => m.type === 'rejected')).toBe(false);
  });

  it('shows the opponent’s turn in full, even to an impatient player', () => {
    const [mover, other] = started('normal');
    mover.battle.dispatch({ type: 'endTurn' });
    wait(3000);
    // Three turns on there is Supply to play something with.
    for (const b of [other, mover, other, mover]) (b.battle.dispatch({ type: 'endTurn' }), wait(3000));
    const play = legalCommands(other.view, content).find((c) => c.type === 'play')!;
    const cards: string[] = [];
    mover.battle.subscribe(() => mover.battle.getSnapshot().events.forEach((e) => e.type === 'cardPlayed' && cards.push(e.card)));
    other.battle.dispatch(play);
    wait(50);
    other.battle.dispatch({ type: 'endTurn' });
    for (let i = 0; i < 20; i++) (wait(20), mover.battle.hurry());
    expect(cards).toHaveLength(1);
    expect(mover.battle.getSnapshot().ready).toBe(false);
    wait(5000);
    expect(mover.battle.getSnapshot().ready).toBe(true);
    expect(mover.view).toEqual(truth(mover));
  });
});

it('a battle knows its own answer from news of the other player', () => {
  const [one] = pair();
  const welcome = one.line.heard.find((m) => m.type === 'welcome')!;
  const sent: number[] = [];
  const battle = onlineBattle(welcome, { content, pace: 'instant', send: (_, number) => sent.push(number) });
  battle.dispatch({ type: 'swap', cards: [] });
  // The other player's opening cards, which were on their way when this player tapped.
  battle.update({ ...welcome, type: 'update', events: [], log: [] });
  battle.dispatch({ type: 'swap', cards: [] });
  expect(sent, 'nothing goes out while the first is unanswered').toEqual([1]);
  expect(battle.getSnapshot().ready).toBe(false);
});

describe('when the connection breaks', () => {
  it('comes back by itself with everything that was missed', () => {
    const [mover, other] = started();
    other.line.drop();
    expect(other.now.link).toBe('lost');
    wait(100);
    expect(mover.now.room!.opponent!.here).toBe(false);
    mover.battle.dispatch({ type: 'endTurn' });
    wait(1000);
    expect(other.now.link).toBe('on');
    expect(other.view).toEqual(truth(other));
    expect(other.battle.getSnapshot().ready).toBe(true);
    expect(other.battle.getSnapshot().log).toEqual(store.match().seats[other.view.seat].log);
    expect(other.sockets).toHaveLength(2);
  });

  it.each([
    ['before the command arrives', 0],
    ['before the answer arrives', LATENCY + 1],
  ])('%s, the command counts once or not at all, and the game goes on', (_, after) => {
    const [mover, other] = started();
    mover.battle.dispatch({ type: 'endTurn' });
    wait(after);
    mover.line.drop();
    wait(1000);
    expect(mover.view).toEqual(truth(mover));
    if (mover.view.active === mover.view.seat) mover.battle.dispatch({ type: 'endTurn' });
    wait(100);
    expect(store.match().state!.turn).toBe(2);
    other.battle.dispatch({ type: 'endTurn' });
    wait(100);
    expect(mover.battle.getSnapshot().ready).toBe(true);
  });

  it('notices a dead connection that the browser still believes in', () => {
    const [mover] = started();
    mover.line.freeze();
    mover.battle.dispatch({ type: 'endTurn' });
    wait(5000);
    expect(mover.now.link).toBe('on');
    wait(2000);
    expect(mover.sockets).toHaveLength(2);
    expect(mover.view).toEqual(truth(mover));
  });

  it('checks at once when the phone is unlocked', () => {
    const [mover] = started();
    mover.line.freeze();
    wait(30_000);
    expect(mover.sockets).toHaveLength(1);
    document.dispatchEvent(new Event('visibilitychange'));
    wait(6500);
    expect(mover.sockets).toHaveLength(2);
    expect(mover.now.link).toBe('on');
  });

  it('keeps trying while the server is away, and carries on after a restart', () => {
    const [mover, other] = started();
    lobby!.close();
    lobby = null;
    open.forEach((b) => b.line.drop());
    wait(60_000);
    expect(mover.now.link).toBe('lost');
    expect(mover.sockets.length, 'more and more slowly').toBeLessThan(14);
    lobby = newLobby(store);
    wait(9000);
    expect([mover.now.link, other.now.link]).toEqual(['on', 'on']);
    mover.battle.dispatch({ type: 'endTurn' });
    wait(100);
    expect(other.battle.getSnapshot().ready).toBe(true);
  });

  it('says so when a request got lost', () => {
    const one = new Browser();
    one.session.create('Ada', setupFor('churchill'), '');
    one.line.drop();
    expect(one.now).toMatchObject({ asking: false, seated: false, notice: expect.stringMatching(/^The connection was lost/) });
    wait(1000);
    expect(one.now.link).toBe('on');
  });

  it('gets its seat back in a browser that stores nothing', () => {
    const one = new Browser('instant', null);
    one.session.create('Ada', setupFor('churchill'), '');
    wait(100);
    const { code } = one.now.room!;
    one.line.drop();
    wait(1000);
    expect(one.now.room!.code).toBe(code);
    one.session.close();
    one.session.open();
    wait(100);
    expect(one.now.room!.code).toBe(code);
  });
});

describe('the seat', () => {
  it('lets a page that was closed carry on, and moves to the newest window', () => {
    const [mover] = started();
    const { view } = mover;
    mover.session.close();
    wait(100);
    const again = new Browser('instant', mover.storage);
    expect(again.view).toEqual(view);
    const third = new Browser('instant', mover.storage);
    expect(again.now.link).toBe('replaced');
    wait(60_000);
    expect(again.sockets, 'the two do not fight over it').toHaveLength(1);
    expect(third.now.link).toBe('on');
    again.session.open();
    wait(100);
    expect(again.now.link).toBe('on');
    expect(third.now.link).toBe('replaced');
  });

  it('stays with the server it is on', () => {
    const storage = freshStorage();
    saveSeat({ server: 'https://other.example.com/', key: 'secret' }, storage);
    const one = new Browser('instant', storage);
    expect(one.now.seated).toBe(false);
    expect(one.now.notice).toBe('');
    expect(loadSeat(storage)!.key).toBe('secret');
  });

  it('of a newer window is not lost when an older one leaves', () => {
    const [mover] = started();
    saveSeat({ server: SERVER, key: 'newer' }, mover.storage);
    mover.session.leave();
    expect(loadSeat(mover.storage)!.key).toBe('newer');
  });

  it('is forgotten when the game is gone', () => {
    const [mover] = started();
    mover.session.close();
    lobby!.close();
    lobby = newLobby(memoryStore());
    const again = new Browser('instant', mover.storage);
    expect(again.now).toMatchObject({ link: 'on', seated: false, notice: 'That game is over.' });
    expect(loadSeat(mover.storage)).toBeNull();
  });
});

describe('the clock', () => {
  it('runs on this device’s own time, and a move that comes too late does no harm', () => {
    const [mover, other] = started();
    expect(mover.now.deadline! - Date.now()).toBeGreaterThan(85_000);
    wait(mover.now.deadline! - Date.now() + 1000 - LATENCY);
    mover.battle.dispatch({ type: 'endTurn' });
    wait(200);
    expect(mover.now.warned).toBe(true);
    expect(other.battle.getSnapshot().ready).toBe(true);
    other.battle.dispatch({ type: 'endTurn' });
    wait(200);
    expect(mover.battle.getSnapshot().ready, 'the refusal is over and done with').toBe(true);
    mover.battle.dispatch({ type: 'endTurn' });
    wait(200);
    expect(mover.now.warned).toBe(false);
  });
});

it('stops when the server has other rules', () => {
  const old = new Browser('instant', freshStorage(), 'older');
  expect(old.now).toMatchObject({ link: 'outdated', version: '0.0.1' });
  wait(60_000);
  expect(old.sockets).toHaveLength(1);
});

it('understands the addresses people type', () => {
  expect(readServer(' warstory.example.com ')).toBe('https://warstory.example.com/');
  expect(readServer('https://example.com/games/warstory/')).toBe('https://example.com/games/warstory/');
  expect(readServer('https://example.com/#join/ABC')).toBe('https://example.com/');
  expect(readServer('192.168.1.5:8080')).toBe('http://192.168.1.5:8080/');
  expect(readServer('localhost:8080')).toBe('http://localhost:8080/');
  for (const bad of ['', '  ', 'https://', 'not an address', 'ftp://x y']) expect(readServer(bad), bad).toBeNull();
  expect(socketAddress('http://localhost:8080/')).toBe('ws://localhost:8080/ws');
  expect(inviteLink('https://example.com/games/', 'ABC234')).toBe('https://example.com/games/#join/ABC234');
});
