/** The real cards and leaders: well formed, and each does what its text says. */
import { describe, expect, it } from 'vitest';
import { content, testDeck } from '../src/content';
import { deckProblems, unitStats, type Ability } from '../src/engine';
import { actWith, table, type Side } from './fixture';

const cards = Object.values(content.cards);

describe('card data', () => {
  it('has a legal test deck of 15 cards, two of each', () => {
    expect(new Set(testDeck).size).toBe(15);
    for (const leader of Object.keys(content.leaders)) expect(deckProblems(testDeck, leader, content)).toEqual([]);
  });

  it('uses only what the engine knows', () => {
    const pools = ['common', 'token', ...Object.keys(content.leaders)];
    const abilities: Ability[] = [
      ...cards.flatMap((c) => (c.kind === 'operation' ? [c.play] : c.deploy ? [c.deploy] : [])),
      ...Object.values(content.leaders).map((l) => l.directive.ability),
    ];
    const groups = ['unit', 'friendlyUnit', 'enemyUnit', 'friendlyUnitOrLeader'];
    for (const card of cards) {
      expect(pools, card.id).toContain(card.pool);
      expect(Number.isInteger(card.cost) && card.cost >= 0 && card.cost <= content.rules.maxSupply, card.id).toBe(true);
      if (card.kind !== 'unit') continue;
      expect(['infantry', 'tank', 'artillery', 'air', 'naval'], card.id).toContain(card.type);
      expect(card.strength >= 0 && card.toughness >= 1, card.id).toBe(true);
      for (const keyword of card.keywords) expect(['blitz', 'guard'], card.id).toContain(keyword);
    }
    for (const { target, effects } of abilities) {
      if (target) expect(groups).toContain(target);
      expect(effects.length).toBeGreaterThan(0);
      for (const effect of effects) {
        expect(['damage', 'restore', 'buff', 'giveKeyword', 'draw', 'gainSupply']).toContain(effect.do);
        if (!('to' in effect)) continue;
        // An effect on "the target" needs the card to ask for one.
        if (effect.to === 'target') expect(target).toBeDefined();
        else expect(groups).toContain(effect.to.all);
      }
    }
  });

  it('has text exactly when a card does something', () => {
    for (const card of cards) {
      expect(card.text !== '', card.id).toBe(card.kind === 'operation' || card.deploy !== undefined);
      if (card.kind === 'unit' && card.deploy) expect(card.text).toMatch(/^Deploy: /);
    }
  });

  it('gives the second player a card that exists', () => {
    expect(content.cards[content.rules.secondPlayerCard!].pool).toBe('token');
  });
});

describe('each card', () => {
  const play = (card: string, target?: string, mine: Side = {}, theirs: Side = {}) => {
    const { state } = actWith(content, table({ ...mine, hand: [card] }, theirs, content), 0, { type: 'play', card: 'h1', target });
    return { you: state.players[0], enemy: state.players[1], paid: 10 - state.players[0].supply };
  };

  it.each([
    ['rifle-squad', 1, 1, 2, []],
    ['combat-engineers', 1, 1, 1, []],
    ['motorcycle-scout', 1, 1, 1, ['blitz']],
    ['veteran-infantry', 2, 2, 3, []],
    ['machine-gun-nest', 2, 1, 3, ['guard']],
    ['field-medic', 2, 1, 3, []],
    ['quartermaster', 2, 1, 1, []],
    ['fighter-patrol', 2, 2, 1, ['blitz']],
    ['light-tank', 3, 3, 2, ['blitz']],
    ['destroyer', 4, 3, 5, ['guard']],
    ['medium-bomber', 5, 4, 4, []],
  ])('%s arrives as printed in CARDS.md', (card, cost, strength, toughness, keywords) => {
    const { you, paid } = play(card);
    expect(paid).toBe(cost);
    expect(unitStats(you.units[0], content)).toEqual({ strength, toughness, maxToughness: toughness, keywords });
  });

  it('Combat Engineers deal 1 damage to a unit', () => {
    expect(play('combat-engineers', 'b1', {}, { units: ['destroyer'] }).enemy.units[0].damage).toBe(1);
  });

  it('Field Medic restores 2 life to a unit or the leader', () => {
    const hurt = { life: 20, units: [{ card: 'destroyer', damage: 4 }] };
    expect(play('field-medic', 'a1', hurt).you.units[0].damage).toBe(2);
    expect(play('field-medic', 'leader0', hurt).you.life).toBe(22);
  });

  it('Quartermaster draws a card', () => {
    expect(play('quartermaster').you.hand).toHaveLength(1);
  });

  it('Medium Bomber deals 2 damage to an enemy unit', () => {
    expect(play('medium-bomber', 'b1', {}, { units: ['destroyer'] }).enemy.units[0].damage).toBe(2);
    expect(() => play('medium-bomber', 'a1', { units: ['destroyer'] })).toThrow('refused');
  });

  it('Field Repairs restores 5 life to a unit or the leader', () => {
    const { you, paid } = play('field-repairs', 'leader0', { life: 20 });
    expect([you.life, paid]).toEqual([25, 1]);
    expect(play('field-repairs', 'a1', { units: [{ card: 'destroyer', damage: 4 }] }).you.units[0].damage).toBe(0);
  });

  it('Air Strike deals 4 damage to a unit', () => {
    const { enemy, paid } = play('air-strike', 'b1', {}, { units: ['destroyer'] });
    expect([enemy.units[0].damage, paid]).toEqual([4, 3]);
  });

  it('Requisition draws 2 cards', () => {
    const { you, paid } = play('requisition');
    expect([you.hand.length, paid]).toEqual([2, 3]);
  });

  it('Artillery Barrage deals 2 damage to all enemy units', () => {
    const { you, enemy, paid } = play('artillery-barrage', undefined, { units: ['destroyer'] }, { units: ['destroyer', 'rifle-squad', 'destroyer'] });
    expect(enemy.units.map((u) => u.damage)).toEqual([2, 2]);
    expect([you.units[0].damage, enemy.life, paid]).toEqual([0, 30, 4]);
  });

  it('Reserve Crate gains 1 Supply', () => {
    expect(play('reserve-crate').paid).toBe(-1);
  });
});

describe('each Directive', () => {
  it('Never Surrender gives a friendly unit +0/+1 and Guard for good', () => {
    let { state } = actWith(content, table({ units: ['rifle-squad'] }, {}, content), 0, { type: 'directive', target: 'a1' });
    expect(state.players[0].supply).toBe(8);
    state = actWith(content, state, 0, { type: 'endTurn' }).state;
    expect(unitStats(state.players[0].units[0], content)).toEqual({ strength: 1, toughness: 3, maxToughness: 3, keywords: ['guard'] });
  });

  it('Flanking Strike gives a friendly unit +1 Strength and Blitz this turn', () => {
    const start = { ...table({}, { hand: ['rifle-squad'] }, content), active: 1 as const };
    const { state } = actWith(content, start, 1, { type: 'play', card: 'h1' }, { type: 'directive', target: 'u1' }, { type: 'attack', unit: 'u1', target: 'leader0' });
    expect(state.players[0].life).toBe(28);
    const later = actWith(content, state, 1, { type: 'endTurn' }).state;
    expect(unitStats(later.players[1].units[0], content)).toMatchObject({ strength: 1, keywords: [] });
  });
});
