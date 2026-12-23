/** Every keyword, and every rule under "Fine print" in DESIGN.md. */
import { describe, expect, it } from 'vitest';
import { attackTargets, costOf, isSuppressed, seedRng, unitStats, viewFor, type Content, type Effect, type GameState, type OperationCard, type Seat, type UnitCard } from '../src/engine';
import { act, actWith, fixture, refusal, table } from './fixture';

const attack = (unit: string, target: string) => ({ type: 'attack', unit, target }) as const;
const play = (target?: string, card = 'h1') => ({ type: 'play', card, target }) as const;
const end = { type: 'endTurn' } as const;
const damageTo = (state: GameState, id: string) => state.players.flatMap((p) => p.units).find((u) => u.id === id)?.damage ?? 'gone';
const stats = (state: GameState, seat: Seat, i = 0) => unitStats(state.players[seat].units[i], state.players[seat].units, fixture);

/** The test cards with one operation doing something else. */
const instead = (id: string, ...effects: Effect[]): Content => ({ ...fixture, cards: { ...fixture.cards, [id]: { ...(fixture.cards[id] as OperationCard), play: { effects } } } });

describe('Ambush', () => {
  it('hits first, and takes nothing back from an attacker it destroys', () => {
    const { state, events } = act(table({ units: ['grunt'] }, { units: ['lurker'] }), 0, attack('a1', 'b1'));
    expect([damageTo(state, 'a1'), damageTo(state, 'b1')]).toEqual(['gone', 0]);
    expect(events.map((e) => e.type)).toEqual(['attacked', 'ambushed', 'damaged', 'unitDestroyed']);
  });

  it('is hit as usual by an attacker that survives', () => {
    const { state } = act(table({ units: ['wall'] }, { units: ['lurker'] }), 0, attack('a1', 'b1'));
    expect([damageTo(state, 'a1'), damageTo(state, 'b1')]).toEqual([3, 1]);
  });

  it('does nothing when the unit attacks', () => {
    const { state } = act(table({ units: ['lurker'] }, { units: ['grunt'] }), 0, attack('a1', 'b1'));
    expect(state.players.map((p) => p.units)).toEqual([[], []]);
  });
});

describe('Bombard', () => {
  it('takes no damage back when it attacks, but does when it is attacked', () => {
    const state = table({ units: ['cannon'] }, { units: ['giant'] });
    expect(damageTo(act(state, 0, attack('a1', 'b1')).state, 'a1')).toBe(0);
    expect(damageTo(act({ ...state, active: 1 }, 1, attack('b1', 'a1')).state, 'a1')).toBe('gone');
  });

  it('wins against Ambush', () => {
    const { state, events } = act(table({ units: ['cannon'] }, { units: ['lurker'] }), 0, attack('a1', 'b1'));
    expect([damageTo(state, 'a1'), damageTo(state, 'b1')]).toEqual([0, 'gone']);
    expect(events.some((e) => e.type === 'ambushed')).toBe(false);
  });
});

describe('Overrun', () => {
  it('sends what is left over to the leader', () => {
    const { state } = act(table({ units: ['roller'] }, { units: ['grunt'] }), 0, attack('a1', 'b1'));
    expect(state.players[1].life).toBe(17);
    expect(damageTo(state, 'a1')).toBe(2);
  });

  it('counts only the Toughness the unit still had', () => {
    const { state } = act(table({ units: ['roller'] }, { units: [{ card: 'giant', damage: 4 }] }), 0, attack('a1', 'b1'));
    expect(state.players[1].life).toBe(17);
  });

  it('does nothing extra when the unit survives, or is fought off', () => {
    expect(act(table({ units: ['roller'] }, { units: ['giant'] }), 0, attack('a1', 'b1')).state.players[1].life).toBe(20);
    expect(act({ ...table({ units: ['grunt'] }, { units: ['roller'] }), active: 0 }, 0, attack('a1', 'b1')).state.players[0].life).toBe(20);
  });

  it('loses what Armor stops, and everything when Dug In stops the hit', () => {
    expect(act(table({ units: ['roller'] }, { units: ['plated'] }), 0, attack('a1', 'b1')).state.players[1].life).toBe(19);
    expect(act(table({ units: ['roller'] }, { units: ['digger'] }), 0, attack('a1', 'b1')).state.players[1].life).toBe(20);
  });

  it('can win the game', () => {
    expect(act(table({ units: ['roller'] }, { units: ['grunt'], life: 3 }), 0, attack('a1', 'b1')).state.result).toEqual({ winner: 0, reason: 'life' });
  });
});

