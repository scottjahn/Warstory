/**
 * A deck as a short code to send to somebody: `WS-` and then letters and digits. Inside are a version, the leader, the
 * cards by the numbers in `codeNumbers.json`, and a check that finds a mistyped or missing part.
 */
import { codeNumbers, type Deck } from '../content';
import { BROKEN, NEWER, sealed, unsealed } from './codeLetters';

/** What a code holds. A code copied with its text around it brings its name too. */
export type SharedDeck = Omit<Deck, 'name'> & { leader: string; name?: string };

const VERSION = 1;
/** Numbers of 128 and up take more than one byte, seven bits in each. */
const written = (n: number): number[] => (n < 128 ? [n] : [(n & 127) | 128, ...written(n >>> 7)]);

/** The code for a deck, finished or not. */
export function deckCode(leader: string, cards: string[]): string {
  const counts = new Map<number, number>();
  for (const id of cards) {
    const number = codeNumbers.cards.indexOf(id);
    if (number >= 0) counts.set(number, (counts.get(number) ?? 0) + 1);
  }
  const bytes = [VERSION, ...written(codeNumbers.leaders.indexOf(leader))];
  // First the cards there is one of, then the pairs, and so on, each list with its length in front.
  for (let copies = 1; copies <= Math.max(0, ...counts.values()); copies++) {
    const numbers = [...counts].filter(([, n]) => n === copies).map(([number]) => number).sort((a, b) => a - b);
    bytes.push(...written(numbers.length), ...numbers.flatMap(written));
  }
  return `WS-${sealed(bytes)}`;
}

/** What "Copy deck code" copies: the code, and enough around it to know what it is in a chat. */
export const deckText = (name: string, leader: string, cards: string[]): string => `Warstory deck "${name}": ${deckCode(leader, cards)}`;

/** Finds the code in whatever was pasted. The deck may still be one that cannot be played, such as an unfinished one. */
export function readDeckCode(text: string): { deck: SharedDeck } | { problem: string } {
  const [, name, letters] = /(?:Warstory deck "(.*)": *)?\bWS-([0-9A-Z]{7,400})/i.exec(text) ?? [];
  if (!letters) return { problem: 'There is no deck code in this. A code starts with "WS-".' };
  const bytes = unsealed(letters);
  if (!bytes) return { problem: BROKEN };

  let at = 0;
  const next = (): number => {
    let n = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = bytes[at++] ?? 0;
      n += (byte & 127) * 2 ** shift;
      if (byte < 128) return n;
    }
  };
  const newer = { problem: NEWER };
  if (next() !== VERSION) return newer;
  const leader = codeNumbers.leaders[next()];
  if (!leader) return newer;
  const cards: string[] = [];
  for (let copies = 1; at < bytes.length; copies++) {
    for (let left = next(); left > 0 && at < bytes.length; left--) {
      const card = codeNumbers.cards[next()];
      if (!card) return newer;
      cards.push(...Array<string>(copies).fill(card));
    }
  }
  return { deck: { leader, cards, ...(name ? { name } : {}) } };
}
