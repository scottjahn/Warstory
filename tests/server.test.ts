/** The game server without a network: rooms, seats, the clock, and what each player is told. */
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomCommand } from '../src/ai/randomPlayer';
import { content } from '../src/content';
import { legalCommands, seedRng, viewFor, type Content, type GameEvent, type RngState, type Seat } from '../src/engine';
import { applyEvent } from '../src/game/playback';
import { cleanName, PHRASE_GAP, readClientMessage, readCode, type ServerMessage } from '../src/game/online/protocol';
import type { Lobby } from '../src/server/lobby';
import { diskStore } from '../src/server/store';
import { memoryStore, newLobby, pair, player, setupFor, type Player } from './onlineFixture';

const TURN = 90_000;
let store: ReturnType<typeof memoryStore>;
let lobby: Lobby;
beforeEach(() => {
  vi.useFakeTimers();
  store = memoryStore();
  lobby = newLobby(store);
});
afterEach(() => {
  lobby.close();
  vi.useRealTimers();
});

/** Both keep their opening cards. */
function keepAll(players: Player[]): void {
  for (const p of players) p.act({ type: 'swap', cards: [] });
}
/** The one who is to move, and the other. */
function order([one, two]: [Player, Player]): [Player, Player] {
  return one.now().view.active === one.now().view.seat ? [one, two] : [two, one];
}
/** One legal command, picked at random. False when the game is over. */
function move(players: [Player, Player], dice: RngState): boolean {
  const { view } = players[0].now();
  if (view.phase === 'over') return false;
  const mover = view.phase === 'swap' ? players.find((p) => !p.now().view.you.swapped)! : order(players)[0];
  mover.act(randomCommand(mover.now().view, content, dice));
  return true;
}
/** Plays at random until the game is over, as fast as a person might tap. */
function playOut(players: [Player, Player], seed: number, onMove: () => void = () => {}): void {
  const dice = seedRng(seed);
  while (move(players, dice)) {
    onMove();
    vi.advanceTimersByTime(300);
  }
}
const messagesOf = (p: Player, type: ServerMessage['type']) => p.heard.filter((m) => m.type === type).length;

describe('a room', () => {
  it('begins a game once a friend joins with the code', () => {
    const one = player(lobby).hello();
    one.say({ type: 'create', name: '  Ada\nLovelace  ', deck: setupFor('churchill') });
    const { room } = one.last('room')!;
    expect(room).toMatchObject({ kind: 'friend', opponent: null });
    expect(readCode(room.code)).toBe(room.code);
    expect(one.now()).toBeUndefined();

    const two = player(lobby).hello();
    two.say({ type: 'join', code: `${room.code.slice(0, 3)} ${room.code.slice(3).toLowerCase()}`, name: '', deck: setupFor('rommel') });
    expect(one.last('room')!.room.opponent).toEqual({ name: '', leader: 'rommel', here: true, left: false, rematch: false });
    expect(two.last('room')!.room.opponent).toMatchObject({ name: 'Ada Lovelace', leader: 'churchill' });
    expect([one.now().view.seat, two.now().view.seat]).toEqual([0, 1]);
    expect(one.now().left).toBe(TURN);
    expect(one.now().view.you.hand.length + two.now().view.you.hand.length).toBe(7);

    const three = player(lobby).hello();
    three.say({ type: 'join', code: room.code, name: '', deck: setupFor('rommel') });
    expect(three.last('rejected')!.message).toBe('That game already has two players.');
  });

  it('waits for whoever made it to come back before it begins', () => {
    const one = player(lobby).hello();
    one.say({ type: 'create', name: 'Ada', deck: setupFor('churchill') });
    one.hangUp();
    const two = player(lobby).hello();
    two.say({ type: 'join', code: one.last('room')!.room.code, name: 'Ben', deck: setupFor('rommel') });
    expect(two.last('room')!.room.opponent!.here).toBe(false);
    vi.advanceTimersByTime(5 * 60_000);
    expect(two.now()).toBeUndefined();
    const back = player(lobby).hello(one.key());
    expect(back.now().left).toBe(TURN);
    expect(two.now().view.phase).toBe('swap');
  });

  it('closes when its maker leaves before the game', () => {
    const one = player(lobby).hello();
    one.say({ type: 'create', name: 'Ada', deck: setupFor('churchill') });
    one.say({ type: 'leave' });
    expect(one.last('gone')!.message).toBe('');
    expect(store.files.size).toBe(0);
    // The same connection can go on to something else.
    one.say({ type: 'create', name: 'Ada', deck: setupFor('rommel') });
    expect(messagesOf(one, 'seat')).toBe(2);
    one.say({ type: 'create', name: 'Ada', deck: setupFor('rommel') });
    expect(one.last('rejected')!.message).toBe('You already have a game.');
  });

  it('closes when the friend leaves while its maker is away', () => {
    const one = player(lobby).hello();
    one.say({ type: 'create', name: 'Ada', deck: setupFor('churchill') });
    one.hangUp();
    const two = player(lobby).hello();
    two.say({ type: 'join', code: one.last('room')!.room.code, name: 'Ben', deck: setupFor('rommel') });
    two.say({ type: 'leave' });
    expect(lobby.count().rooms).toBe(0);
    expect(player(lobby).hello(one.key()).last('gone')!.message).toBe('That game is over.');
  });

  it('refuses decks that are not legal, whatever the browser says', () => {
    const one = player(lobby).hello();
    const { deck } = setupFor('churchill');
    for (const bad of [{ leader: 'churchill', deck: deck.slice(1) }, { leader: 'rommel', deck }, { leader: 'constructor', deck }, { leader: 'churchill', deck: deck.map(() => 'spitfire-squadron') }]) {
      one.say({ type: 'create', name: '', deck: bad });
      one.say({ type: 'quickMatch', deck: bad });
    }
    expect(messagesOf(one, 'rejected')).toBe(8);
    expect(lobby.count().rooms).toBe(0);
  });
});

