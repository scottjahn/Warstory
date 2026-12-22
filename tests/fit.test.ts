import { describe, expect, it } from 'vitest';
import { nextInt, seedRng } from '../src/engine';
import { fit, test, type Row } from '../src/runner/fit';

describe('learning from who won', () => {
  const truth = [0.8, -0.5, 0, 1.5];
  const rng = seedRng(1);
  const rows: Row[] = Array.from({ length: 20_000 }, () => {
    const all = truth.map(() => nextInt(rng, 0, 1) * nextInt(rng, 1, 3) * (nextInt(rng, 0, 1) * 2 - 1));
    const at = all.flatMap((x, i) => (x === 0 ? [] : [i]));
    const odds = all.reduce((sum, x, i) => sum + x * truth[i], 0);
    return { at, x: at.map((i) => all[i]), won: nextInt(rng, 0, 9999) / 10_000 < 1 / (1 + Math.exp(-odds)) };
  });

  it('finds the weights that decided it', () => {
    fit(rows, [1, 1, 1, 1]).forEach((w, i) => expect(w).toBeCloseTo(truth[i], 1));
  });

  it('draws a weight towards 0 when told to', () => {
    const w = fit(rows, [1, 1, 1, 1e6]);
    expect(Math.abs(w[3])).toBeLessThan(0.1);
  });

  it('says how good weights are', () => {
    expect(test(rows, truth)).toMatch(/^right about 80\.\d% of 20000 turns, surprise 0\.\d{4}$/);
    expect(test(rows, [0, 0, 0, 0])).toContain('surprise 0.6931');
  });
});
