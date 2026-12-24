/**
 * The first battle of a new player. It is an ordinary game with a chosen deal: at first only the move a lesson is about can be
 * made and the enemy follows a script, and then both sides are on their own. It has no React in it.
 */
import { apply, attackBar, createGame, legalCommands, type Command, type Content, type GameState, type PlayerView, type TargetId } from '../engine';
import { openBattle, type Battle, type BattleOptions } from './battle';
import { opponentAt, type Opponent } from './opponent';
import type { Storage } from './saves';

/** Something on the screen that a lesson is about. Cards and units go by the card's id; `ready` is a unit that can do what is asked. */
export type Spot = 'supply' | 'endTurn' | 'directive' | 'play' | 'enemyLeader' | 'ready' | { card: string } | { unit: string };

export interface Lesson {
  title: string;
  text: string;
  spot: Spot;
  /** The moves it asks for. Left out where there is only something to read. */
  move?: (command: Command, view: PlayerView) => boolean;
  /** What to do once the card or unit has been picked up. */
  then?: { text: string; spot: Spot };
  /** The lesson goes on as long as its moves can be made, not only for one of them. */
  repeats?: true;
}

/** Tells a battle screen what to teach and what is allowed meanwhile. */
export interface Guide {
  subscribe(listener: () => void): () => void;
  /** The lesson now, or null once the player is on their own. */
  getSnapshot(): Lesson | null;
  allows(command: Command): boolean;
  /** Goes on from a lesson that is only read. */
  next(): void;
}

const held = (view: PlayerView, id: string) => view.you.hand.find((c) => c.id === id)?.card;
const unitIn = (view: PlayerView, id: TargetId | undefined) => [...view.you.units, ...view.opponent.units].find((u) => u.id === id)?.card;
const plays = (card: string, target?: string) => (c: Command, view: PlayerView) => c.type === 'play' && held(view, c.card) === card && unitIn(view, c.target) === target;
const endsTurn = (c: Command) => c.type === 'endTurn';

export const LESSONS: Lesson[] = [
  { title: 'You lead Churchill', text: "Rommel's life is up here, and yours is at the bottom. Bring his down to 0 before he does it to you.", spot: 'enemyLeader' },
  { title: 'Supply', text: 'These crates pay for your cards. They fill up each turn, and there is one more every time.', spot: 'supply' },
  {
    title: 'Send out a unit',
    text: 'The number on a card is its cost. You have 1 Supply, so tap your Rifle Squad.',
    spot: { card: 'rifle-squad' },
    move: plays('rifle-squad'),
    then: { text: 'Tap Play, or drag it to the board.', spot: 'play' },
  },
  { title: 'Strength and Toughness', text: 'Green is Strength, the damage it does. Red is Toughness, the damage it can take before it is gone.', spot: { unit: 'rifle-squad' } },
  { title: 'End your turn', text: 'A new unit cannot attack in the turn it arrives. There is nothing left to do, so tap End turn.', spot: 'endTurn', move: endsTurn },
  {
    title: 'Attack',
    text: 'The Scout has Blitz, so it hit you at once. Now your squad is ready to answer: tap it.',
    spot: { unit: 'rifle-squad' },
    move: (c, view) => c.type === 'attack' && unitIn(view, c.unit) === 'rifle-squad' && unitIn(view, c.target) === 'motorcycle-scout',
    then: { text: 'The red sign says what will happen. Tap the Scout.', spot: { unit: 'motorcycle-scout' } },
  },
  {
    title: 'Deploy',
    text: 'The Scout hit back, and damage stays. A Field Medic can help as it arrives: tap the card.',
    spot: { card: 'field-medic' },
    move: plays('field-medic', 'rifle-squad'),
    then: { text: 'Tap your Rifle Squad.', spot: { unit: 'rifle-squad' } },
  },
  { title: 'End your turn', text: 'Your Supply is spent. What you do not use is lost, but next turn you will have 3.', spot: 'endTurn', move: endsTurn },
  { title: 'Guard', text: 'The shield means Guard. While this Machine-Gun Nest stands, you cannot attack Rommel or anyone else.', spot: { unit: 'machine-gun-nest' } },
  {
    title: 'Operations',
    text: 'These cards act once and are gone. Tap Air Strike to clear the way.',
    spot: { card: 'air-strike' },
    move: plays('air-strike', 'machine-gun-nest'),
    then: { text: 'Now tap the Machine-Gun Nest.', spot: { unit: 'machine-gun-nest' } },
  },
  {
    title: 'Attack Rommel',
    text: 'The way is clear. Each unit can attack once a turn: tap one, then tap Rommel. Use them both.',
    spot: 'ready',
    move: (c) => c.type === 'attack' && c.target === 'leader1',
    then: { text: 'Now tap Rommel, at the top.', spot: 'enemyLeader' },
    repeats: true,
  },
  { title: 'End your turn', text: 'Well done. The cards in your hand cost more than you have left, so they have to wait.', spot: 'endTurn', move: endsTurn },
  {
    title: 'Your Directive',
    text: "Every leader has one, for 2 Supply, once a turn. That Panzer hits hard, so tap Never Surrender.",
    spot: 'directive',
    move: (c, view) => c.type === 'directive' && unitIn(view, c.target) === 'rifle-squad',
    then: { text: 'Tap your Rifle Squad. The Panzer will have to attack it first.', spot: { unit: 'rifle-squad' } },
  },
  { title: 'Look things up', text: 'Hold your finger or the mouse on any card or unit to read all of it, with every keyword explained.', spot: { unit: 'panzer-iii' } },
  { title: 'Now it is up to you', text: 'Whatever has a yellow edge can be used. Clear the way, keep your units alive, and beat Rommel.', spot: 'enemyLeader' },
];

