// @vitest-environment jsdom
/** Plays online through the real screens, against someone else on a pretend server. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSeat, saveOnlineSettings } from '../../src/game/online/seat';
import type { Lobby } from '../../src/server/lobby';
import { App } from '../../src/ui/App';
import { FakeSocket, memoryStore, newLobby, player, setupFor, type Player } from '../onlineFixture';

const nameOf = (el: Element): string => el.getAttribute('aria-label') ?? el.textContent ?? '';
const buttons = () => [...document.querySelectorAll('button')];
const find = (pattern: RegExp) => buttons().find((b) => !b.disabled && pattern.test(nameOf(b)));
function press(pattern: RegExp): void {
  const button = find(pattern);
  if (!button) throw new Error(`No button like ${pattern}. There are: ${buttons().map((b) => nameOf(b) + (b.disabled ? ' (off)' : '')).join(' | ')}`);
  fireEvent.click(button);
  wait(200);
}
/** Lets time pass, on the server too. */
function wait(ms: number): void {
  act(() => vi.advanceTimersByTime(ms));
}
/** First the page finds out where the server is, then it connects. */
async function settle(): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(100);
  });
  wait(300);
}
async function show(address = '#online') {
  history.replaceState(null, '', `/${address}`);
  const shown = render(<StrictMode><App pace="instant" seed={() => 1} /></StrictMode>);
  await settle();
  return shown;
}
const text = () => document.body.textContent ?? '';
const desk = () => screen.getByRole('region', { name: 'Orders' }).textContent ?? '';
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