describe('quick match', () => {
  const seek = (p: Player, leader = 'churchill') => p.say({ type: 'quickMatch', deck: setupFor(leader) });

  it('pairs people who are waiting, and tells neither the other’s name', () => {
    const [one, two, three] = ['a', 'b', 'c'].map((address) => player(lobby, address).hello());
    seek(one);
    expect(one.last('room')!.room).toMatchObject({ kind: 'quick', opponent: null });
    two.say({ type: 'quickMatch', name: 'Ben', deck: setupFor('rommel') });
    seek(three);
    expect(one.now().view.opponent.leader).toBe('rommel');
    expect(one.last('room')!.room.opponent!.name).toBe('');
    expect(three.now()).toBeUndefined();
    expect(lobby.count()).toEqual({ rooms: 2, playing: 1 });
  });

  it('does not pair anyone with a sleeping phone, or by code', () => {
    const [one, two, three] = ['a', 'b', 'c'].map((address) => player(lobby, address).hello());
    seek(one);
    one.hangUp();
    seek(two);
    expect(two.last('room')!.room.opponent, 'two waits in a room of their own').toBeNull();
    three.say({ type: 'join', code: two.last('room')!.room.code, name: '', deck: setupFor('rommel') });
    expect(three.last('rejected')!.message).toMatch(/^There is no game with that code/);
  });
});

