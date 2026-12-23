/**
 * The computer player. It thinks through its whole turn, action after action, on a game made up from what it can see, and
 * then makes the first move of the best turn it found. Counting steps instead of time keeps it the same on every device.
 */
import { apply, canUse, copiesAllowed, imagine, legalCommands, nextInt, otherSeat, seedRng, shuffle, UNKNOWN, viewFor, type Command, type Content, type GameState, type PlayerView, type RngState, type Seat, type Unit } from '../engine';
import { judge, WEIGHTS, type Weights } from './judge';

export type Level = 'easy' | 'normal' | 'hard';
export const LEVELS: Level[] = ['easy', 'normal', 'hard'];

interface Plan {
  state: GameState;
  /** The first command of the turn that leads here, or null for doing nothing. */
  first: Command | null;
  /** How things look if the turn ends here, with everything that happens at the end of a turn. */
  score: number;
  /** Chance or an unknown card has decided something, so nothing after this can be planned. */
  closed: boolean;
}

/** The same position reached in another order. Where units stand and what they are called makes no difference. */
function keyOf(state: GameState, seat: Seat): string {
  const unit = (u: Unit) => `${u.card},${u.damage},${u.attackedOn},${u.deployedOn},${u.suppressedOn},${u.lost.join('')},${u.buffs.map((b) => `${b.strength}/${b.toughness}${b.keywords.join('')}${b.lasts}`).sort().join('+')}`;
  const you = state.players[seat];
  const them = state.players[otherSeat(seat)];
  return [you.life, you.supply, you.maxSupply, you.directiveUsed, you.discounts.map((d) => `${d.type}${d.amount}`).sort().join(), you.hand.map((c) => `${c.card}${c.discount ?? ''}`).sort().join(), you.units.map(unit).sort().join(';'), them.life, them.units.map(unit).sort().join(';')].join('|');
}

/** Everything a player could do in a made-up game, apart from ending the turn. Unknown cards cannot be planned with. */
function options(state: GameState, seat: Seat, content: Content): Command[] {
  const view = viewFor(state, seat);
  const hand = view.you.hand.filter((c) => c.card !== UNKNOWN);
  return legalCommands(hand.length === view.you.hand.length ? view : { ...view, you: { ...view.you, hand } }, content).filter((c) => c.type !== 'endTurn');
}

function step(state: GameState, seat: Seat, command: Command, content: Content) {
  const next = apply(state, seat, command, content);
  if ('error' in next) throw new Error(next.error.message);
  return next;
}

/** What ending the turn here would come to. */
function judgeEnd(state: GameState, seat: Seat, w: Weights, content: Content): number {
  return judge(state.phase === 'over' ? state : step(state, seat, { type: 'endTurn' }, content).state, seat, w, content);
}

/** Other dice for the same position, to see how an effect that chance decides turns out on average. */
const DICE: RngState[] = [seedRng(11), seedRng(22), seedRng(33)];

/** Actions tried at each point of a turn before it settles for what it has. */
const MOST_STEPS = 200;

/**
 * Every turn worth considering, best first, or only the first win it finds: a beam search that keeps the `width` most promising positions after each
 * action. `goal` says how promising a position is; the plan's own score is always how things look if the turn ends there.
 */