describe('Armor', () => {
  it('takes 1 or 2 off every hit, whatever it comes from', () => {
    const state = table({ hand: ['strike'], units: ['roller'] }, { units: ['plated', 'fortress'] });
    expect(damageTo(act(state, 0, play('b1')).state, 'b1')).toBe(3);
    expect(damageTo(act(state, 0, play('b2')).state, 'b2')).toBe(2);
  });

  it('never stops the last point of damage', () => {
    const state = table({ units: ['wall', 'grunt'] }, { units: ['fortress'] });
    const { state: after } = act(state, 0, attack('a1', 'b1'), attack('a2', 'b1'));
    expect(damageTo(after, 'b1')).toBe(2);
  });

  it('does not turn no damage into some', () => {
    expect(damageTo(act(table({ units: ['plated'] }, { units: ['unarmed'] }), 0, attack('a1', 'b1')).state, 'a1')).toBe(0);
  });
});

describe('Dug In', () => {
  it('ignores the first damage only', () => {
    const { state, events } = act(table({ hand: ['strike', 'strike'] }, { units: ['digger'] }), 0, play('b1'));
    expect(damageTo(state, 'b1')).toBe(0);
    expect(events.at(-1)).toEqual({ type: 'keywordLost', unit: 'b1', keyword: 'dugIn' });
    expect(stats(state, 1).keywords).toEqual([]);
    expect(damageTo(act(state, 0, play('b1', 'h2')).state, 'b1')).toBe('gone');
  });

  it('is used up by the blow that comes back in a fight', () => {
    const { state } = act(table({ units: ['digger'] }, { units: ['grunt'] }), 0, attack('a1', 'b1'));
    expect([damageTo(state, 'a1'), stats(state, 0).keywords]).toEqual([0, []]);
  });

  it('takes the whole hit before Armor does', () => {
    const { state } = act(table({ hand: ['strike'], units: ['wall'] }, { units: ['dug-plate'] }), 0, attack('a1', 'b1'));
    expect([damageTo(state, 'b1'), stats(state, 1).keywords]).toEqual([0, ['armor1']]);
    expect(damageTo(act(state, 0, play('b1')).state, 'b1')).toBe('gone');
  });

  it('is not used up by a hit of nothing', () => {
    const { state } = act(table({ units: ['digger'] }, { units: ['unarmed'] }), 0, attack('a1', 'b1'));
    expect(stats(state, 0).keywords).toEqual(['dugIn']);
  });
});

describe('Concealed', () => {
  it('cannot be attacked or chosen by the enemy', () => {
    const state = table({ hand: ['strike'], units: ['grunt'] }, { units: ['ghost', 'grunt'] });
    expect(refusal(state, 0, attack('a1', 'b1'))).toBe('concealed');
    expect(refusal(state, 0, play('b1'))).toBe('concealed');
    expect(act(state, 0, play('b2')).state.players[1].units).toHaveLength(1);
  });

  it('leaves an operation without a target when it is the only unit', () => {
    expect(refusal(table({ hand: ['pin'] }, { units: ['ghost'] }), 0, play())).toBe('needsTarget');
  });

  it('can be chosen by its owner, and reached by random effects and effects on "all"', () => {
    expect(stats(act(table({ hand: ['brace'], units: ['ghost'] }), 0, play('a1')).state, 0).strength).toBe(3);
    expect(damageTo(act(table({ hand: ['sweep'] }, { units: ['ghost'] }), 0, play()).state, 'b1')).toBe('gone');
    expect(act(table({ hand: ['pin-two'] }, { units: ['ghost'] }), 0, play()).state.players[1].units[0].suppressedOn).toBe(10);
  });

  it('ends when it attacks', () => {
    const { state } = act(table({ units: ['ghost'] }), 0, attack('a1', 'leader1'));
    expect(stats(state, 0).keywords).toEqual([]);
    expect(attackTargets(viewFor(state, 1), fixture)).toContain('a1');
  });

  it('comes back when it is given again', () => {
    const { state } = act(table({ hand: ['hide'], units: ['ghost'] }), 0, attack('a1', 'leader1'), play('a1'));
    expect(stats(state, 0).keywords).toEqual(['concealed']);
  });

  it('switches Guard off until then', () => {
    const state = table({ units: ['grunt'] }, { units: ['ghost-wall', 'grunt'] });
    expect(attackTargets(viewFor(state, 0), fixture)).toEqual(['b2', 'leader1']);
    const { state: later } = act({ ...state, active: 1 }, 1, attack('b1', 'leader0'));
    expect(attackTargets(viewFor(later, 0), fixture)).toEqual(['b1']);
  });
});

