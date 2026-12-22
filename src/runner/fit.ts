/** Finds the weights that best tell from a position who goes on to win. */

/** One position: the number of each measure that is not 0, going up, and how much of it there is. */
export interface Row {
  at: number[];
  x: number[];
  won: boolean;
}

/** Solves A x = b for a symmetric positive A. */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const L = A.map((row) => [...row]);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = L[i][j];
      for (let k = 0; k < j; k++) sum -= L[i][k] * L[j][k];
      L[i][j] = i === j ? Math.sqrt(sum) : sum / L[j][j];
    }
  }
  const y = [...b];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < i; k++) y[i] -= L[i][k] * y[k];
    y[i] /= L[i][i];
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let k = i + 1; k < n; k++) y[i] -= L[k][i] * y[k];
    y[i] /= L[i][i];
  }
  return y;
}

const chance = (row: Row, w: number[]): number => 1 / (1 + Math.exp(-row.at.reduce((sum, at, i) => sum + w[at] * row.x[i], 0)));

/**
 * The weights that best tell who won: logistic regression by Newton's method. `pull` says how strongly each weight is
 * drawn towards 0, which matters most where there is little to go on.
 */
export function fit(rows: Row[], pull: number[]): number[] {
  const size = pull.length;
  const squares = Array<number>(size).fill(0);
  for (const { at, x } of rows) at.forEach((a, i) => (squares[a] += x[i] * x[i]));
  const scale = squares.map((sum) => Math.sqrt(sum / rows.length) || 1);
  const scaled = rows.map((r) => ({ ...r, x: r.x.map((x, i) => x / scale[r.at[i]]) }));
  let w = Array<number>(size).fill(0);
  for (let round = 0; round < 8; round++) {
    const slope = w.map((x, i) => -pull[i] * x);
    const curve = pull.map((own, i) => pull.map((_, j) => (i === j ? own : 0)));
    for (const row of scaled) {
      const p = chance(row, w);
      const q = p * (1 - p);
      // This fills only the lower half, which is all that `solve` reads.
      row.at.forEach((a, i) => {
        slope[a] += (Number(row.won) - p) * row.x[i];
        const line = curve[a];
        for (let j = 0; j <= i; j++) line[row.at[j]] += q * row.x[i] * row.x[j];
      });
    }
    const change = solve(curve, slope);
    w = w.map((x, i) => x + change[i]);
  }
  return w.map((x, i) => x / scale[i]);
}

/** How often the weights are right about who wins, and how surprised they are on average (lower is better). */
export function test(rows: Row[], w: number[]): string {
  let right = 0;
  let surprise = 0;
  for (const row of rows) {
    const p = chance(row, w);
    right += Number(p > 0.5 === row.won);
    surprise -= Math.log(row.won ? p : 1 - p);
  }
  return `right about ${((100 * right) / rows.length).toFixed(1)}% of ${rows.length} turns, surprise ${(surprise / rows.length).toFixed(4)}`;
}