describe('what players are told', () => {
  it('follows the game exactly, for both, to the end', () => {
    for (const seed of [1, 2, 3]) {
      const players = pair(lobby);
      const code = players[0].last('room')!.room.code;
      playOut(players, seed, () => {
        const { state } = store.match(code);
        players.forEach((p, seat) => expect(p.now().view).toEqual(viewFor(state!, seat as Seat)));
      });
      for (const p of players) {
        // The events lead from each view to the next, and the log is the same as someone gets who comes back.
        let view = p.heard.find((m) => m.type === 'welcome')!.view;
        for (const m of p.heard) {
          if (m.type !== 'update') continue;
          if (view.phase !== 'swap') expect(m.events.reduce(applyEvent, view)).toEqual(m.view);
          ({ view } = m);
        }
        const lines = p.heard.flatMap((m) => (m.type === 'update' ? m.log : []));
        expect(player(lobby).hello(p.key()).last('welcome')!.log).toEqual(lines);
        expect(lines.at(-1)).toMatch(/wins|draw/);
      }
      expect(players[0].now().left).toBeNull();
    }
  });

  it('never names a card the other player has not shown, and never the seed, a deck or a key', () => {
    let secrets = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const players = pair(lobby);
      const code = players[0].last('room')!.room.code;
      const heard = [0, 0];
      /** Leader cards, which only one of the two can have, that have been shown so far. */
      const shown = new Set<string>();
      const own = (seat: Seat) => Object.values(content.cards).filter((card) => card.pool === ['churchill', 'rommel'][seat]);
      const look = () => {
        players.forEach((p, seat) => {
          const them = (seat === 0 ? 1 : 0) as Seat;
          for (const m of p.heard.slice(heard[seat])) {
            if (m.type === 'update') for (const e of m.events as GameEvent[]) if ('card' in e && typeof e.card === 'string') shown.add(e.card);
            const text = JSON.stringify(m);
            for (const card of own(them)) {
              if (shown.has(card.id)) continue;
              secrets++;
              if (text.includes(`"${card.id}"`) || text.includes(card.name)) throw new Error(`Seat ${seat} was told about ${card.name}: ${text}`);
            }
            for (const word of ['"rng"', '"seed"', '"deck"', '"nextCard"', '"nextUnit"', 'keyHash', players[them].key()]) expect(text).not.toContain(word);
          }
          heard[seat] = p.heard.length;
        });
      };
      look();
      playOut(players, seed, look);
      expect(JSON.stringify(store.match(code)), 'the key itself is not kept').not.toContain(players[0].key());
    }
    expect(secrets, 'there was something to give away').toBeGreaterThan(10_000);
  });

  it('name a drawn card only to the one who drew it', () => {
    const players = pair(lobby);
    keepAll(players);
    const [mover, other] = order(players);
    mover.act({ type: 'endTurn' });
    const drawn = (p: Player) => p.last('update')!.events.find((e) => e.type === 'cardDrawn');
    expect(drawn(other)).toMatchObject({ card: { id: expect.any(String), card: expect.any(String) } });
    expect(drawn(mover)).toMatchObject({ card: null });
  });
});

describe('messages that are repeated or tampered with', () => {
  it('change nothing', () => {
    const players = pair(lobby);
    const dice = seedRng(4);
    const sent: { by: number; text: string }[] = [];
    for (let i = 0; i < 80 && players[0].now().view.phase !== 'over'; i++) {
      vi.advanceTimersByTime(5000);
      const { view } = players[0].now();
      const mover = view.phase === 'swap' ? (view.you.swapped ? 1 : 0) : view.active;
      const p = players[mover];
      const command = randomCommand(p.now().view, content, dice);
      const { game, number } = p.now();
      const text = JSON.stringify({ type: 'command', game, number: number + 1, command });
      const before = JSON.stringify(store.match().state);
      const other = players[mover === 0 ? 1 : 0];
      const next = other.now().number + 1;
      const attempts = [
        // Out of turn, or for the other player.
        ...(view.phase === 'main' ? [{ type: 'command', game, number: next, command }, { type: 'command', game, number: next, command: { type: 'endTurn' } }] : []),
        { type: 'command', game, number: next, command, seat: mover },
        { type: 'command', game: game + 1, number: next, command: { type: 'concede' } },
        { type: 'command', game, number: next + 5, command: { type: 'concede' } },
        { type: 'command', game, number: next, command: { type: 'play', card: { toString: 'c1' } } },
        { type: 'command', game, number: next, command: { type: 'attack', unit: '__proto__', target: 'leader0' } },
        { type: 'command', game, number: next, command: { type: 'swap', cards: ['c1', 'c1', 'c99'] } },
        { type: 'rematch' },
        { type: 'state', state: {} },
        [],
      ];
      if (view.phase === 'main') for (const attempt of attempts) other.raw(JSON.stringify(attempt));
      other.raw('{"type":"command"');
      other.raw('null');
      for (const old of sent.slice(-3)) players[old.by].raw(old.text);
      expect(JSON.stringify(store.match().state)).toBe(before);

      p.raw(text);
      const after = JSON.stringify(store.match().state);
      expect(after).not.toBe(before);
      p.raw(text);
      expect(JSON.stringify(store.match().state), 'the same command counts once').toBe(after);
      sent.push({ by: mover, text });
    }
    expect(sent.length).toBeGreaterThan(30);
    expect(players[0].isOpen() && players[1].isOpen()).toBe(true);
  });

  it('are cut down to what a command can have', () => {
    const read = (command: unknown) => {
      const message = readClientMessage(JSON.stringify({ type: 'command', game: 1, number: 1, command, extra: true }));
      return message?.type === 'command' ? message.command : null;
    };
    // Only the server may say that time ran out.
    expect(read({ type: 'concede', timeout: true })).toEqual({ type: 'concede' });
    expect(read({ type: 'play', card: 'c1', target: 'u2', slot: 3, cost: 0 })).toEqual({ type: 'play', card: 'c1', target: 'u2', slot: 3 });
    for (const bad of [null, 'endTurn', { type: 'win' }, { type: 'play' }, { type: 'play', card: 'c1', slot: -1 }, { type: 'play', card: 'c1', slot: 1.5 }, { type: 'play', card: 'c1', target: 7 }, { type: 'attack', unit: 'u1' }, { type: 'swap', cards: 'c1' }, { type: 'swap', cards: Array(11).fill('c1') }, { type: 'directive', target: 'x'.repeat(41) }]) {
      expect(read(bad), JSON.stringify(bad)).toBeNull();
    }
    for (const bad of ['', '[]', '7', '"hello"', '{}', '{"type":"hello"}', '{"type":"create","deck":{"leader":"rommel"}}', '{"type":"__proto__"}']) expect(readClientMessage(bad), bad).toBeNull();
    expect(cleanName('  a\u202eb\u0000\n\tc  ')).toBe('a b c');
    expect(cleanName('Maximilian the Great')).toBe('Maximilian the G');
  });

  it('do nothing before hello, and a flood of them ends the connection', () => {
    const shy = player(lobby);
    shy.say({ type: 'create', name: '', deck: setupFor('rommel') });
    expect(shy.heard).toEqual([]);
    for (let i = 0; i < 100; i++) shy.raw('nonsense');
    expect(shy.isOpen()).toBe(false);
  });
});

