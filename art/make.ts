/**
 * `npm run art`: draws the picture of every card and saves it in `public/art`. `npm run art -- t-34 ura` draws only those.
 * It needs a Chrome or Edge on this computer; `BROWSER` can say where.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';

const OUT = 'public/art';
const PLACES = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'];
const browser = PLACES.find((place) => place && existsSync(place));
if (!browser) throw new Error('No Chrome or Edge found. Set BROWSER to where it is.');
const only = process.argv.slice(2);

const pages = await createServer({ server: { port: 5190, hmr: false }, logLevel: 'error' });
await pages.listen();
const profile = mkdtempSync(join(tmpdir(), 'warstory-art-'));
const running = spawn(browser, ['--headless=new', '--remote-debugging-port=9390', '--no-first-run', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', `--user-data-dir=${profile}`, `http://localhost:${pages.config.server.port}/art/index.html#make`], { stdio: 'ignore' });
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
try {
  let address = '';
  for (let i = 0; i < 60 && !address; i++) {
    await wait(250);
    const tabs = (await fetch('http://127.0.0.1:9390/json').then((r) => r.json()).catch(() => [])) as { type: string; url: string; webSocketDebuggerUrl: string }[];
    address = tabs.find((tab) => tab.type === 'page' && tab.url.includes('/art/'))?.webSocketDebuggerUrl ?? '';
  }
  const socket = new WebSocket(address);
  await new Promise((done) => (socket.onopen = done));
  const asked = new Map<number, (answer: { result: { result: { value: unknown }; exceptionDetails?: { exception?: { description?: string } } } }) => void>();
  socket.onmessage = ({ data }) => {
    const answer = JSON.parse(String(data));
    asked.get(answer.id)?.(answer);
  };
  let count = 0;
  async function run<T>(expression: string): Promise<T> {
    const id = ++count;
    const { result } = await new Promise<Parameters<Parameters<typeof asked.set>[1]>[0]>((done) => {
      asked.set(id, done);
      socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
    return result.result.value as T;
  }
  for (let i = 0; i < 80 && !(await run<boolean>('typeof studio !== "undefined"')); i++) await wait(250);
  mkdirSync(OUT, { recursive: true });
  const names = only.length > 0 ? only : await run<string[]>('studio.names');
  let bytes = 0;
  for (const name of names) {
    const file = Buffer.from(await run<string>(`studio.drawCard(${JSON.stringify(name)}).then((c) => studio.fileOf(c))`), 'base64');
    writeFileSync(join(OUT, `${name}.webp`), file);
    bytes += file.length;
  }
  console.log(`${names.length} pictures, ${Math.round(bytes / 1024)} KB`);
  socket.close();
} finally {
  running.kill();
  await pages.close();
  await wait(500);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // The browser may still be closing it. It is in the temporary folder.
  }
}
