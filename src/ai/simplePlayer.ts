import { apply, imagine, isSuppressed, legalCommands, nextInt, unitStats, UNKNOWN, viewFor, type Command, type Content, type PlayerView, type RngState, type Unit } from '../engine';

const HAND_CARD = 1.5;

/** What a unit is worth in the long run, so anything it has for this turn only does not count. */
function unitWorth(unit: Unit, row: Unit[], turn: number, content: Content): number {
  const { strength, toughness, maxToughness, keywords } = unitStats({ ...unit, buffs: unit.buffs.filter((b) => b.lasts === 'forGood') }, row, content);
  // Missing its next attack costs a unit about half of what its Strength is worth.
  return strength * (isSuppressed(unit, turn) ? 0.6 : 1.2) + (toughness + maxToughness) / 2 + keywords.length * 0.5;
}

/** The first points of life lost matter least and the last ones most. */
const lifeWorth = (life: number): number => 4 * Math.sqrt(Math.max(0, life));

/** How good a position looks to the player whose view it is. */
function judge(view: PlayerView, content: Content): number {
  if (view.result) return view.result.winner === view.seat ? 1e6 : view.result.winner === 'draw' ? -1e5 : -1e6;
  const units = (list: Unit[]) => list.reduce((sum, u) => sum + unitWorth(u, list, view.turn, content), 0);
  return units(view.you.units) - units(view.opponent.units) + lifeWorth(view.you.life) - lifeWorth(view.opponent.life) + view.you.handCount * HAND_CARD;
}

function after(view: PlayerView, command: Command, content: Content): PlayerView {
  const step = apply(imagine(view), view.seat, command, content);
  if ('error' in step) throw new Error(step.error.message);
  const next = viewFor(step.state, view.seat);
  // A card it has just drawn counts, but it cannot plan with a card it has not seen.
  return { ...next, you: { ...next.you, hand: next.you.hand.filter((c) => c.card !== UNKNOWN) } };
}

/** Everything worth trying. Ending the turn is what is left when nothing here helps. */
const actions = (view: PlayerView, content: Content): Command[] => legalCommands(view, content).filter((c) => c.type !== 'endTurn');

/**
 * Takes whichever action looks best right now, looking one action past it so that it sees the point of extra Supply or a
 * bonus before an attack. It does not think about the opponent's reply. A real opponent arrives in milestone 4.
 */
export function simpleCommand(view: PlayerView, content: Content, rng: RngState): Command {
  if (view.phase === 'swap') {
    return { type: 'swap', cards: view.you.hand.filter((c) => content.cards[c.card].cost > 3).map((c) => c.id) };
  }
  let best: Command[] = [{ type: 'endTurn' }];
  let bestScore = judge(view, content) + 0.01;
  for (const command of actions(view, content)) {
    const next = after(view, command, content);
    let score = judge(next, content);
    if (next.phase === 'main') {
      // Slightly less for a gain that needs a second action, so the direct way is taken when both lead to the same place.
      for (const follow of actions(next, content)) score = Math.max(score, judge(after(next, follow, content), content) - 0.05);
    }
    if (score > bestScore + 1e-9) {
      best = [command];
      bestScore = score;
    } else if (Math.abs(score - bestScore) <= 1e-9) {
      best.push(command);
    }
  }
  return best[nextInt(rng, 0, best.length - 1)];
}