describe('phrases', () => {
  const heardBy = (p: Player) => p.heard.flatMap((m) => (m.type === 'said' ? [[m.mine ? 'me' : 'them', m.phrase]] : []));

  it('reach both players, and nothing but the fixed ones does', () => {
    const [ada, ben] = pair(lobby);
    ada.say({ type: 'say', phrase: 'hello' });
    ben.say({ type: 'say', phrase: 'thanks' });
    expect(heardBy(ada)).toEqual([['me', 'hello'], ['them', 'thanks']]);
    expect(heardBy(ben)).toEqual([['them', 'hello'], ['me', 'thanks']]);
    vi.advanceTimersByTime(PHRASE_GAP);
    for (const phrase of ['You are bad at this', 'toString', '__proto__', '', 7, null, ['hello']]) ada.say({ type: 'say', phrase });
    expect(heardBy(ben)).toHaveLength(2);
  });

  it('cannot be sent one after another, and change nothing in the game', () => {
    const [ada, ben] = pair(lobby);
    const before = JSON.stringify(store.match());
    for (let i = 0; i < 5; i++) ada.say({ type: 'say', phrase: 'hello' });
    expect(heardBy(ben)).toHaveLength(1);
    // Every message gets an answer, or the page would think the connection dead.
    expect(messagesOf(ada, 'pong')).toBe(4);
    vi.advanceTimersByTime(PHRASE_GAP);
    ada.say({ type: 'say', phrase: 'hello' });
    expect(heardBy(ben)).toHaveLength(2);
    expect(JSON.stringify(store.match())).toBe(before);
  });
});