describe('Suppressed', () => {
  it('keeps a unit from attacking in its owner\'s next turn, and only then', () => {
    const { state } = act(table({ hand: ['pin'] }, { units: ['grunt'] }), 0, play('b1'), end);
    expect(refusal(state, 1, attack('b1', 'leader0'))).toBe('suppressed');
    expect(isSuppressed(state.players[1].units[0], state.turn), 'still shown in the turn it matters').toBe(true);
    const over = act(state, 1, end).state;
    expect(isSuppressed(over.players[1].units[0], over.turn)).toBe(false);
    const later = act(over, 0, end).state;
    expect(act(later, 1, attack('b1', 'leader0')).state.players[0].life).toBe(18);
  });

  it('does not stop it hitting back', () => {
    const { state } = act(table({ hand: ['pin'], units: ['grunt'] }, { units: ['grunt'] }), 0, play('b1'), attack('a1', 'b1'));
    expect(damageTo(state, 'a1')).toBe(2);
  });

  it('is not made longer by a second dose', () => {
    const { state } = act(table({ hand: ['pin', 'pin'] }, { units: ['grunt'] }), 0, play('b1'), play('b1', 'h2'));
    expect(state.players[1].units[0].suppressedOn).toBe(10);
  });
});

describe('Last Stand', () => {
  it('happens after every destroyed unit has gone', () => {
    // Both rows are full, and the two grunts still find room for two more.
    const state = table({ hand: ['blast'], units: ['mother', 'giant', 'giant'] }, { units: ['grunt', 'giant'] });
    const { state: after, events } = act(state, 0, play());
    expect(after.players[0].units.map((u) => u.card)).toEqual(['giant', 'giant', 'grunt']);
    const types = events.map((e) => e.type);
    expect(types.lastIndexOf('unitDestroyed')).toBeLessThan(types.lastIndexOf('unitDeployed'));
  });

  it('goes to the active player first, then by who was deployed first', () => {
    const late = { card: 'heir', deployedOn: 5 };
    const state = table({ hand: ['blast'], units: ['giant'] }, { units: ['heir'] });
    state.players[0].units.unshift({ ...state.players[0].units[0], ...late, id: 'a7' }, { ...state.players[0].units[0], card: 'mother', id: 'a8', deployedOn: 3 });
    const { events } = act(state, 0, play());
    expect(events.flatMap((e) => (e.type === 'unitDeployed' ? ['deploy'] : e.type === 'cardDrawn' ? [`draw ${e.seat}`] : []))).toEqual(['deploy', 'deploy', 'draw 0', 'draw 1']);
  });

  it('is about whose turn it is, not who began the game', () => {
    const { events } = act({ ...table({ units: ['heir'] }, { hand: ['blast'], units: ['heir'] }), active: 1 }, 1, play());
    expect(events.flatMap((e) => (e.type === 'cardDrawn' ? [e.seat] : []))).toEqual([1, 0]);
  });

  it('can set off another', () => {
    const { state } = act(table({ hand: ['strike'], units: ['heir'] }, { units: ['mine'] }), 0, play('b1'));
    expect(state.players.map((p) => p.units)).toEqual([[], []]);
    expect(state.players[0].hand).toHaveLength(1);
  });

  it('does not happen once a leader has fallen', () => {
    const { state, events } = act(table({ units: ['roller'] }, { units: ['mine'], life: 5 }), 0, attack('a1', 'b1'));
    expect(state.phase).toBe('over');
    expect(events.at(-1)?.type).toBe('gameOver');
    expect(damageTo(state, 'a1')).toBe(1);
  });
});