/** What Rommel plays in each turn of the lessons. Whatever can attack goes for Churchill. */
const SCRIPT: Record<number, string> = { 2: 'motorcycle-scout', 4: 'machine-gun-nest', 6: 'panzer-iii' };
export const scripted = (then: Opponent): Opponent => (view, content, rng) => {
  const card = SCRIPT[view.turn];
  if (!card) return then(view, content, rng);
  const wanted = view.you.hand.find((c) => c.card === card);
  if (wanted) return { type: 'play', card: wanted.id };
  const ready = view.you.units.find((u) => !attackBar(u, view, content));
  return ready ? { type: 'attack', unit: ready.id, target: 'leader0' } : { type: 'endTurn' };
};

/** Cards in the order in which they are drawn, after the ones held from the start. */
const YOURS = {
  hand: ['rifle-squad', 'field-medic', 'air-strike'],
  deck: ['medium-tank', 'spitfire-squadron', 'desert-rats', 'commandos', 'lancaster-bomber', 'matilda-ii', 'strafing-run', 'veteran-infantry', 'destroyer', 'artillery-barrage', 'light-tank', 'hms-warspite', 'medium-bomber', 'direct-hit', 'cruiser', 'home-guard', 'heavy-tank', 'spitfire-squadron', 'air-strike', 'desert-rats'],
};
/** Rommel has less life than usual and nothing big, so that a first game can be won. */
const ROMMELS = {
  hand: ['motorcycle-scout', 'machine-gun-nest', 'panzer-iii'],
  deck: ['rifle-squad', 'armored-car', 'veteran-infantry', 'light-tank', 'rifle-squad', 'field-gun', 'fighter-patrol', 'machine-gun-nest', 'veteran-infantry', 'panzergrenadiers', 'armored-car', 'rifle-squad', 'field-gun', 'light-tank', 'veteran-infantry', 'motorcycle-scout', 'panzergrenadiers', 'armored-car', 'rifle-squad', 'light-tank'],
};
const ROMMELS_LIFE = 12;

/** The deal: Churchill to move, in his first turn. */
export function tutorialGame(content: Content): GameState {
  const sides = [YOURS, ROMMELS].map(({ hand, deck }) => [...hand, ...deck]);
  const { state } = createGame(
    {
      seed: 1,
      players: [{ leader: 'churchill', deck: sides[0] }, { leader: 'rommel', deck: sides[1] }],
      special: { first: 0, sides: [{ anyDeck: true }, { anyDeck: true, life: ROMMELS_LIFE }] },
    },
    content,
  );
  [YOURS, ROMMELS].forEach(({ hand, deck }, seat) => {
    const player = state.players[seat];
    player.hand = hand.map((card, i) => ({ id: `c${i + 1}`, card }));
    player.nextCard = hand.length + 1;
    player.deck = [...deck].reverse();
  });
  return ([0, 1] as const).reduce((before, seat) => {
    const step = apply(before, seat, { type: 'swap', cards: [] }, content);
    if ('error' in step) throw new Error(step.error.message);
    return step.state;
  }, state);
}

/** A battle with lessons. Nothing of it is saved, so a battle in progress is still there afterwards. */
export function newTutorial({ content, storage, pace, timing }: Omit<BattleOptions, 'opponent'>, opponent: Opponent = opponentAt('easy')): { battle: Battle; guide: Guide } {
  const listeners = new Set<() => void>();
  let at = 0;
  const lesson = (): Lesson | null => LESSONS[at] ?? null;
  const battle = openBattle({ state: tutorialGame(content), human: 0, log: [], level: 'easy' }, { content, opponent: scripted(opponent), storage: null, pace, timing });
  let view = battle.getSnapshot().view;
  const allows = (command: Command): boolean => {
    const now = lesson();
    return !now || command.type === 'concede' || (now.move?.(command, view) ?? false);
  };
  function onward(): void {
    at++;
    listeners.forEach((listener) => listener());
  }
  battle.subscribe(() => {
    const { view: next, ready } = battle.getSnapshot();
    if (next.phase === 'over') learned(storage);
    if (!ready) return;
    view = next;
    const now = lesson();
    // Once each of its units has attacked, say.
    if (now?.repeats && !legalCommands(view, content).some((c) => now.move!(c, view))) onward();
  });
  return {
    battle: {
      ...battle,
      dispatch(command) {
        if (!allows(command)) return { code: 'notNow', message: 'First do what this lesson asks.' };
        const now = lesson();
        const error = battle.dispatch(command);
        if (!error && now && command.type !== 'concede' && !now.repeats) onward();
        return error;
      },
    },
    guide: {
      subscribe(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      getSnapshot: lesson,
      allows,
      next: () => void (lesson() && !lesson()!.move && onward()),
    },
  };
}

const KEY = 'warstory.learned';

/** Whether the lessons have been played to the end on this device. */
export function hasLearned(storage: Storage | null): boolean {
  try {
    return storage?.getItem(KEY) === 'yes';
  } catch {
    return false;
  }
}
export function learned(storage: Storage | null): void {
  try {
    storage?.setItem(KEY, 'yes');
  } catch {
    // The lessons are only offered again.
  }
}
