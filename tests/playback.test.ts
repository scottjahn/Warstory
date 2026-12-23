/** How the rules look when they are shown one moment after another. */
import { describe, expect, it } from 'vitest';
import { eventsFor, viewFor, type Command, type GameState } from '../src/engine';
import { applyEvent, framesFor } from '../src/game/playback';
import { act, table } from './fixture';

/** What the first player sees of one step of their own. */
function watch(before: GameState, command: Command) {
  const { state, events } = act(before, 0, command);
  const [from, to] = [viewFor(before, 0), viewFor(state, 0)];
  const seen = eventsFor(events, 0);
  expect(seen.reduce(applyEvent, from), 'the events lead to the new view').toEqual(to);
  return { state, frames: framesFor(from, to, seen) };
}

describe('playback', () => {
  it('follows a keyword that is used up and given again', () => {
    const { state } = watch(table({ hand: ['hide'], units: ['ghost'] }), { type: 'attack', unit: 'a1', target: 'leader1' });
    expect(state.players[0].units[0].lost).toEqual(['concealed']);
    watch(state, { type: 'play', card: 'h1', target: 'a1' });
  });

  it('follows discounts as they come, wait and are used, and Supply for good', () => {
    const hand = ['bonds', 'factory', 'tank-maker', 'lease', 'big-tank'];
    let state = table({ hand, supply: 5, maxSupply: 4 });
    for (const card of ['h1', 'h2', 'h3', 'h4', 'h5']) ({ state } = watch(state, { type: 'play', card }));
    expect(state.players[0]).toMatchObject({ supply: 0, maxSupply: 5, discounts: [] });
  });

  it('puts a bigger discount in the place of a smaller one of the same kind', () => {
    const view = viewFor(table({ discounts: [{ amount: 2 }, { amount: 1, type: 'tank' }] }), 0);
    const after = applyEvent(view, { type: 'discountWaiting', seat: 0, discount: { amount: 3 } });
    expect(after.you.discounts).toEqual([{ amount: 1, type: 'tank' }, { amount: 3 }]);
  });

  it('follows Strength lost until the next turn, for both players', () => {
    for (const seat of [0, 1] as const) {
      let state = table({ hand: ['chill'] }, { units: ['grunt'] });
      for (const [mover, command] of [[0, { type: 'play', card: 'h1', target: 'b1' }], [0, { type: 'endTurn' }], [1, { type: 'endTurn' }]] as [0 | 1, Command][]) {
        const { state: next, events } = act(state, mover, command);
        expect(eventsFor(events, seat).reduce(applyEvent, viewFor(state, seat))).toEqual(viewFor(next, seat));
        state = next;
      }
      expect(state.players[1].units[0].buffs).toEqual([]);
    }
  });

  it('never tells the other player how many units became cheaper', () => {
    const { events } = act(table({ hand: ['factory', 'grunt', 'giant'] }), 0, { type: 'play', card: 'h1' });
    expect(eventsFor(events, 1).at(-1)).toEqual({ type: 'handDiscounted', seat: 0, cards: null, amount: 1 });
  });

  it('keeps a returned unit on the board while it is shown leaving', () => {
    const { frames } = watch(table({ hand: ['recall'], units: ['grunt'] }), { type: 'play', card: 'h1', target: 'a1' });
    const leaving = frames.find((f) => f.events[0].type === 'returned')!;
    expect(leaving.view.you.units).toHaveLength(1);
  });

  it('shows both hits of a fight at once, but one after the other with Ambush', () => {
    const attack: Command = { type: 'attack', unit: 'a1', target: 'b1' };
    const hits = (defender: string) => watch(table({ units: ['wall'] }, { units: [defender] }), attack).frames.map((f) => f.events.filter((e) => e.type === 'damaged').length).filter((n) => n > 0);
    expect(hits('cannon')).toEqual([2]);
    expect(hits('lurker')).toEqual([1, 1]);
  });
});