describe('always-on effects', () => {
  it('raise the other units, not the unit itself, and add up', () => {
    const state = table({ units: ['captain', 'grunt', 'captain'] }, { units: ['grunt'] });
    expect([0, 1, 2].map((i) => stats(state, 0, i).strength)).toEqual([3, 4, 3]);
    expect(stats(state, 1).strength).toBe(2);
  });

  it('end when the unit leaves', () => {
    const { state } = act({ ...table({ hand: ['strike'] }, { units: ['captain', 'grunt'] }) }, 0, play('b1'));
    expect(stats(state, 1).strength).toBe(2);
  });

  it('that need a type of unit work only while there is one', () => {
    const alone = act(table({ hand: ['rider'] }), 0, play()).state;
    expect(refusal(alone, 0, attack('u1', 'leader1'))).toBe('justDeployed');
    const joined = act(table({ hand: ['rider'], units: ['tank'] }), 0, play(), attack('u1', 'leader1')).state;
    expect(joined.players[1].life).toBe(18);
    // An enemy's tank does not count.
    expect(refusal(act(table({ hand: ['rider'] }, { units: ['tank'] }), 0, play()).state, 0, attack('u1', 'leader1'))).toBe('justDeployed');
  });
});

describe('end of turn', () => {
  it('happens for the player whose turn ends, and not the other', () => {
    const hurt = { card: 'giant', damage: 3 };
    const { state } = act(table({ units: ['nurse', hurt] }, { units: ['nurse', hurt] }), 0, end);
    expect([damageTo(state, 'a2'), damageTo(state, 'b2')]).toEqual([2, 3]);
  });

  it('can act on the unit itself', () => {
    expect(damageTo(act(table({ units: [{ card: 'phoenix', damage: 5 }] }), 0, end).state, 'a1')).toBe(0);
  });

  it('can end the game, and nothing follows', () => {
    const { state, events } = act(table({ units: ['burner'], life: 1 }), 0, end);
    expect(state).toMatchObject({ phase: 'over', turn: 9, result: { winner: 1, reason: 'life' } });
    expect(events.at(-1)?.type).toBe('gameOver');
  });

  it('does not give a Concealed unit away', () => {
    const hidden = { card: 'sniper', buffs: [{ strength: 0, toughness: 0, keywords: ['concealed' as const], lasts: 'forGood' as const }] };
    const { state } = act(table({ units: [hidden] }, { units: ['grunt'] }), 0, end);
    expect(damageTo(state, 'b1')).toBe(2);
    expect(stats(state, 0).keywords).toEqual(['concealed']);
  });

  it('still counts as that player\'s turn', () => {
    const { state, events } = act(table({ units: ['sniper'] }, { units: ['heir'] }), 0, end);
    expect(state.players[1].units).toEqual([]);
    expect(state.players[1].lostUnitOn).toBe(9);
    const types = events.map((e) => e.type);
    expect(types.indexOf('unitDestroyed')).toBeLessThan(types.indexOf('turnEnded'));
  });
});

describe('destroying outright', () => {
  it('ignores Armor and Dug In', () => {
    const state = table({ hand: ['demolish'] }, { units: ['dug-plate'] });
    expect(act(state, 0, play('b1')).state.players[1].units).toEqual([]);
  });
});

