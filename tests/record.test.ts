/** Copied games: what is copied must be enough to play the same battle again. */
import { describe, expect, it } from 'vitest';
import { computerPlayer } from '../src/ai/planner';
import { simpleCommand } from '../src/ai/simplePlayer';
import { content } from '../src/content';
import type { Command, Seat } from '../src/engine';
import { newBattle } from '../src/game/battle';
import { gameText, moveText, readGame, readMove, replay } from '../src/game/record';
import { starter } from '../src/runner/decks';

describe('a move as text', () => {
  const moves: [Seat, Command, string][] = [
    [0, { type: 'swap', cards: [] }, '0S'],
    [1, { type: 'swap', cards: ['c1', 'c3'] }, '1Sc1+c3'],
    [0, { type: 'play', card: 'c4' }, '0Pc4'],
    [0, { type: 'play', card: 'c4', target: 'u5' }, '0Pc4>u5'],
    [0, { type: 'play', card: 'c4', slot: 0 }, '0Pc4@0'],
    [1, { type: 'play', card: 'c4', target: 'leader1', slot: 2 }, '1Pc4>leader1@2'],
    [1, { type: 'attack', unit: 'u2', target: 'leader0' }, '1Au2>leader0'],
    [0, { type: 'directive' }, '0D'],
    [0, { type: 'directive', target: 'u7' }, '0D>u7'],
    [0, { type: 'endTurn' }, '0E'],
    [1, { type: 'concede' }, '1C'],
  ];
  it.each(moves)('seat %i %o is %s, there and back', (seat, command, text) => {
    expect(moveText(seat, command)).toBe(text);
    expect(readMove(text)).toEqual({ seat, command });
  });

  it('is refused when it makes no sense', () => {
    for (const bad of ['', '2E', '0X', '0Au2', 'E']) expect(() => readMove(bad), bad).toThrow('is not a move');
  });
});

describe('a copied game', () => {
  it('can be played again to the same end, from any seat, however it was pasted', () => {
    for (const human of [0, 1] as Seat[]) {
      const battle = newBattle({ seed: 7, players: [starter('churchill'), starter('rommel')], human }, { content, opponent: computerPlayer('easy'), storage: null, pace: 'instant' });
      for (let i = 0; battle.getSnapshot().ready; i++) battle.dispatch(simpleCommand(battle.getSnapshot().view, content, [1, 2, 3, i]));
      const { view, log } = battle.getSnapshot();
      const text = gameText('Title', log, battle.record());
      const steps = [...replay(readGame(`# Notes\r\n\r\n- ${text.replaceAll('\n', '\r\n  ')}\r\n\r\nMore`), content)];
      const end = steps.at(-1)!.state;
      expect(end.result).toEqual(view.result);
      expect(end.turn).toBe(view.turn);
      expect(end.players[human].hand).toEqual(view.you.hand);
      expect(steps).toHaveLength(battle.record()!.moves.length + 1);
    }
  });

  it('has only the log when the battle did not begin with a deal', () => {
    expect(gameText('Title', ['# Turn 1: Churchill', 'Churchill ends the turn.'], undefined)).toBe('Title\n\nTurn 1: Churchill\nChurchill ends the turn.');
    expect(() => readGame('Title')).toThrow('Replay:');
  });

  it('says which move does not fit', () => {
    const record = { seed: 1, players: [starter('churchill'), starter('rommel')] as const, moves: ['0S', '1S', '0Pc99'] };
    expect(() => [...replay({ ...record, players: [...record.players] }, content)]).toThrow('"0Pc99" is not possible here');
  });
});
