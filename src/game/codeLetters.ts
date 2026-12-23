/** Bytes as letters and digits that people can send each other, with a check that finds a mistyped or missing part. */
/** No I, L, O or U, which are easily taken for other letters and digits. Reading forgives the first three. */
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Two bytes that change when any part of the code does. About one wrong letter in 50,000 still gets past them. */
function check(bytes: number[]): number[] {
  let sum = 0x811c9dc5;
  for (const byte of bytes) sum = Math.imul(sum ^ byte, 0x01000193) >>> 0;
  return [(sum >>> 24) ^ (sum >>> 8 & 255), (sum >>> 16 & 255) ^ (sum & 255)];
}

function toLetters(bytes: number[]): string {
  const bits = bytes.map((b) => b.toString(2).padStart(8, '0')).join('');
  return (bits.match(/.{1,5}/g) ?? []).map((five) => LETTERS[parseInt(five.padEnd(5, '0'), 2)]).join('');
}

function toBytes(letters: string): number[] {
  const bits = [...letters.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1')].map((c) => LETTERS.indexOf(c).toString(2).padStart(5, '0')).join('');
  return (bits.match(/.{8}/g) ?? []).map((eight) => parseInt(eight, 2));
}

/** The letters for some bytes and their check. */
export const sealed = (bytes: number[]): string => toLetters([...bytes, ...check(bytes)]);

/** The bytes again, or null if the check does not fit. */
export function unsealed(letters: string): number[] | null {
  const all = /U/i.test(letters) ? [] : toBytes(letters);
  const bytes = all.slice(0, -2);
  return bytes.length > 0 && check(bytes).join() === all.slice(-2).join() ? bytes : null;
}

/** What is said about a code that cannot be read. */
export const BROKEN = 'Part of this code is missing or wrong. Copy it again, all of it.';
export const NEWER = 'This code comes from a newer version of Warstory. Update the game on this device first.';