describe('returning a unit to hand', () => {
  it('leaves damage, bonuses and conditions behind', () => {
    const worn = { card: 'giant', damage: 3, suppressedOn: 11, buffs: [{ strength: 1, toughness: 1, keywords: [], lasts: 'forGood' as const }] };
    const { state } = act(table({ hand: ['recall'], units: [worn], supply: 5 }), 0, play('a1'), { type: 'play', card: 'c100' });
    expect(state.players[0].units[0]).toMatchObject({ card: 'giant', damage: 0, buffs: [], suppressedOn: 0 });
  });

  it('makes it cheaper, but never less than 1', () => {
    const { state } = act(table({ hand: ['recall'], units: ['giant'], supply: 5 }), 0, play('a1'));
    expect(state.players[0].hand).toEqual([{ id: 'c100', card: 'giant', discount: 2 }]);
    expect(costOf(state.players[0].hand[0], [], fixture)).toBe(3);
    expect(act(state, 0, { type: 'play', card: 'c100' }).state.players[0].supply).toBe(1);
    expect(costOf({ id: 'x', card: 'grunt', discount: 2 }, [], fixture)).toBe(1);
    expect(costOf({ id: 'x', card: 'crate', discount: 2 }, [], fixture)).toBe(0);
  });

  it('discards what does not fit in the hand', () => {
    const { handLimit } = fixture.rules;
    const { state, events } = act(table({ hand: ['retreat', ...Array<string>(handLimit - 1).fill('grunt')], units: ['giant', 'heir'] }), 0, play());
    expect(state.players[0].hand).toHaveLength(handLimit);
    expect(state.players[0].units).toEqual([]);
    expect(events.flatMap((e) => (e.type === 'returned' ? [[e.card, e.full, e.held?.card]] : []))).toEqual([['giant', false, 'giant'], ['heir', true, undefined]]);
  });

  it('is not being destroyed', () => {
    const { state } = act(table({ hand: ['recall'], units: ['heir'] }), 0, play('a1'));
    expect(state.players[0].hand).toHaveLength(1);
    expect(state.players[0].lostUnitOn).toBe(0);
  });
});

describe('attacking again', () => {
  it('needs a unit that has attacked this turn', () => {
    const state = table({ hand: ['again'], units: ['grunt', 'grunt'] });
    expect(refusal(state, 0, play('a1'))).toBe('needsTarget');
    const { state: once } = act(state, 0, attack('a1', 'leader1'));
    expect(refusal(once, 0, play('a2'))).toBe('badTarget');
    const { state: twice } = act(once, 0, play('a1'), attack('a1', 'leader1'));
    expect(twice.players[1].life).toBe(16);
    expect(refusal(twice, 0, attack('a1', 'leader1'))).toBe('alreadyAttacked');
  });
});

describe('effects that name a type', () => {
  it('can only be used on that type', () => {
    const state = table({ hand: ['pierce'] }, { units: ['grunt', 'tank'] });
    expect(refusal(state, 0, play('b1'))).toBe('badTarget');
    expect(damageTo(act(state, 0, play('b2')).state, 'b2')).toBe('gone');
    expect(refusal(table({ hand: ['pierce'] }, { units: ['grunt'] }), 0, play())).toBe('needsTarget');
  });

  it('treat Infantry, Tanks and Artillery as Land', () => {
    for (const unit of ['grunt', 'tank', 'gun']) expect(damageTo(act(table({ hand: ['strafe'] }, { units: [unit] }), 0, play('b1')).state, 'b1'), unit).toBe('gone');
    for (const unit of ['plane', 'ship']) {
      expect(refusal(table({ hand: ['strafe'] }, { units: [unit, 'grunt'] }), 0, play('b1')), unit).toBe('badTarget');
      expect(refusal(table({ hand: ['strafe'] }, { units: [unit] }), 0, play()), unit).toBe('needsTarget');
    }
  });
});

describe('units made by effects', () => {
  it('arrive at the right end as far as there is room', () => {
    const { state } = act(table({ hand: ['reinforce'], units: ['grunt', 'grunt'] }), 0, play());
    expect(state.players[0].units.map((u) => u.card)).toEqual(['grunt', 'grunt', 'heir']);
    expect(refusal(state, 0, attack('u1', 'leader1'))).toBe('justDeployed');
  });
});

