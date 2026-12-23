/** Turns many finished games into a report measured against the targets in DESIGN.md section 8. */
import type { Content, Seat } from '../engine';

export interface GameRecord {
  leaders: [string, string];
  /** Which computer player had each seat. */
  players: [string, string];
  first: Seat;
  winner: Seat | null;
  /** Both players' turns together. */
  turns: number;
  attrition: boolean;
  /** Cards each player had in hand after the opening swap and before the end of their turn `EARLY`, and all they played. */
  drawn: [string[], string[]];
  played: [string[], string[]];
}

/**
 * Only cards drawn in each player's first turns count. Later ones are drawn mostly in long games, and would look good
 * for no other reason than that their leader does well in long games.
 */
export const EARLY = 6;

const SEATS: Seat[] = [0, 1];

/** A share of games won. Draws count as half a win for each side. */
class Rate {
  games = 0;
  wins = 0;
  add(record: GameRecord, seat: Seat): void {
    this.games++;
    this.wins += record.winner === null ? 0.5 : record.winner === seat ? 1 : 0;
  }
  get share(): number {
    return this.games === 0 ? NaN : (100 * this.wins) / this.games;
  }
  /** Half the width of the range that holds the true share 19 times out of 20. */
  get margin(): number {
    const p = this.share / 100;
    return 196 * Math.sqrt((p * (1 - p)) / this.games);
  }
  toString(): string {
    return this.games === 0 ? 'none' : `${this.share.toFixed(1)}% ± ${this.margin.toFixed(1)}`;
  }
}

/** Whether a number is inside its target. "Unsure" when chance alone could put it on either side. */
function verdict(rate: Rate, low: number, high: number): string {
  const inside = rate.share >= low && rate.share <= high;
  const edge = Math.min(Math.abs(rate.share - low), Math.abs(rate.share - high));
  return `${inside ? 'on target' : 'off target'}${edge < rate.margin ? ', but too close to be sure' : ''}`;
}

const middle = (sorted: number[], at = 0.5): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * at))];

export function balanceReport(records: GameRecord[], content: Content, changes: string[] = []): string {
  const name = (leader: string) => content.leaders[leader].name.split(' ').at(-1)!;
  const levels = [...new Set(records.flatMap((r) => r.players))].sort();
  const table = (head: string[], rows: (string | number)[][]) => [head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`).join('\n');
  const parts = [`# Balance report\n\n${records.length} games between computer players: ${levels.join(' against ')}, with starter decks.`];
  if (changes.length > 0) parts.push(`Changed for this run: ${changes.join(', ')}.`);

  if (levels.length === 2) {
    const rate = new Rate();
    for (const r of records) rate.add(r, r.players[0] === levels[0] ? 0 : 1);
    parts.push(`**${levels[0]} beats ${levels[1]} in ${rate}** of games.`);
  }

  const pairings = new Map<string, Rate>();
  const overall = new Map<string, Rate>();
  for (const r of records) {
    if (r.leaders[0] === r.leaders[1]) continue;
    const [a] = [...r.leaders].sort();
    const seat = r.leaders[0] === a ? 0 : 1;
    const key = `${name(a)} against ${name(r.leaders[1 - seat])}`;
    if (!pairings.has(key)) pairings.set(key, new Rate());
    pairings.get(key)!.add(r, seat);
    for (const s of SEATS) {
      if (!overall.has(r.leaders[s])) overall.set(r.leaders[s], new Rate());
      overall.get(r.leaders[s])!.add(r, s);
    }
  }
  const first = new Rate();
  /** Two of the same leader: whoever goes first is all there is to compare. */
  const mirrors = new Map<string, Rate>();
  for (const r of records) {
    first.add(r, r.first);
    if (r.leaders[0] !== r.leaders[1]) continue;
    if (!mirrors.has(r.leaders[0])) mirrors.set(r.leaders[0], new Rate());
    mirrors.get(r.leaders[0])!.add(r, r.first);
  }
  // With more than two leaders a pairing may lean one way, as long as each leader comes out even over all of them.
  const [low, high] = pairings.size > 1 ? [40, 60] : [45, 55];
  const turns = records.map((r) => Math.ceil(r.turns / 2)).sort((a, b) => a - b);
  const attrition = (100 * records.filter((r) => r.attrition).length) / records.length;
  parts.push(
    `## Against the targets\n\n${table(
      ['What', 'Measured', 'Target', ''],
      [
        ...[...pairings].map(([key, rate]) => [key, rate, `${low}% to ${high}%`, verdict(rate, low, high)] as string[]),
        ...(pairings.size > 1 ? [...overall].map(([id, rate]) => [`${name(id)} overall`, rate, '45% to 55%', verdict(rate, 45, 55)] as string[]) : []),
        ['Going first', String(first), '47% to 53%', verdict(first, 47, 53)],
        ...[...mirrors].map(([id, rate]) => [`Going first, both ${name(id)}`, String(rate), '', '']),
        ['Turns each, middle game', middle(turns), '7 to 10', middle(turns) >= 7 && middle(turns) <= 10 ? 'on target' : 'off target'],
        ['Games that reach Attrition', `${attrition.toFixed(1)}%`, 'under 2%', attrition < 2 ? 'on target' : 'off target'],
      ],
    )}\n\nFour games in five last ${middle(turns, 0.1)} to ${middle(turns, 0.9)} turns each. Draws: ${records.filter((r) => r.winner === null).length}.`,
  );

  // Compared with games of the same leader in which the card came later or not at all, so a strong leader does not flatter it.
  const rows: { leader: string; card: string; with: Rate; without: Rate; played: Rate }[] = [];
  for (const leader of [...new Set(records.flatMap((r) => r.leaders))].sort()) {
    const sides = records.flatMap((r) => SEATS.filter((s) => r.leaders[s] === leader).map((seat) => ({ r, seat })));
    const all = [...new Set(sides.flatMap(({ r, seat }) => r.drawn[seat]))].filter((id) => content.cards[id].pool !== 'token');
    for (const card of all) {
      const row = { leader, card, with: new Rate(), without: new Rate(), played: new Rate() };
      for (const { r, seat } of sides) {
        (r.drawn[seat].includes(card) ? row.with : row.without).add(r, seat);
        if (r.drawn[seat].includes(card) && r.played[seat].includes(card)) row.played.add(r, seat);
      }
      rows.push(row);
    }
  }
  const gain = (row: (typeof rows)[number]) => row.with.share - row.without.share;
  rows.sort((a, b) => gain(b) - gain(a));
  parts.push(
    `## Cards\n\nHow much more often a leader wins when they have drawn the card within their first ${EARLY} turns, in percentage points. A card far from 0 is worth a look.\n\n${table(
      ['Card', 'Leader', 'Cost', 'Gain when drawn', 'Won when drawn', 'Won when played', 'Played if drawn'],
      rows.map((row) => [
        content.cards[row.card].name,
        name(row.leader),
        content.cards[row.card].cost,
        Number.isNaN(gain(row)) ? 'always drawn' : `${gain(row) >= 0 ? '+' : ''}${gain(row).toFixed(1)} ± ${Math.hypot(row.with.margin, row.without.margin).toFixed(1)}`,
        `${row.with.share.toFixed(0)}%`,
        row.played.games === 0 ? 'never' : `${row.played.share.toFixed(0)}%`,
        `${((100 * row.played.games) / row.with.games).toFixed(0)}%`,
      ]),
    )}`,
  );
  return parts.join('\n\n');
}
