/** The network side: the game's pages, a health check and the WebSocket, all on one port. */
import { createReadStream, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import type { Lobby } from './lobby';

export interface AppOptions {
  lobby: Lobby;
  /** The folder holding the built game. */
  pages: string;
  version: string;
}

/** No message from a browser is anywhere near this long. */
const LONGEST = 4096;
/** The most connections at once, from everyone together. */
const CONNECTIONS = 1000;
/** A phone that went to sleep does not say goodbye, so every connection has to answer now and then. */
const HEARTBEAT = 15_000;
/** A connection that says nothing sensible is closed. */
const PATIENCE = 10_000;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

function page(root: string, path: string, request: IncomingMessage, response: ServerResponse): void {
  const file = resolve(join(root, path === '/' ? 'index.html' : path));
  let found = false;
  try {
    found = file.startsWith(root + sep) && statSync(file).isFile();
  } catch {
    // Not there.
  }
  if (!found) return void response.writeHead(404).end('Not found');
  response.writeHead(200, {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    // Built files carry a fingerprint in their names. Everything else has to be checked each time, the worker above all.
    'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  if (request.method === 'HEAD') return void response.end();
  createReadStream(file).on('error', () => response.destroy()).pipe(response);
}

/** Behind a reverse proxy the last address in the list is the one the proxy itself saw. */
function addressOf(request: IncomingMessage): string {
  const forwarded = String(request.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim();
  return forwarded || request.socket.remoteAddress || '';
}

export function createApp({ lobby, pages, version }: AppOptions): Server {
  const root = resolve(pages);
  const server = createServer((request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') return void response.writeHead(405).end();
    let path: string;
    try {
      path = decodeURIComponent((request.url ?? '/').split('?')[0]);
    } catch {
      return void response.writeHead(400).end();
    }
    if (path !== '/api/hello') return page(root, path, request, response);
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify({ warstory: true, version, ...lobby.count() }));
  });

  const sockets = new WebSocketServer({ server, path: '/ws', maxPayload: LONGEST });
  const answered = new WeakSet<WebSocket>();
  sockets.on('connection', (socket, request) => {
    // Without this a broken connection would stop the whole server.
    socket.on('error', () => socket.terminate());
    if (sockets.clients.size > CONNECTIONS) return socket.close(1013);
    const line = lobby.connect({
      address: addressOf(request),
      send: (message) => {
        if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
      },
      close: () => socket.close(1000),
    });
    const silent = setTimeout(() => socket.terminate(), PATIENCE);
    answered.add(socket);
    socket.on('pong', () => answered.add(socket));
    socket.on('message', (data, binary) => {
      clearTimeout(silent);
      if (binary) return socket.terminate();
      line.receive(String(data));
    });
    socket.on('close', () => {
      clearTimeout(silent);
      line.closed();
    });
  });
  const heartbeat = setInterval(() => {
    for (const socket of sockets.clients) {
      if (!answered.delete(socket)) socket.terminate();
      else socket.ping();
    }
  }, HEARTBEAT);
  server.on('close', () => clearInterval(heartbeat));
  // "Restarting": browsers try again at once.
  const closeServer = server.close.bind(server);
  server.close = (done) => {
    for (const socket of sockets.clients) socket.close(1012);
    server.closeIdleConnections();
    return closeServer(done);
  };
  return server;
}