describe('a discount on the next unit', () => {
  const costs = (state: GameState) => state.players[0].hand.map((c) => costOf(c, state.players[0].discounts, fixture));

  it('waits through turns for a unit from the hand, and is used once', () => {
    const { state } = act(table({ hand: ['lease', 'giant', 'giant', 'study'] }), 0, play());
    expect(costs(state)).toEqual([3, 3, 1]);
    const later = act(act(state, 0, end).state, 1, end).state;
    expect(costs(later).slice(0, 3)).toEqual([3, 3, 1]);
    const { state: used } = act(later, 0, play(undefined, 'h2'));
    expect(used.players[0].supply).toBe(2);
    expect(costs(used)[0]).toBe(5);
    expect(used.players[0].discounts).toEqual([]);
  });

  it('is not used by operations, or by units that effects deploy', () => {
    const { state } = act(table({ hand: ['lease', 'reinforce'] }), 0, play(), play(undefined, 'h2'));
    expect(state.players[0].units).toHaveLength(2);
    expect(state.players[0].discounts).toEqual([{ amount: 2 }]);
  });

  it('is used up by a unit too cheap to gain from it', () => {
    const { state } = act(table({ hand: ['lease', 'grunt'] }), 0, play(), play(undefined, 'h2'));
    expect(state.players[0]).toMatchObject({ supply: 3, discounts: [] });
  });

  it('for one type waits for that type, and adds to one for any unit', () => {
    const { state } = act(table({ hand: ['tank-maker', 'lease', 'big-tank', 'grunt'] }), 0, play(), play(undefined, 'h2'));
    expect(costs(state)).toEqual([2, 1]);
    const { state: other } = act(state, 0, play(undefined, 'h4'));
    expect(costs(other)).toEqual([4]);
    expect(act(state, 0, play(undefined, 'h3')).state.players[0].discounts).toEqual([]);
  });

  it('of the same kind does not add up', () => {
    const { state } = act(table({ hand: ['tank-maker', 'tank-maker'] }), 0, play(), play(undefined, 'h2'));
    expect(state.players[0].discounts).toEqual([{ amount: 1, type: 'tank' }]);
  });

  it('gives way to a bigger one, but not to a smaller one', () => {
    const lease = (amount: number, waiting: number) => {
      const start = table({ hand: ['lease'], discounts: [{ amount: waiting }, { amount: 1, type: 'tank' }] });
      return actWith(instead('lease', { do: 'discountNext', amount }, { do: 'draw', amount: 1 }), start, 0, play());
    };
    expect(lease(3, 2).state.players[0].discounts).toEqual([{ amount: 1, type: 'tank' }, { amount: 3 }]);
    expect(lease(1, 2).state.players[0].discounts).toEqual([{ amount: 2 }, { amount: 1, type: 'tank' }]);
    expect(lease(1, 2).events.some((e) => e.type === 'discountWaiting')).toBe(false);
  });
});

describe('cheaper units in hand', () => {
  it('are the ones there at that moment, for good, and it adds up', () => {
    const { state } = act(table({ hand: ['factory', 'factory', 'giant', 'grunt', 'crate'], deck: ['giant', 'giant'] }), 0, play(), play(undefined, 'h2'), end);
    const next = act(state, 1, end).state;
    expect(next.players[0].hand.map((c) => costOf(c, [], fixture))).toEqual([3, 1, 0, 5]);
  });
});

describe('a higher maximum Supply', () => {
  it('gives no Supply this turn, and one more every turn after it', () => {
    const { state } = act(table({ hand: ['bonds'], supply: 2, maxSupply: 2 }), 0, play());
    expect(state.players[0]).toMatchObject({ supply: 1, maxSupply: 3 });
    expect(act(act(state, 0, end).state, 1, end).state.players[0]).toMatchObject({ supply: 4, maxSupply: 4 });
  });

  it('stops at the most anyone can have', () => {
    const { state } = actWith(instead('bonds', { do: 'raiseMaxSupply', amount: 3 }), table({ hand: ['bonds'], maxSupply: 4 }), 0, play());
    expect(state.players[0].maxSupply).toBe(fixture.rules.maxSupply);
  });
});

