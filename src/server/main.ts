/**
 * The game server. `npm run build` and `npm run build:server`, then `npm run serve`. Settings come from the environment;
 * see server/README.md.
 */
import { version } from '../../package.json';
import { content } from '../content';
import { BUILD } from '../game/online/build';
import { createApp } from './app';
import { Lobby } from './lobby';
import { diskStore } from './store';

const { env } = process;
const log = (message: string) => console.log(`${new Date().toISOString().slice(0, 19)} ${message}`);

/** A setting that is a number above 0. A typing mistake stops the server at once instead of causing trouble later. */
function numberFrom(name: string, usual: number): number {
  const value = Number(env[name] || usual);
  if (!(value > 0)) throw new Error(`${name} must be a number above 0, not "${env[name]}"`);
  return value;
}

const port = numberFrom('PORT', 8080);
const lobby = new Lobby({
  content,
  store: diskStore(env.DATA_DIR || 'data', content, log),
  build: BUILD,
  version,
  createKey: env.CREATE_KEY || undefined,
  maxRooms: numberFrom('MAX_ROOMS', 50),
  turnSeconds: numberFrom('TURN_SECONDS', 90),
  log,
});
const app = createApp({ lobby, pages: env.PAGES_DIR || 'dist', version });
app.listen(port, () => log(`Warstory ${version} (rules ${BUILD}) on port ${port}, ${lobby.count().playing} games carried on`));

// Every match is already on disk, so there is nothing to finish.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    lobby.close();
    app.close();
    setTimeout(() => process.exit(0), 200);
  });
}
