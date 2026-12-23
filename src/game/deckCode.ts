/**
 * A deck as a short code to send to somebody: `WS-` and then letters and digits. Inside are a version, the leader, the
 * cards by the numbers in `codeNumbers.json`, and a check that finds a mistyped or missing part.
 */
import { codeNumbers, type Deck } from '../content';

/** What a code holds. A code copied with its text around it brings its name too. */
export type SharedDeck = Omit<Deck, 'name'> & { leader: string; name?: string };

const VERSION = 1;
/** No I, L, O or U, which are easily taken for other letters and digits. Reading forgives the first three. */
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Two bytes that change when any part of the code does. About one wrong letter in 50,000 still gets past them. */
function check(bytes: number[]): number[] {
  let sum = 0x811c9dc5;
  for (const byte of bytes) sum = Math.imul(sum ^ byte, 0x01000193) >>> 0;
  return [(sum >>> 24) ^ (sum >>> 8 & 255), (sum >>> 16 & 255) ^ (sum & 255)];
}

/** Numbers of 128 and up take more than one byte, seven bits in each. */
const written = (n: number): number[] => (n < 128 ? [n] : [(n & 127) | 128, ...written(n >>> 7)]);

function toLetters(bytes: number[]): string {
  const bits = bytes.map((b) => b.toString(2).padStart(8, '0')).join('');
  return (bits.match(/.{1,5}/g) ?? []).map((five) => LETTERS[parseInt(five.padEnd(5, '0'), 2)]).join('');
}

function toBytes(letters: string): number[] {
  const bits = [...letters.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1')].map((c) => LETTERS.indexOf(c).toString(2).padStart(5, '0')).join('');
  return (bits.match(/.{8}/g) ?? []).map((eight) => parseInt(eight, 2));
}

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
  return `WS-${toLetters([...bytes, ...check(bytes)])}`;
}

/** What "Copy deck code" copies: the code, and enough around it to know what it is in a chat. */
export const deckText = (name: string, leader: string, cards: string[]): string => `Warstory deck "${name}": ${deckCode(leader, cards)}`;

/** Finds the code in whatever was pasted. The deck may still be one that cannot be played, such as an unfinished one. */
export function readDeckCode(text: string): { deck: SharedDeck } | { problem: string } {
  const [, name, letters] = /(?:Warstory deck "(.*)": *)?\bWS-([0-9A-Z]{7,400})/i.exec(text) ?? [];
  if (!letters) return { problem: 'There is no deck code in this. A code starts with "WS-".' };
  const all = /U/i.test(letters) ? [] : toBytes(letters);
  const bytes = all.slice(0, -2);
  if (bytes.length === 0 || check(bytes).join() !== all.slice(-2).join()) return { problem: 'Part of this code is missing or wrong. Copy it again, all of it.' };

  let at = 0;
  const next = (): number => {
    let n = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = bytes[at++] ?? 0;
      n += (byte & 127) * 2 ** shift;
      if (byte < 128) return n;
    }
  };
  const newer = { problem: 'This code comes from a newer version of Warstory. Update the game on this device first.' };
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