function turns(start: GameState, seat: Seat, w: Weights, width: number, content: Content, { goal, longest = Infinity }: { goal?: (state: GameState) => number; longest?: number } = {}): Plan[] {
  const doNothing: Plan = { state: start, first: null, score: judgeEnd(start, seat, w, content), closed: false };
  const found = [doNothing];
  const seen = new Set([keyOf(start, seat)]);
  let front = [doNothing];
  for (let depth = 0; front.length > 0 && depth < longest; depth++) {
    const reached: Plan[] = [];
    let steps = 0;
    for (const plan of front) {
      if (plan.closed) continue;
      // The best ones come first, so a crowded board costs the least promising ones and not the player's patience.
      if (steps >= MOST_STEPS) break;
      for (const command of options(plan.state, seat, content)) {
        steps++;
        const { state, events } = step(plan.state, seat, command, content);
        const chance = events.some((e) => e.type === 'pickedAtRandom');
        const key = keyOf(state, seat);
        if (!chance && seen.has(key)) continue;
        seen.add(key);
        let score = judgeEnd(state, seat, w, content);
        if (chance) {
          for (const rng of DICE) score += judgeEnd(step({ ...plan.state, rng }, seat, command, content).state, seat, w, content);
          score /= DICE.length + 1;
        }
        // What a drawn card turns out to be may change the plan, so draw it sooner rather than later.
        if (events.some((e) => e.type === 'cardDrawn')) score += 0.03 / (depth + 1);
        const next: Plan = { state, first: plan.first ?? command, score, closed: chance || state.phase === 'over' };
        if (state.result?.winner === seat) return [next];
        reached.push(next);
      }
    }
    const promise = goal ? new Map(reached.map((p) => [p, goal(p.state)])) : null;
    reached.sort((a, b) => (promise ? promise.get(b)! - promise.get(a)! : b.score - a.score));
    front = reached.slice(0, width);
    found.push(...front);
  }
  return found.sort((a, b) => b.score - a.score);
}

/** Looks only for a way to win this turn, if there could be one. */
function winNow(start: GameState, seat: Seat, w: Weights, content: Content): Plan | null {
  const them = start.players[otherSeat(seat)];
  const { units, hand, supply } = start.players[seat];
  const strength = units.reduce((sum, u) => sum + strengthOf(u, content), 0);
  const rallied = units.length * hand.reduce((sum, c) => sum + rallyOf(c.card, content), 0);
  if (strength + rallied + 2 * supply < them.life) return null;
  // Get past every unit with Guard, then hit the leader as hard as possible.
  const goal = (state: GameState) => {
    const { life, units } = state.players[otherSeat(seat)];
    return -life - 3 * units.filter((u) => content.cards[u.card].kind === 'unit').length + state.players[seat].supply * 0.1;
  };
  const [best] = turns(start, seat, w, 10, content, { goal });
  return best.state.result?.winner === seat ? best : null;
}
const strengthOf = (unit: Unit, content: Content): number => {
  const card = content.cards[unit.card];
  return (card.kind === 'unit' ? card.strength : 0) + unit.buffs.reduce((sum, b) => sum + b.strength, 0);
};

/** Strength a card gives to every unit, which can be far more than its price suggests. */
function rallyOf(id: string, content: Content): number {
  const card = content.cards[id];
  if (card?.kind !== 'operation') return 0;
  return card.play.effects.reduce((sum, e) => sum + (e.do === 'buff' && typeof e.to === 'object' && 'all' in e.to ? e.strength ?? 0 : 0), 0);
}

/**
 * Cards the opponent could be holding and about to draw: cards of their leader, no more copies than a deck allows. Made
 * once for a whole decision, because two turns can only be compared if they face the same cards.
 */
function guessCards(state: GameState, seat: Seat, rng: RngState, content: Content): string[] {
  const player = state.players[seat];
  const pool = Object.values(content.cards)
    .filter((c) => canUse(player.leader, c))
    .flatMap((c) => Array<string>(Math.max(0, copiesAllowed(c, content) - player.units.filter((u) => u.card === c.id).length)).fill(c.id));
  shuffle(rng, pool);
  return pool;
}

/** Puts guessed cards where the unknown ones are: the hand first, then the next few to be drawn. */
function dealGuess(state: GameState, seat: Seat, guess: string[]): GameState {
  const player = state.players[seat];
  const held = player.hand.length;
  const dealt = { ...player, hand: player.hand.map((c, i) => (c.card === UNKNOWN ? { ...c, card: guess[i] ?? UNKNOWN } : c)), deck: player.deck.map((_, i) => guess[held + i] ?? UNKNOWN) };
  return { ...state, players: seat === 0 ? [dealt, state.players[1]] : [state.players[0], dealt] };
}