let store: ReturnType<typeof memoryStore>;
let lobby: Lobby;
/** What the page's own address answers when asked whether it is a server. */
let home: () => Response;
let sockets: FakeSocket[];

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  store = memoryStore();
  lobby = newLobby(store);
  sockets = [];
  home = () => Response.json({ warstory: true });
  vi.stubGlobal('fetch', vi.fn(async () => home()));
  // A function and not a class, so that `new` gives back the pretend socket itself.
  vi.stubGlobal('WebSocket', function (address: string) {
    const socket = Object.assign(new FakeSocket(lobby), { address });
    sockets.push(socket);
    return socket;
  });
});
afterEach(() => {
  cleanup();
  lobby.close();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Someone else, who makes a room or joins one. */
function friend(code?: string): Player {
  const p = player(lobby, 'friend').hello();
  if (code) p.say({ type: 'join', code, name: 'Ben', deck: setupFor('rommel') });
  else p.say({ type: 'create', name: 'Ben', deck: setupFor('rommel') });
  wait(200);
  return p;
}
/** A game with Ben in which both have kept their cards. */
async function playing(): Promise<Player> {
  await show();
  press(/^Make a game$/);
  const ben = friend(store.match().code);
  press(/^Keep all$/);
  ben.act({ type: 'swap', cards: [] });
  wait(200);
  return ben;
}
const myMove = (ben: Player) => ben.now().view.active !== ben.now().view.seat;
/** Goes on until it is this player's turn. */
function untilMine(ben: Player): void {
  if (!myMove(ben)) ben.act({ type: 'endTurn' });
  wait(200);
}

describe('inviting a friend', () => {
  it('shows a link and a code, and begins when they join', async () => {
    await show('');
    press(/^Play online/);
    await settle();
    type(/^Your name/, 'Ada');
    press(/^Make a game$/);
    const { code } = store.match();
    expect(text()).toContain(`http://localhost:3000/#join/${code}`);
    expect(screen.getByLabelText(`Code ${[...code].join(' ')}`)).toBeTruthy();
    expect(find(/^Copy the link$/)).toBeTruthy();

    const ben = friend(code);
    expect(ben.last('room')!.room.opponent!.name).toBe('Ada');
    expect(screen.getByRole('dialog', { name: 'Opening cards' }).textContent).toMatch(/1:30|1:29/);
    press(/^Keep all$/);
    expect(desk()).toMatch(/Waiting for Rommel.*still choosing/);
    ben.act({ type: 'swap', cards: [] });
    wait(200);
    expect(desk()).toMatch(myMove(ben) ? /^Your turn/ : /^Rommel's turn/);
  });

  it('can be cancelled', async () => {
    await show();
    press(/^Make a game$/);
    press(/^Cancel this game$/);
    expect(find(/^Make a game$/)).toBeTruthy();
    expect(store.files.size).toBe(0);
    expect(loadSeat(localStorage)).toBeNull();
  });

  it('works the other way round, from the link they sent', async () => {
    const ben = friend();
    const { code } = ben.last('room')!.room;
    await show(`#join/${code}`);
    expect(screen.getByRole('heading', { name: 'You are invited to a game' })).toBeTruthy();
    expect(find(/^Make a game$/)).toBeUndefined();
    press(/^Join$/);
    expect(screen.getByRole('dialog', { name: 'Opening cards' })).toBeTruthy();
    expect(ben.now().view.opponent.leader).toBe('churchill');
  });

  it('says what is wrong with a code', async () => {
    await show();
    type(/^Or join with a code/, 'ABC');
    press(/^Join$/);
    expect(screen.getByRole('alert').textContent).toBe('A code has six letters and digits.');
    type(/^Or join with a code/, 'abc-234');
    press(/^Join$/);
    expect(screen.getByRole('alert').textContent).toMatch(/^There is no game with that code/);
    expect(find(/^Join$/)).toBeTruthy();
  });
});

describe('a deck that is not finished', () => {
  it('cannot be played online', async () => {
    localStorage.setItem('warstory.decks', JSON.stringify([{ id: 'x', leader: 'churchill', name: 'Half', cards: ['rifle-squad'] }]));
    localStorage.setItem('warstory.choices', JSON.stringify({ you: 'churchill', opponent: 'rommel', level: 'normal', decks: { churchill: 'x' } }));
    await show();
    expect(text()).toContain('A deck has 30 cards; this one has 1.');
    for (const name of [/^Make a game$/, /^Join$/, /^Quick match/]) expect(find(name)).toBeUndefined();
    fireEvent.change(screen.getByRole('combobox', { name: 'Deck' }), { target: { value: '' } });
    expect(find(/^Quick match/)).toBeTruthy();
  });
});

describe('quick match', () => {
  it('waits for the next person, and gives nobody a name', async () => {
    await show();
    press(/^Quick match/);
    expect(screen.getByRole('status').textContent).toBe('Waiting for another player…');
    const other = player(lobby, 'other').hello();
    other.say({ type: 'quickMatch', deck: setupFor('rommel') });
    wait(200);
    press(/^Keep all$/);
    press(/^Battle log and menu$/);
    expect(screen.getByRole('dialog', { name: 'Battle log' }).textContent).toContain('The other player leads Rommel. The clock keeps running.');
  });
});

describe('an online battle', () => {
  it('shows the clock, and warns after a missed turn', async () => {
    const ben = await playing();
    untilMine(ben);
    const endTurn = () => buttons().find((b) => nameOf(b) === 'End turn')!;
    expect(endTurn().textContent).toMatch(/^End turn1:(30|29)$/);
    wait(80_000);
    expect(endTurn().textContent).toMatch(/^End turn0:(10|09)$/);
    expect(screen.getAllByRole('status').map((s) => s.textContent)).toContain('Less than 15 seconds left');
    wait(12_000);
    expect(endTurn().disabled).toBe(true);
    ben.act({ type: 'endTurn' });
    wait(200);
    expect(desk()).toContain('Your time ran out last turn. If it does again, you lose.');
    wait(92_000);
    expect(screen.getByRole('dialog', { name: 'Defeat' }).textContent).toContain('Your time ran out twice in a row.');
  });

  it('cannot be played without a connection, and goes on by itself', async () => {
    const ben = await playing();
    untilMine(ben);
    act(() => sockets.at(-1)!.drop());
    expect(desk()).toMatch(/^No connection/);
    expect(find(/^End turn$/)).toBeUndefined();
    expect(find(/can be played$/)).toBeUndefined();
    press(/^Battle log and menu$/);
    expect(find(/^Concede$/)).toBeUndefined();
    press(/^Back to battle$/);
    wait(1000);
    expect(desk()).toMatch(/^Your turn/);
    press(/^End turn$/);
    expect(myMove(ben)).toBe(false);
  });

  it('says when the other player is the one who is gone', async () => {
    const ben = await playing();
    untilMine(ben);
    press(/^End turn$/);
    ben.hangUp();
    wait(200);
    expect(desk()).toMatch(/They have lost the connection/);
    const back = player(lobby).hello(ben.key());
    wait(200);
    expect(desk()).toBe("Rommel's turnEnd turn" + desk().slice("Rommel's turnEnd turn".length));
    expect(back.now().view.active).toBe(back.now().view.seat);
  });

  it('has phrases instead of a chat, and the other player can be muted', async () => {
    const ben = await playing();
    const said = () => document.querySelector('.said')?.textContent ?? null;
    ben.say({ type: 'say', phrase: 'hello' });
    wait(200);
    expect(said()).toBe('Ben says: Hello, and good luck.');
    wait(5000);
    expect(said()).toBeNull();
    // One's own leader has them too.
    press(/^You, Churchill/);
    press(/^Say something$/);
    press(/^Nice move\.$/);
    expect(ben.last('said')).toEqual({ type: 'said', mine: false, phrase: 'nice' });
    expect(said()).toBe('You say: Nice move.');
    // Only one at a time.
    press(/^Say something$/);
    expect(find(/^Thank you\.$/)).toBeUndefined();
    wait(4000);
    expect(find(/^Thank you\.$/)).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show me what they say' }));
    press(/^Close$/);
    wait(1000);
    ben.say({ type: 'say', phrase: 'mistake' });
    wait(200);
    expect(said()).toBeNull();
    ben.act({ type: 'concede' });
    wait(200);
    press(/^Say something$/);
    press(/^Good game\.$/);
    expect(ben.last('said')).toMatchObject({ phrase: 'goodGame' });
    // Nobody is there to hear any more.
    ben.say({ type: 'leave' });
    wait(200);
    expect(find(/^Say something$/)).toBeUndefined();
  });

  it('can be left for the main menu and taken up again', async () => {
    const ben = await playing();
    press(/^Battle log and menu$/);
    press(/^Main menu$/);
    expect(location.hash).toBe('');
    expect(ben.last('room')!.room.opponent).toMatchObject({ here: false, left: false });
    press(/^Back to your online game/);
    await settle();
    expect(ben.last('room')!.room.opponent!.here).toBe(true);
    expect(screen.getByRole('region', { name: 'Orders' })).toBeTruthy();
  });

  it('offers a rematch, and forgets the seat afterwards', async () => {
    const ben = await playing();
    ben.act({ type: 'concede' });
    wait(200);
    expect(screen.getByRole('dialog', { name: 'Victory' })).toBeTruthy();
    ben.say({ type: 'rematch' });
    wait(200);
    expect(text()).toContain('Ben wants a rematch.');
    press(/^Accept the rematch$/);
    expect(screen.getByRole('dialog', { name: 'Opening cards' })).toBeTruthy();
    ben.act({ type: 'concede' });
    wait(200);
    press(/^Ask for a rematch$/);
    expect(text()).toContain('Waiting for Ben to accept a rematch…');
    ben.say({ type: 'leave' });
    wait(200);
    expect(text()).toContain('Ben has left.');
    press(/^Main menu$/);
    expect(find(/^Play online/)).toBeTruthy();
    expect(loadSeat(localStorage)).toBeNull();
    expect(store.files.size).toBe(0);
  });

  it('can be conceded', async () => {
    const ben = await playing();
    press(/^Battle log and menu$/);
    press(/^Concede$/);
    press(/^Tap again to concede$/);
    expect(ben.now().view.result).toEqual({ winner: 1, reason: 'concede' });
    expect(screen.getByRole('dialog', { name: 'Defeat' }).textContent).toContain('You conceded.');
  });
});

describe('an invitation during another game', () => {
  it('asks first when that game is still going on', async () => {
    const ben = await playing();
    cleanup();
    wait(200);
    const carol = player(lobby, 'carol').hello();
    carol.say({ type: 'create', name: 'Carol', deck: setupFor('rommel') });
    const invitation = `#join/${carol.last('room')!.room.code}`;
    const { unmount } = await show(invitation);
    expect(ben.now().view.result, 'nothing is given up by just opening a link').toBeNull();
    press(/^Go back to my game$/);
    await settle();
    expect(screen.getByRole('region', { name: 'Orders' })).toBeTruthy();
    unmount();
    wait(200);

    await show(invitation);
    press(/^Concede it and join the new one$/);
    expect(ben.now().view.result).toEqual({ winner: 1, reason: 'concede' });
    press(/^Join$/);
    expect(carol.now().view.phase).toBe('swap');
  });

  it('does not ask when that game is over', async () => {
    const ben = await playing();
    ben.act({ type: 'concede' });
    wait(200);
    cleanup();
    wait(200);
    const carol = player(lobby, 'carol').hello();
    carol.say({ type: 'create', name: 'Carol', deck: setupFor('rommel') });
    await show(`#join/${carol.last('room')!.room.code}`);
    press(/^Join$/);
    expect(carol.now().view.phase).toBe('swap');
  });
});

describe('finding the server', () => {
  it('asks for an address when the page did not come from one', async () => {
    home = () => new Response('<h1>404</h1>', { status: 404 });
    await show();
    expect(text()).toContain('This copy of the game has no server of its own');
    type(/^Server address/, 'my server');
    press(/^Connect$/);
    expect(screen.getByRole('alert').textContent).toMatch(/^That is not an address/);
    type(/^Server address/, 'warstory.example.com');
    press(/^Connect$/);
    expect(sockets.at(-1)).toMatchObject({ address: 'wss://warstory.example.com/ws' });
    press(/^Make a game$/);
    expect(text(), 'the friend is sent to the server').toContain(`https://warstory.example.com/#join/${store.match().code}`);
    press(/^Cancel this game$/);
    expect(text()).toContain('Server: warstory.example.com');
    press(/^Change$/);
    await settle();
    expect(text()).toContain('This copy of the game has no server of its own');
  });

  it('tells a server that is not answering from one that is not there', async () => {
    home = () => new Response('', { status: 502 });
    await show();
    expect(screen.getByRole('alert').textContent).toMatch(/^The server does not answer/);
    home = () => Response.json({ warstory: true });
    press(/^Try again$/);
    await settle();
    expect(find(/^Make a game$/)).toBeTruthy();
  });

  it('asks for the key where one is needed, and remembers it', async () => {
    lobby.close();
    lobby = newLobby(store, { createKey: 'sesame' });
    await show();
    press(/^Make a game$/);
    expect(screen.getByRole('alert').textContent).toMatch(/^This server only makes games for people who have its key/);
    type(/^Key for making games/, 'sesame');
    press(/^Make a game$/);
    expect(find(/^Cancel this game$/)).toBeTruthy();
  });

  it('offers the new version when the server has one', async () => {
    lobby.close();
    lobby = newLobby(store, { build: 'newer' });
    await show();
    expect(find(/^Update and go on$/)).toBeTruthy();
    cleanup();
    saveOnlineSettings({ name: '', server: 'https://warstory.example.com/', createKey: '' }, localStorage);
    await show();
    expect(text()).toContain('That server runs another version of the game (0.0.1)');
  });
});

it('a game open in two windows is played in the newest', async () => {
  await playing();
  player(lobby).hello(loadSeat(localStorage)!.key);
  wait(200);
  expect(text()).toContain('Your game is open in another window');
  press(/^Play here instead$/);
  wait(1000);
  expect(screen.getByRole('region', { name: 'Orders' })).toBeTruthy();
});
