/** The installed game: runs the real service worker against a pretend browser, server and store. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { filesIn, workerFor } from '../pwa/offlineCopy';

const HOME = 'https://games.example.com/warstory/';
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'warstory-'));
  mkdirSync(join(dir, 'assets'));
  for (const file of ['index.html', 'sw.js', 'assets/index-1.js', 'assets/font.woff2', 'assets/font.woff']) writeFileSync(join(dir, file), file);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** A browser with nothing but a store and a network that can be cut. */
function browser() {
  const stores = new Map<string, Map<string, string>>();
  const net = { online: true };
  const open = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return Promise.resolve({
      addAll: async (requests: { url: string }[]) => {
        if (!net.online) throw new Error('offline');
        for (const { url } of requests) store.set(url, `copy of ${url}`);
      },
      match: async (url: string) => store.get(url),
    });
  };
  const caches = { open, keys: async () => [...stores.keys()], delete: async (name: string) => stores.delete(name) };
  function start(script: string) {
    const handlers: Record<string, (event: unknown) => void> = {};
    let skipped = false;
    const self = {
      registration: { scope: HOME },
      clients: { claim: async () => {} },
      skipWaiting: () => (skipped = true),
      addEventListener: (type: string, handler: (event: unknown) => void) => (handlers[type] = handler),
    };
    class Request {
      constructor(public url: string, public options: object) {}
    }
    runInNewContext(script, { self, caches, URL, Request, fetch: async (r: { url: string }) => `network ${r.url}` });
    const wait = async (type: string) => {
      let done: Promise<unknown> | undefined;
      handlers[type]({ waitUntil: (p: Promise<unknown>) => (done = p) });
      await done;
    };
    return {
      install: () => wait('install'),
      activate: () => wait('activate'),
      say: (data: string) => handlers.message({ data }),
      skipped: () => skipped,
      /** What the page gets, or `undefined` when the worker leaves the request to the browser. */
      async get(url: string, method = 'GET') {
        let answer: Promise<unknown> | undefined;
        handlers.fetch({ request: { url, method }, respondWith: (p: Promise<unknown>) => (answer = p) });
        return answer;
      },
    };
  }
  return { stores, net, start };
}

describe('the list of files', () => {
  it('has the whole build, except the worker and the old font format', () => {
    expect(filesIn(dir).map((f) => f.url)).toEqual(['assets/font.woff2', 'assets/index-1.js', './']);
  });

  it('gives a changed build a new version, and an unchanged one the same', () => {
    const before = workerFor(filesIn(dir));
    expect(workerFor(filesIn(dir))).toBe(before);
    writeFileSync(join(dir, 'index.html'), 'changed');
    expect(workerFor(filesIn(dir))).not.toBe(before);
  });
});

describe('the service worker', () => {
  it('answers from the copy, whatever name the page is opened by', async () => {
    const worker = browser().start(workerFor(filesIn(dir)));
    await worker.install();
    for (const address of ['', 'index.html', '?source=home']) expect(await worker.get(HOME + address)).toBe(`copy of ${HOME}`);
    expect(await worker.get(`${HOME}assets/index-1.js`)).toBe(`copy of ${HOME}assets/index-1.js`);
  });

  it('leaves everything else alone', async () => {
    const worker = browser().start(workerFor(filesIn(dir)));
    await worker.install();
    expect(await worker.get(`${HOME}api/hello`)).toBeUndefined();
    expect(await worker.get('https://elsewhere.example.com/')).toBeUndefined();
    expect(await worker.get(HOME, 'POST')).toBeUndefined();
  });

  it('goes to the network if the browser has thrown the copy away', async () => {
    const { stores, start } = browser();
    const worker = start(workerFor(filesIn(dir)));
    await worker.install();
    stores.clear();
    expect(await worker.get(HOME)).toBe(`network ${HOME}`);
  });

  it('keeps the old version going until the new one takes over, and never touches other games', async () => {
    const { stores, start } = browser();
    stores.set('another-game-v1', new Map());
    const old = start(workerFor(filesIn(dir)));
    await old.install();
    await old.activate();
    writeFileSync(join(dir, 'index.html'), 'changed');
    const next = start(workerFor(filesIn(dir)));
    await next.install();
    expect(await old.get(HOME)).toBe(`copy of ${HOME}`);
    expect(next.skipped()).toBe(false);
    next.say('update');
    expect(next.skipped()).toBe(true);
    await next.activate();
    expect(stores.size).toBe(2);
    expect([...stores.keys()]).toContain('another-game-v1');
  });

  it('does not install half a copy', async () => {
    const { net, start } = browser();
    net.online = false;
    await expect(start(workerFor(filesIn(dir))).install()).rejects.toThrow('offline');
  });
});

describe('the manifest', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));

  it('names icons that exist at the size it says', () => {
    for (const { src, sizes } of manifest.icons) {
      const png = readFileSync(join('public', src));
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, src).toBe(sizes);
    }
  });

  it('has what browsers need before they offer to install', () => {
    const purposes = manifest.icons.map((i: { purpose: string; sizes: string }) => `${i.purpose} ${i.sizes}`);
    expect(purposes).toEqual(expect.arrayContaining(['any 192x192', 'any 512x512', 'maskable 512x512']));
    expect(manifest).toMatchObject({ start_url: './', scope: './', display: 'fullscreen' });
    expect(readFileSync('index.html', 'utf8')).toContain('rel="manifest"');
  });
});