describe('the clock', () => {
  it('keeps the opening cards of someone who does not choose', () => {
    const [one, two] = pair(lobby);
    one.act({ type: 'swap', cards: [one.now().view.you.hand[0].id] });
    const { hand } = two.now().view.you;
    vi.advanceTimersByTime(TURN + 1100);
    expect(two.now().view.phase).toBe('main');
    expect(two.now().view.you.hand.slice(0, hand.length)).toEqual(hand);
    expect(two.now().warned, 'that does not count as a turn').toBe(false);
    expect(one.now().left).toBe(TURN);
  });

  it('ends a turn, warns, and at the second in a row ends the game', () => {
    const players = pair(lobby);
    keepAll(players);
    const [slow, quick] = order(players);
    vi.advanceTimersByTime(TURN - 1);
    expect(slow.now().view.active).toBe(slow.now().view.seat);
    vi.advanceTimersByTime(1200);
    expect(quick.now().view.active).toBe(quick.now().view.seat);
    expect((slow.now() as Extract<ServerMessage, { type: 'update' }>).log[0]).toBe('Time is up.');
    expect([slow.now().warned, quick.now().warned]).toEqual([true, false]);
    quick.act({ type: 'endTurn' });
    expect(slow.now().left).toBe(TURN);
    vi.advanceTimersByTime(TURN + 1100);
    expect(quick.now().view.result).toEqual({ winner: quick.now().view.seat, reason: 'timeout' });
    expect((quick.now() as Extract<ServerMessage, { type: 'update' }>).log).toEqual([expect.stringMatching(/ wins: \w+ runs out of time\.$/)]);
    expect(quick.now().left).toBeNull();
    expect(lobby.count().playing).toBe(0);
  });

  it('forgives a missed turn once the player ends one in time', () => {
    const players = pair(lobby);
    keepAll(players);
    const [a, b] = order(players);
    for (let i = 0; i < 3; i++) {
      vi.advanceTimersByTime(TURN + 1100);
      expect(a.now().warned).toBe(true);
      b.act({ type: 'endTurn' });
      a.act({ type: 'endTurn' });
      expect(a.now().warned).toBe(false);
      b.act({ type: 'endTurn' });
    }
    expect(a.now().view.phase).toBe('main');
  });

  it('is not wound up again by playing cards', () => {
    const players = pair(lobby);
    keepAll(players);
    const playable = () => legalCommands(order(players)[0].now().view, content).find((c) => c.type === 'play');
    while (!playable()) order(players)[0].act({ type: 'endTurn' });
    const [a] = order(players);
    expect(a.now().left).toBe(TURN);
    vi.advanceTimersByTime(30_000);
    a.act(playable());
    expect(messagesOf(a, 'rejected')).toBe(0);
    expect(a.now().left).toBe(TURN - 30_000);
    vi.advanceTimersByTime(TURN - 30_000 + 1100);
    expect(a.now().view.active).not.toBe(a.now().view.seat);
  });

  it('lets a move count that was made in time but arrives a moment late', () => {
    const players = pair(lobby);
    keepAll(players);
    const [a, b] = order(players);
    vi.advanceTimersByTime(TURN + 900);
    a.act({ type: 'endTurn' });
    expect(a.now().warned).toBe(false);
    expect(b.now().left).toBe(TURN);
  });
});

