/** The server over a real connection on this computer: pages, the health check and the WebSocket. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { connect, type AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ServerMessage } from '../src/game/online/protocol';
import { createApp } from '../src/server/app';
import type { Lobby } from '../src/server/lobby';
import { memoryStore, newLobby, setupFor } from './onlineFixture';

let dir: string;
let lobby: Lobby;
let server: Server;
let port: number;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'warstory-'));
  mkdirSync(join(dir, 'pages', 'assets'), { recursive: true });
  writeFileSync(join(dir, 'pages', 'index.html'), '<h1>Warstory</h1>');
  writeFileSync(join(dir, 'pages', 'sw.js'), '//');
  writeFileSync(join(dir, 'pages', 'assets', 'a.woff2'), 'font');
  writeFileSync(join(dir, 'secret.txt'), 'secret');
  lobby = newLobby(memoryStore());
  server = createApp({ lobby, pages: join(dir, 'pages'), version: '0.0.1' });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  ({ port } = server.address() as AddressInfo);
});
afterAll(() => {
  lobby.close();
  server.close();
  rmSync(dir, { recursive: true });
});

/** A browser's end of a real connection. `next` waits for a message of one kind. */
async function dial() {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const heard: ServerMessage[] = [];
  const waiting: (() => void)[] = [];
  const closed = new Promise<number>((resolve) => (socket.onclose = ({ code }) => resolve(code)));
  socket.onmessage = ({ data }) => {
    heard.push(JSON.parse(String(data)) as ServerMessage);
    waiting.splice(0).forEach((go) => go());
  };
  await new Promise((resolve) => (socket.onopen = resolve));
  async function next<T extends ServerMessage['type']>(type: T): Promise<Extract<ServerMessage, { type: T }>> {
    for (;;) {
      const at = heard.findIndex((m) => m.type === type);
      if (at >= 0) return heard.splice(at, 1)[0] as Extract<ServerMessage, { type: T }>;
      await new Promise<void>((resolve) => waiting.push(resolve));
    }
  }
  return { socket, closed, next, say: (message: object) => socket.send(JSON.stringify(message)) };
}

describe('pages', () => {
  const get = (path: string, init?: RequestInit) => fetch(`http://127.0.0.1:${port}${path}`, init);

  it('are the game, checked each time except for files whose names change', async () => {
    const home = await get('/');
    expect(await home.text()).toBe('<h1>Warstory</h1>');
    expect(home.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(home.headers.get('cache-control')).toBe('no-cache');
    expect((await get('/sw.js')).headers.get('cache-control')).toBe('no-cache');
    const font = await get('/assets/a.woff2');
    expect(font.headers.get('content-type')).toBe('font/woff2');
    expect(font.headers.get('cache-control')).toMatch(/immutable/);
    expect((await get('/', { method: 'POST' })).status).toBe(405);
    expect((await get('/nothing')).status).toBe(404);
    expect((await get('/assets')).status).toBe(404);
  });

  it('never include anything outside their folder', async () => {
    // Written by hand, since `fetch` tidies such addresses up before it sends them.
    for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/assets/..%5c..%5c..%5csecret.txt', '//secret.txt', '/%00', '/%']) {
      const answer = await new Promise<string>((resolve) => {
        const socket = connect(port, '127.0.0.1', () => socket.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`));
        let text = '';
        socket.on('data', (data) => (text += String(data)));
        socket.on('close', () => resolve(text));
      });
      expect(answer, path).toMatch(/^HTTP\/1\.1 (400|404)/);
      expect(answer).not.toContain('secret');
    }
  });

  it('say how the server is doing', async () => {
    expect(await (await get('/api/hello')).json()).toEqual({ warstory: true, version: '0.0.1', rooms: 0, playing: 0 });
  });
});

describe('the socket', () => {
  it('carries a game between two browsers', async () => {
    const [one, two] = [await dial(), await dial()];
    one.say({ type: 'hello', build: 'dev' });
    two.say({ type: 'hello', build: 'dev' });
    await one.next('hello');
    one.say({ type: 'create', name: 'Ada', deck: setupFor('churchill') });
    const { room } = await one.next('room');
    two.say({ type: 'join', code: room.code, name: 'Ben', deck: setupFor('rommel') });
    expect((await one.next('welcome')).view.opponent.leader).toBe('rommel');
    two.say({ type: 'command', game: 1, number: 1, command: { type: 'concede' } });
    expect((await one.next('update')).view.result).toEqual({ winner: 0, reason: 'concede' });
    two.socket.close();
    await one.next('room');
    let away = await one.next('room');
    while (away.room.opponent!.here) away = await one.next('room');
    one.say({ type: 'leave' });
    await one.next('gone');
    one.socket.close();
  });

  it('is closed on anyone who sends far too much, or bytes instead of text', async () => {
    const big = await dial();
    big.socket.send('x'.repeat(5000));
    expect(await big.closed).not.toBe(1000);
    const binary = await dial();
    binary.socket.send(new Uint8Array([1, 2, 3]));
    expect(await binary.closed).not.toBe(1000);
    expect((await fetch(`http://127.0.0.1:${port}/api/hello`)).ok, 'the server is still there').toBe(true);
  });

  it('is closed politely when the server stops, so browsers try again', async () => {
    const other = createApp({ lobby, pages: dir, version: '0.0.1' });
    await new Promise<void>((resolve) => other.listen(0, '127.0.0.1', resolve));
    const socket = new WebSocket(`ws://127.0.0.1:${(other.address() as AddressInfo).port}/ws`);
    await new Promise((resolve) => (socket.onopen = resolve));
    const code = new Promise((resolve) => (socket.onclose = (e) => resolve(e.code)));
    const stopped = new Promise((resolve) => other.close(resolve));
    expect(await code).toBe(1012);
    await stopped;
  });
});
