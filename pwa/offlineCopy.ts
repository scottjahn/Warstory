/** Builds the service worker: the list of every file in the finished build, each with a fingerprint. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

export interface OfflineFile {
  url: string;
  integrity: string;
}

/** Not needed offline: the worker itself, and the older font format that no browser with service workers asks for. */
const LEFT_OUT = /^sw\.js$|\.woff$/;

export function filesIn(dir: string): OfflineFile[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1).replaceAll('\\', '/'))
    .filter((path) => !LEFT_OUT.test(path))
    .sort()
    .map((path) => ({
      // The page is stored as the folder's own address, because some servers redirect index.html to it.
      url: path === 'index.html' ? './' : path,
      integrity: `sha256-${createHash('sha256').update(readFileSync(join(dir, path))).digest('base64')}`,
    }));
}

export function workerFor(files: OfflineFile[]): string {
  const version = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 12);
  return readFileSync(new URL('./sw.js', import.meta.url), 'utf8')
    .replace('__FILES__', () => JSON.stringify(files, null, 2))
    .replace('__VERSION__', version);
}

export function offlineCopy(): Plugin {
  let dir = '';
  return {
    name: 'warstory-offline-copy',
    apply: 'build',
    configResolved(config) {
      dir = join(config.root, config.build.outDir);
    },
    closeBundle() {
      writeFileSync(join(dir, 'sw.js'), workerFor(filesIn(dir)));
    },
  };
}