describe('Supply thrown away', () => {
  it('is refused when a card or Directive could do nothing for your own side', () => {
    const directive = { type: 'directive' } as const;
    expect(refusal(table({ hand: ['bonds'] }), 0, play()), 'already at the top').toBe('pointless');
    expect(refusal(table({ hand: ['factory', 'study'] }), 0, play()), 'no units in hand').toBe('pointless');
    expect(refusal(table({ hand: ['reinforce'], units: ['grunt', 'grunt', 'grunt'] }), 0, play())).toBe('boardFull');
    expect(refusal(table({ leader: 'red', units: ['grunt', 'grunt', 'grunt'] }), 0, directive)).toBe('boardFull');
    const { state } = act(table({ leader: 'olive', hand: ['lease'] }), 0, directive);
    expect(refusal(state, 0, play()), 'one is waiting already').toBe('pointless');
    expect(refusal(act(act(state, 0, end).state, 1, end).state, 0, directive)).toBe('pointless');
  });

  it('is allowed when any part of it does something', () => {
    const both = instead('bonds', { do: 'raiseMaxSupply', amount: 1 }, { do: 'draw', amount: 1 });
    expect(actWith(both, table({ hand: ['bonds'] }), 0, play()).state.players[0].hand).toHaveLength(1);
    // A discount for Tanks is not the one this would give.
    expect(act(table({ hand: ['lease'], discounts: [{ amount: 2, type: 'tank' }] }), 0, play()).state.players[0].discounts).toHaveLength(2);
  });

  it('is allowed for a unit, which still arrives', () => {
    const { state } = act(table({ hand: ['tank-maker'], discounts: [{ amount: 1, type: 'tank' }] }), 0, play());
    expect(state.players[0].units).toHaveLength(1);
  });
});

describe('until your next turn', () => {
  it('lasts through the enemy\'s turn and ends as yours begins', () => {
    const { state } = act(table({ hand: ['chill'] }, { units: ['raider'] }), 0, play('b1'));
    expect(stats(state, 1).strength).toBe(1);
    const theirs = act(state, 0, end).state;
    expect(act(theirs, 1, attack('b1', 'leader0')).state.players[0].life).toBe(19);
    expect(stats(act(theirs, 1, end).state, 1).strength).toBe(3);
  });

  it('can take the last Strength, and then the unit cannot attack or hurt anyone', () => {
    const { state } = act(table({ hand: ['chill'], units: ['grunt'] }, { units: ['grunt'] }), 0, play('b1'), attack('a1', 'b1'));
    expect([damageTo(state, 'a1'), stats(state, 1).strength]).toEqual([0, 0]);
    expect(refusal(act(state, 0, end).state, 1, attack('b1', 'leader0'))).toBe('noStrength');
  });

  it('destroys a damaged unit that loses its extra Toughness', () => {
    const { state } = act(table({ hand: ['shelter'], units: [{ card: 'heir', damage: 0 }] }), 0, play('a1'));
    const hurt = structuredClone(state);
    hurt.players[0].units[0].damage = 2;
    const { state: after, events } = act(act(hurt, 0, end).state, 1, end);
    // Its Last Stand draws a card before the turn's own.
    expect([after.players[0].units, after.players[0].hand.length]).toEqual([[], 2]);
    expect(events.map((e) => e.type).filter((type) => type === 'unitDestroyed' || type === 'cardDrawn')).toEqual(['unitDestroyed', 'cardDrawn', 'cardDrawn']);
  });

  it('ends at the next turn of the player it came from, even when it came in the enemy\'s turn', () => {
    const avenger: UnitCard = { ...(fixture.cards.heir as UnitCard), lastStand: { effects: [{ do: 'buff', strength: -1, to: { all: 'enemyUnit' }, lasts: 'untilYourNextTurn' }] } };
    const content = { ...fixture, cards: { ...fixture.cards, heir: avenger } };
    const start = { ...table({ units: [{ card: 'heir', damage: 1 }] }, { units: ['giant'] }, content), active: 1 as Seat };
    const { state } = actWith(content, start, 1, attack('b1', 'a1'));
    const strength = (s: GameState) => unitStats(s.players[1].units[0], s.players[1].units, content).strength;
    expect(strength(state)).toBe(5);
    expect(strength(actWith(content, state, 1, end).state)).toBe(6);
  });
});