describe('coming back', () => {
  it('gives the whole game back to whoever has the key', () => {
    const players = pair(lobby);
    keepAll(players);
    const [a, b] = order(players);
    a.hangUp();
    expect(b.last('room')!.room.opponent!.here).toBe(false);
    vi.advanceTimersByTime(30_000);
    const back = player(lobby).hello(a.key());
    expect(back.now()).toMatchObject({ type: 'welcome', number: 1, left: TURN - 30_000, view: a.now().view });
    expect(b.last('room')!.room.opponent!.here).toBe(true);
    back.act({ type: 'endTurn' });
    expect(b.now().view.active).toBe(b.now().view.seat);
  });

  it('leaves only the newest connection in charge', () => {
    const players = pair(lobby);
    keepAll(players);
    const [a, b] = order(players);
    const phone = player(lobby).hello(a.key());
    expect(a.last('replaced')).toBeTruthy();
    expect(a.isOpen()).toBe(false);
    a.act({ type: 'endTurn' });
    expect(phone.now().view.active, 'the old one can do nothing').toBe(phone.now().view.seat);
    a.hangUp();
    expect(b.last('room')!.room.opponent!.here, 'and its end means nothing').toBe(true);
  });

  it('works after the server has restarted, with a whole turn on the clock', () => {
    const players = pair(lobby);
    keepAll(players);
    vi.advanceTimersByTime(80_000);
    lobby.close();
    lobby = newLobby(memoryStore(new Map(store.files)));
    expect(lobby.count()).toEqual({ rooms: 1, playing: 1 });
    const back = players.map((p) => player(lobby).hello(p.key())) as [Player, Player];
    back.forEach((p, i) => expect(p.now().view).toEqual(players[i].now().view));
    expect(back[0].now().left).toBe(TURN);
    playOut(back, 9);
    expect(back[0].now().view.result).not.toBeNull();
  });

  it('says so when an update has ended the game', () => {
    const [one] = pair(lobby);
    lobby.close();
    const changed: Content = { ...content, rules: { ...content.rules, version: content.rules.version + 1 } };
    const dir = mkdtempSync(join(tmpdir(), 'warstory-'));
    try {
      const disk = diskStore(dir, content, () => {});
      disk.save(store.match());
      lobby = newLobby(diskStore(dir, changed, () => {}), { content: changed });
      const back = player(lobby).hello(one.key());
      expect(back.last('gone')!.message).toBe('The game was updated and this battle could not go on. It counts as a draw.');
      expect(back.now()).toBeUndefined();
      expect(player(lobby).hello(one.key()).last('gone')!.message).toBe('That game is over.');
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it('tells a page with other rules to reload', () => {
    const old = player(lobby);
    old.say({ type: 'hello', build: 'older' });
    old.say({ type: 'create', name: '', deck: setupFor('rommel') });
    expect(old.heard).toEqual([{ type: 'reload', version: '0.0.1' }]);
  });
});

describe('after the game', () => {
  const over = () => {
    const players = pair(lobby);
    players[0].act({ type: 'concede' });
    return players;
  };

  it('a rematch begins when both want one', () => {
    const [one, two] = over();
    const { hand } = one.last('welcome')!.view.you;
    one.say({ type: 'rematch' });
    expect(one.last('room')!.room.rematch).toBe(true);
    expect(two.last('room')!.room.opponent!.rematch).toBe(true);
    expect(one.now().view.phase).toBe('over');
    two.say({ type: 'rematch' });
    expect(one.now()).toMatchObject({ type: 'welcome', game: 2, number: 0, left: TURN, log: [] });
    expect(one.now().view.you.hand).not.toEqual(hand);
    expect(two.last('room')!.room).toMatchObject({ rematch: false, opponent: { rematch: false } });
    // A command for the first game means nothing in the second.
    one.say({ type: 'command', game: 1, number: 1, command: { type: 'concede' } });
    expect(one.now().view.phase).toBe('swap');
    playOut([one, two], 3);
  });

  it('no rematch is possible with someone who has gone, and the room goes with the last', () => {
    const [one, two] = over();
    two.say({ type: 'leave' });
    expect(one.last('room')!.room.opponent!.left).toBe(true);
    one.say({ type: 'rematch' });
    expect(one.last('rejected')!.message).toBe('The other player has left.');
    expect(player(lobby).hello(two.key()).last('gone')).toBeTruthy();
    one.say({ type: 'leave' });
    expect(lobby.count().rooms).toBe(0);
    expect(store.files.size).toBe(0);
  });

  it('leaving in the middle of a game concedes it', () => {
    const [one, two] = pair(lobby);
    one.say({ type: 'leave' });
    expect(two.now().view.result).toEqual({ winner: 1, reason: 'concede' });
    expect(two.last('room')!.room.opponent!.left).toBe(true);
  });

  it('rooms nobody uses are closed, but never a game being played', () => {
    const [one] = over();
    const waiting = player(lobby).hello();
    waiting.say({ type: 'create', name: '', deck: setupFor('rommel') });
    vi.advanceTimersByTime(50 * 60_000);
    expect(lobby.count().rooms).toBe(2);
    waiting.hangUp();
    vi.advanceTimersByTime(2 * 60_000);
    expect(lobby.count().rooms, 'left alone for long enough').toBe(1);
    vi.advanceTimersByTime(12 * 60_000);
    expect(lobby.count().rooms).toBe(0);
    expect(one.last('gone')!.message).toMatch(/^Nothing happened/);
  });
});

it('a game with slow turns is kept while both players are away', () => {
  lobby.close();
  lobby = newLobby(store, { turnSeconds: 24 * 60 * 60 });
  const players = pair(lobby);
  keepAll(players);
  for (const p of players) p.hangUp();
  vi.advanceTimersByTime(3 * 60 * 60_000);
  expect(lobby.count()).toEqual({ rooms: 1, playing: 1 });
  expect(player(lobby).hello(players[0].key()).now().view.phase).toBe('main');
});

describe('strangers', () => {
  it('cannot make a game without the key, but can join one', () => {
    lobby.close();
    lobby = newLobby(store, { createKey: 'sesame' });
    const [one, two] = [player(lobby, 'a').hello(), player(lobby, 'b').hello()];
    expect(one.last('hello')!.needsKey).toBe(true);
    one.say({ type: 'create', name: '', deck: setupFor('rommel') });
    one.say({ type: 'create', name: '', deck: setupFor('rommel'), createKey: 'Sesame' });
    one.say({ type: 'quickMatch', deck: setupFor('rommel') });
    expect(messagesOf(one, 'rejected')).toBe(3);
    one.say({ type: 'create', name: '', deck: setupFor('rommel'), createKey: 'sesame' });
    two.say({ type: 'join', code: one.last('room')!.room.code, name: '', deck: setupFor('rommel') });
    expect(two.now().view.phase).toBe('swap');
  });

  it('cannot keep guessing codes or keys', () => {
    const maker = player(lobby, 'maker').hello();
    maker.say({ type: 'create', name: '', deck: setupFor('rommel') });
    const { code } = maker.last('room')!.room;
    const guesser = player(lobby, 'guesser').hello();
    for (let i = 0; i < 30; i++) guesser.say({ type: 'join', code: 'AAAAAA', name: '', deck: setupFor('rommel') });
    guesser.say({ type: 'join', code, name: '', deck: setupFor('rommel') });
    expect(guesser.last('rejected')!.message).toBe('Too many tries. Wait a minute.');
    expect(guesser.last('seat'), 'not even with the right one').toBeUndefined();
    const again = player(lobby, 'guesser').hello(maker.key());
    expect(again.isOpen()).toBe(false);
    // Other people are not held up by it, and a minute later neither is this one.
    const friend = player(lobby, 'friend').hello(maker.key());
    expect(friend.last('room')).toBeTruthy();
    vi.advanceTimersByTime(60_000);
    guesser.say({ type: 'join', code, name: '', deck: setupFor('rommel') });
    expect(guesser.now().view.phase).toBe('swap');
  });

  it('cannot fill the server with rooms they have walked away from', () => {
    lobby.close();
    lobby = newLobby(store, { maxRooms: 3 });
    // Both are in a tunnel at the moment, and still in the middle of their game.
    for (const p of pair(lobby)) p.hangUp();
    const rooms = Array.from({ length: 5 }, (_, i) => {
      const p = player(lobby, `x${i}`).hello();
      p.say({ type: 'create', name: '', deck: setupFor('rommel') });
      if (i < 3) p.hangUp();
      vi.advanceTimersByTime(1000);
      return p;
    });
    expect(lobby.count()).toEqual({ rooms: 3, playing: 1 });
    const late = player(lobby).hello();
    late.say({ type: 'create', name: '', deck: setupFor('rommel') });
    expect(late.last('rejected')!.message).toBe('The server is full right now. Try again later.');
    expect(player(lobby).hello(rooms[4].key()).last('room'), 'someone still there keeps their room').toBeTruthy();
  });
});

describe('matches on disk', () => {
  it('are read back, with anything broken left where it is', () => {
    const dir = mkdtempSync(join(tmpdir(), 'warstory-'));
    const complaints: string[] = [];
    try {
      const disk = diskStore(dir, content, (message) => complaints.push(message));
      pair(lobby);
      const match = store.match();
      disk.save(match);
      const folder = join(dir, 'matches');
      expect(readdirSync(folder)).toEqual([`${match.code}.json`]);
      writeFileSync(join(folder, 'BBBBBB.json'), '{"format":1,');
      writeFileSync(join(folder, 'CCCCCC.json'), JSON.stringify(match));
      writeFileSync(join(folder, 'DDDDDD.json.tmp'), '{');
      expect(disk.load()).toEqual([match]);
      expect(complaints).toHaveLength(2);
      disk.remove(match.code);
      disk.remove(match.code);
      expect(readdirSync(folder)).toHaveLength(3);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it('that cannot be written do not stop the game', () => {
    lobby.close();
    const complaints: string[] = [];
    lobby = newLobby({ load: () => [], remove: () => {}, save: () => { throw new Error('the disk is full'); } }, { log: (message) => complaints.push(message) });
    const players = pair(lobby);
    playOut(players, 1);
    expect(complaints[0]).toMatch(/^Could not save \w{6}: the disk is full$/);
  });
});

it('fifty games go on at once without getting in each other’s way', () => {
  const games = Array.from({ length: 50 }, () => pair(lobby, ['churchill', 'rommel']));
  expect(lobby.count()).toEqual({ rooms: 50, playing: 50 });
  const dice = seedRng(1);
  let moves = 0;
  while (games.filter((players) => move(players, dice)).length > 0) {
    moves++;
    vi.advanceTimersByTime(300);
  }
  expect(moves).toBeGreaterThan(50);
  expect(lobby.count()).toEqual({ rooms: 50, playing: 0 });
  for (const [one, two] of games) expect(one.now().view.result).toEqual(two.now().view.result);
});
