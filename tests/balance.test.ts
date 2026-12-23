/** The balance report, from games made up so the right numbers are known. */
import { describe, expect, it } from 'vitest';
import { content } from '../src/content';
import { balanceReport, type GameRecord } from '../src/runner/balanceReport';
import { withChange } from '../src/runner/change';

const game = (extra: Partial<GameRecord>): GameRecord => ({ leaders: ['churchill', 'rommel'], players: ['normal', 'normal'], first: 0, winner: 0, turns: 16, attrition: false, drawn: [[], []], played: [[], []], ...extra });
const many = (n: number, extra: Partial<GameRecord>) => Array.from({ length: n }, () => game(extra));
const line = (report: string, start: string) => report.split('\n').find((l) => l.startsWith(`| ${start}`));

describe('the balance report', () => {
  it('counts wins for the leader, whichever seat they had, and leaves out mirror matches', () => {
    const report = balanceReport([...many(500, { winner: 0 }), ...many(250, { leaders: ['rommel', 'churchill'], winner: 0 }), ...many(250, { leaders: ['rommel', 'churchill'], winner: null }), ...many(400, { leaders: ['rommel', 'rommel'], winner: 1 })], content);
    // 500 wins and 250 draws out of 1000.
    expect(line(report, 'Churchill against Rommel')).toBe('| Churchill against Rommel | 62.5% ± 3.0 | 45% to 55% | off target |');
    expect(report).toContain('Draws: 250.');
    expect(report).not.toContain('Rommel against Rommel');
  });

  it('lets a pairing lean one way when there are more than two leaders, but not a leader', () => {
    const report = balanceReport([...many(1160, { winner: 0 }), ...many(840, { winner: 1 }), ...many(2000, { leaders: ['churchill', 'zhukov'], winner: 0 })], content);
    expect(line(report, 'Churchill against Rommel')).toBe('| Churchill against Rommel | 58.0% ± 2.2 | 40% to 60% | on target, but too close to be sure |');
    expect(line(report, 'Churchill overall')).toContain('| 79.0% ± 1.3 | 45% to 55% | off target |');
  });

  it('shows what going first is worth when both have the same leader', () => {
    const report = balanceReport([...many(300, { leaders: ['rommel', 'rommel'], first: 1, winner: 1 }), ...many(100, { leaders: ['rommel', 'rommel'], first: 1, winner: 0 })], content);
    expect(line(report, 'Going first, both Rommel')).toContain('| 75.0% ± 4.2 |');
  });

  it('judges going first, length and Attrition', () => {
    const report = balanceReport([...many(600, { first: 1, winner: 1, turns: 15 }), ...many(570, { first: 1, winner: 0, turns: 30 }), ...many(30, { first: 0, winner: 1, turns: 40, attrition: true })], content);
    expect(line(report, 'Going first')).toBe('| Going first | 50.0% ± 2.8 | 47% to 53% | on target |');
    expect(line(report, 'Turns each')).toBe('| Turns each, middle game | 15 | 7 to 10 | off target |');
    expect(line(report, 'Games that reach')).toBe('| Games that reach Attrition | 2.5% | under 2% | off target |');
    expect(report).toContain('last 8 to 15 turns each');
  });

  it('compares two players', () => {
    const report = balanceReport([...many(150, { players: ['hard', 'normal'], winner: 0 }), ...many(50, { players: ['normal', 'hard'], winner: 0 })], content);
    expect(report).toContain('**hard beats normal in 75.0% ± 6.0**');
  });

  it('compares each card with the same leader not drawing it', () => {
    const report = balanceReport(
      [...many(80, { winner: 0, drawn: [['light-tank'], []], played: [['light-tank'], []] }), ...many(20, { winner: 1, drawn: [['light-tank'], []] }), ...many(50, { winner: 0 }), ...many(50, { winner: 1 })],
      content,
    );
    expect(line(report, 'Light Tank')).toMatch(/^\| Light Tank \| Churchill \| \d \| \+30\.0 ± 12\.6 \| 80% \| 100% \| 80% \|$/);
  });
});

describe('trying a change', () => {
  it('changes one number and leaves the real content alone', () => {
    const life = content.rules.startingLife;
    expect(withChange(content, 'rules.startingLife=25').rules.startingLife).toBe(25);
    expect(withChange(content, 'cards.light-tank.cost=9').cards['light-tank'].cost).toBe(9);
    expect(content.rules.startingLife).toBe(life);
  });

  it('refuses a name that does not exist', () => {
    for (const bad of ['rules.life=25', 'cards.nothing.cost=1', 'rules.startingLife']) expect(() => withChange(content, bad), bad).toThrow('there is no such number');
  });
});