describe('a Directive that deals damage', () => {
  const snipe = (target: string) => ({ type: 'directive', target }) as const;

  it('can be aimed at the enemy leader, whatever has Guard, and at no friend', () => {
    const state = table({ leader: 'white', units: ['grunt'] }, { units: ['wall', 'ghost'] });
    expect(act(state, 0, snipe('leader1')).state.players[1].life).toBe(19);
    expect(refusal(state, 0, snipe('leader0'))).toBe('badTarget');
    expect(refusal(state, 0, snipe('a1'))).toBe('badTarget');
    expect(refusal(state, 0, snipe('b2'))).toBe('concealed');
  });

  it('deals more in the same hit for each unit that adds to it', () => {
    const state = table({ leader: 'white', units: ['spotter', 'spotter'] }, { units: ['plated', 'digger', 'spotter'] });
    expect(damageTo(act(state, 0, snipe('b1')).state, 'b1'), 'Armor takes 1 off all three').toBe(2);
    expect(damageTo(act(state, 0, snipe('b2')).state, 'b2')).toBe(0);
    expect(act(state, 0, snipe('leader1')).state.players[1].life).toBe(17);
  });

  it('adds what the unit says, not 1 for each', () => {
    const spotter = { ...(fixture.cards.spotter as UnitCard), aura: { to: 'directive', damage: 2 } as const };
    const content = { ...fixture, cards: { ...fixture.cards, spotter } };
    expect(actWith(content, table({ leader: 'white', units: ['spotter'] }), 0, snipe('leader1')).state.players[1].life).toBe(17);
  });

  it('leaves cards as they are', () => {
    const state = table({ leader: 'white', hand: ['torpedo'], units: ['spotter'] });
    expect(act(state, 0, play('leader1')).state.players[1].life).toBe(17);
  });
});

describe('damage that depends on what it hits', () => {
  it('is one hit of the right size', () => {
    const state = table({ hand: ['flame'] }, { units: ['giant', 'big-tank', { card: 'plated' }] });
    expect(damageTo(act(state, 0, play('b1')).state, 'b1')).toBe(2);
    expect(damageTo(act(state, 0, play('b2')).state, 'b2')).toBe(4);
    expect(damageTo(act(state, 0, play('b3')).state, 'b3')).toBe(1);
  });
});

describe('damage to a unit and its leader', () => {
  it('reaches the leader even when the unit is Dug In, and can win', () => {
    const { state } = act(table({ hand: ['raid'] }, { units: ['digger'], life: 3 }), 0, play('b1'));
    expect(damageTo(state, 'b1')).toBe(0);
    expect(state.result).toEqual({ winner: 0, reason: 'life' });
  });
});

describe('conditions', () => {
  it('about having a type of unit look at your own side only', () => {
    expect(act(table({ hand: ['refuel'], units: ['tank'] }), 0, play()).state.players[0].hand).toHaveLength(1);
    expect(act(table({ hand: ['refuel'] }, { units: ['tank'] }), 0, play()).state.players[0].hand).toEqual([]);
  });

  it('about destroyed enemies look at this turn only', () => {
    const state = table({ hand: ['exploit', 'exploit', 'strike'] }, { units: ['grunt', 'grunt'] });
    const drawn = (s: GameState) => s.players[0].nextCard - 100;
    const { state: early } = act(state, 0, play());
    expect(drawn(early)).toBe(0);
    const { state: after } = act(early, 0, play('b1', 'h3'), play(undefined, 'h2'));
    expect(drawn(after)).toBe(1);
    const next = act(act(act(state, 0, play('b1', 'h3'), end).state, 1, end).state, 0, play()).state;
    expect(drawn(next), 'only the card for the turn').toBe(1);
  });
});

describe('random effects', () => {
  it('do nothing when there is nothing to hit', () => {
    const { state, events } = act(table({ hand: ['pin-two'] }), 0, play());
    expect(events.map((e) => e.type)).toEqual(['cardPlayed']);
    expect(state.players[0].hand).toEqual([]);
  });

  it('say when chance decided, and pick each time by the game\'s own dice', () => {
    const picks = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const state = { ...table({ hand: ['pin-two'] }, { units: ['grunt', 'grunt', 'grunt'] }), rng: seedRng(seed) };
      const { events } = act(state, 0, play());
      const picked = events.find((e) => e.type === 'pickedAtRandom');
      const hit = events.flatMap((e) => (e.type === 'suppressed' ? [e.unit] : []));
      expect(picked).toEqual({ type: 'pickedAtRandom', targets: hit });
      expect(hit).toHaveLength(2);
      picks.add(hit.join());
    }
    expect(picks).toEqual(new Set(['b1,b2', 'b1,b3', 'b2,b3']));
    const sure = act(table({ hand: ['pin-two'] }, { units: ['grunt', 'grunt'] }), 0, play()).events;
    expect(sure.some((e) => e.type === 'pickedAtRandom'), 'two of two is no choice').toBe(false);
  });
});
