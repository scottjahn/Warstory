import { describe, expect, it } from 'vitest';
import { computerPlayer } from '../src/ai/planner';
import { content } from '../src/content';
import { legalCommands, nextInt, seedRng, type Command, type PlayerView, type RngState } from '../src/engine';
import { hasLearned, LESSONS, newTutorial, tutorialGame } from '../src/game/tutorial';

const store = () => {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
};
type Chooses = (view: PlayerView, legal: Command[], dice: RngState) => Command;
const easy = computerPlayer('easy');

/** Plays the lessons as told and the rest as `chooses` says, checking on the way that there is always something to do. */
function play(chooses: Chooses, seed = 1, storage = store()) {
  const dice = seedRng(seed);
  const { battle, guide } = newTutorial({ content, storage, pace: 'instant' }, (view, cards) => easy(view, cards, dice) as Command);
  const seen: { title: string; moves: Command[]; view: PlayerView }[] = [];
  for (let i = 0; i < 400; i++) {
    const { view } = battle.getSnapshot();
    if (view.phase === 'over') return { seen, view, storage };
    const lesson = guide.getSnapshot();
    const legal = legalCommands(view, content);
    const moves = legal.filter(guide.allows);
    if (lesson) seen.push({ title: lesson.title, moves, view });
    if (lesson && !lesson.move) {
      expect(moves, lesson.title).toEqual([]);
      guide.next();
      continue;
    }
    expect(moves.length, `something to do in ${lesson?.title ?? 'the free part'}`).toBeGreaterThan(0);
    // Everything else is refused, and changes nothing.
    for (const other of legal.filter((c) => !moves.includes(c))) expect(battle.dispatch(other)?.code).toBe('notNow');
    expect(battle.dispatch(lesson ? moves[0] : chooses(view, moves, dice))).toBeNull();
  }
  throw new Error('It never ends');
}
/** Uses whatever can be used, without looking. */
const eager: Chooses = (_, legal, dice) => {
  const busy = legal.filter((c) => c.type !== 'endTurn');
  const from = busy.length > 0 ? busy : legal;
  return from[nextInt(dice, 0, from.length - 1)];
};

describe('the lessons', () => {
  it('come in their order, each with just the moves it is about', () => {
    const { seen } = play(eager);
    const attack = LESSONS.findIndex((l) => l.repeats);
    // The one about attacking with both units is there twice.
    expect(seen.map((s) => s.title)).toEqual([...LESSONS.slice(0, attack + 1), ...LESSONS.slice(attack)].map((l) => l.title));
    for (const { title, moves } of seen) expect(new Set(moves.map((m) => m.type)).size, title).toBeLessThanOrEqual(1);
  });

  it('say what is true at that moment', () => {
    const { seen } = play(eager);
    const at = (title: string, nth = 0) => seen.filter((s) => s.title === title)[nth].view;
    expect(at('Send out a unit').you.supply).toBe(1);
    expect(at('Attack')).toMatchObject({ you: { life: 21 }, opponent: { units: [{ card: 'motorcycle-scout' }] } });
    expect(at('Deploy')).toMatchObject({ you: { units: [{ card: 'rifle-squad', damage: 1 }] }, opponent: { units: [] } });
    expect(at('End your turn', 1).you.supply).toBe(0);
    expect(at('Guard')).toMatchObject({ you: { supply: 3 }, opponent: { units: [{ card: 'machine-gun-nest' }] } });
    expect(at('Attack Rommel').opponent.units).toEqual([]);
    const waiting = at('End your turn', 2).you;
    expect(waiting.hand.every((c) => content.cards[c.card].cost > waiting.supply)).toBe(true);
    expect(at('Your Directive')).toMatchObject({ opponent: { units: [{ card: 'panzer-iii' }] } });
    // There is something left to do when the player is let go.
    expect(legalCommands(at('Now it is up to you'), content).some((c) => c.type === 'play')).toBe(true);
  });

  it('fit into the strip on a small phone', () => {
    for (const { title, text, then } of LESSONS) {
      expect(text.length, title).toBeLessThanOrEqual(112);
      expect(then?.text.length ?? 0, title).toBeLessThanOrEqual(62);
    }
  });

  it('end in a battle that a beginner can win', () => {
    const won = Array.from({ length: 40 }, (_, i) => play(eager, i + 1).view.result!.winner === 0).filter(Boolean).length;
    expect(won).toBeGreaterThanOrEqual(28);
  });

  it('are remembered once they have been played to the end, and touch no other battle', () => {
    const storage = store();
    storage.setItem('warstory.battle', 'mine');
    expect(hasLearned(storage)).toBe(false);
    play(eager, 1, storage);
    expect(hasLearned(storage)).toBe(true);
    expect(storage.getItem('warstory.battle')).toBe('mine');
    expect(hasLearned(null)).toBe(false);
  });

  it('use a deal with nothing in it that the content no longer has', () => {
    const { players } = tutorialGame(content);
    for (const { deck, hand } of players) for (const card of [...deck, ...hand.map((c) => c.card)]) expect(content.cards[card], card).toBeDefined();
  });
});