/** What losing to a guessed hand counts as: as bad as `judge` ever finds a position that is not over. */
const LOST = 8;

/** How a finished turn looks once the opponent has answered it as well as they can. */
function afterReply(plan: Plan, seat: Seat, w: Weights, guesses: string[][], width: number, content: Content): number {
  if (plan.state.phase === 'over') return plan.score;
  const them = otherSeat(seat);
  let sum = 0;
  for (const guess of guesses) {
    const theirs = step(dealGuess(plan.state, them, guess), seat, { type: 'endTurn' }, content).state;
    if (theirs.phase === 'over') {
      sum += judge(theirs, seat, w, content);
      continue;
    }
    const [reply] = turns(theirs, them, w, width, content);
    const answered = reply.state.phase === 'over' ? reply.state : step(reply.state, them, { type: 'endTurn' }, content).state;
    // Losing to a hand that is only a guess is bad, but not certain.
    sum += answered.result ? (answered.result.winner === seat ? LOST : -LOST) : judge(answered, seat, w, content);
  }
  return sum / guesses.length;
}
export interface Thinking {
  /** Positions kept after each action. */
  width: number;
  /**
   * How many of its best turns it tries against a reply, the hands it guesses, how hard it thinks for the opponent, and
   * how much what it finds counts against its first impression, from 0 to 1.
   */
  replies?: { turns: number; guesses: number; width: number; trust: number };
  /** How often it does the first thing that comes to mind instead of the best, in percent. */
  slips?: number;
}

/**
 * Measured over thousands of games with the starter decks (December 2026): Easy beats the milestone 2 player about 1 time
 * in 8, Normal about half the time and Hard about 7 times in 10. Thinking harder than Hard gains almost nothing, because
 * the cards drawn decide the rest.
 */
export const THINKING: Record<Level, Thinking> = {
  easy: { width: 1, slips: 60 },
  normal: { width: 3 },
  hard: { width: 16, replies: { turns: 6, guesses: 2, width: 1, trust: 0.5 } },
};

export function planCommand(view: PlayerView, content: Content, rng: RngState, thinking: Thinking, w: Weights = WEIGHTS): Command {
  if (view.phase === 'swap') return { type: 'swap', cards: view.you.hand.filter((c) => content.cards[c.card].cost > w.keep).map((c) => c.id) };
  const { seat } = view;
  const start = imagine(view);
  const plans = turns(start, seat, w, thinking.width, content);
  let best = plans[0];
  if (thinking.slips) {
    if (nextInt(rng, 1, 100) > thinking.slips) return best.first ?? { type: 'endTurn' };
    // Any single action that looks better than doing nothing, without a thought for the rest of the turn.
    const actions = turns(start, seat, w, Infinity, content, { longest: 1 });
    const nothing = actions.findIndex((p) => p.first === null);
    const tempting = nothing < 0 ? actions : actions.slice(0, nothing);
    return tempting.length > 0 ? tempting[nextInt(rng, 0, tempting.length - 1)].first! : { type: 'endTurn' };
  }
  if (best.state.result?.winner !== seat) best = winNow(start, seat, w, content) ?? best;
  if (thinking.replies && best.state.result?.winner !== seat) {
    const { guesses: count, width, turns: candidates, trust } = thinking.replies;
    const guesses = Array.from({ length: count }, () => guessCards(start, otherSeat(seat), rng, content));
    let bestScore = -Infinity;
    for (const plan of plans.slice(0, candidates)) {
      const score = (1 - trust) * plan.score + trust * afterReply(plan, seat, w, guesses, width, content);
      if (score > bestScore) [best, bestScore] = [plan, score];
    }
  }
  return best.first ?? { type: 'endTurn' };
}

/** The player for each level of difficulty, in the shape the battle and the runner expect. */
export const computerPlayer = (level: Level) => (view: PlayerView, content: Content, rng: RngState): Command => planCommand(view, content, rng, THINKING[level]);
