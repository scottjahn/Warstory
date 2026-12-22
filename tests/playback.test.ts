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
