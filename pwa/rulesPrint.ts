/** A fingerprint of everything the page and the server must agree on: the rules, the cards and the messages. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

const SRC = new URL('../src/', import.meta.url);
const files = (folder: string) => readdirSync(new URL(folder, SRC)).sort().map((name) => folder + name);

export function rulesPrint(): string {
  const print = createHash('sha256');
  for (const path of [...files('engine/'), 'content/cards.json', 'content/leaders.json', 'content/rules.json', 'game/online/protocol.ts']) {
    // The same on every computer, whatever ends its lines.
    print.update(path).update(readFileSync(new URL(path, SRC), 'utf8').replaceAll('\r\n', '\n'));
  }
  return print.digest('hex').slice(0, 12);
}
