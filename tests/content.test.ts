/** The real cards, leaders and decks: well formed, as printed in CARDS.md, and each does what its text says. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { content, notes, starterDecks } from '../src/content';
import { contentProblems, noteProblems } from '../src/content/check';
import { KEYWORDS, TERMS, termsOn } from '../src/content/keywords';
import { costOf, legalCommands, unitStats, viewFor, type Card, type Content, type GameState, type OperationCard, type UnitCard } from '../src/engine';
import { actWith, refusal, table, type Side } from './fixture';

const cards = Object.values(content.cards);
const full = content.rules.startingLife;

describe('the content checker', () => {
  it('finds nothing wrong with the real cards and decks', () => {
    expect(contentProblems(content, starterDecks)).toEqual([]);
  });

  /** The real content with one card changed. */
  const spoiled = (id: string, change: (card: Card) => void): Content => {
    const copy = structuredClone(content);
    change(copy.cards[id]);
    return copy;
  };
  const unit = (change: (card: UnitCard) => void) => (card: Card) => change(card as UnitCard);
  const operation = (change: (card: OperationCard) => void) => (card: Card) => change(card as OperationCard);

  it.each<[string, string, (card: Card) => void]>([
    ['an unknown keyword', 'destroyer', unit((c) => c.keywords.push('flying' as never))],
    ['an unknown type', 'destroyer', unit((c) => (c.type = 'cavalry' as never))],
    ['an unknown pool', 'destroyer', (c) => (c.pool = 'caesar')],
    ['a unit with no Toughness', 'destroyer', unit((c) => (c.toughness = 0))],
    ['an unknown effect', 'air-strike', operation((c) => (c.play.effects[0].do = 'smash' as never))],
    ['a number that is not the one in the text', 'air-strike', operation((c) => ((c.play.effects[0] as { amount: number }).amount = 5))],
    ['a target nobody chooses', 'air-strike', operation((c) => delete c.play.target)],
    ['a text without its effect', 'stuka', unit((c) => delete c.deploy)],
    ['an effect without its text', 'destroyer', unit((c) => (c.deploy = { effects: [{ do: 'draw', amount: 1 }] }))],
    ['a promise the card does not keep', 'devils-gardens', operation((c) => c.play.effects.pop())],
    ['a bonus that lasts longer than the text says', 'forced-march', operation((c) => ((c.play.effects[0] as { lasts: string }).lasts = 'forGood'))],
    ['a random pick the text does not mention', 'artillery-barrage', operation((c) => ((c.play.effects[0] as { to: unknown }).to = { random: 'enemyUnit', count: 1 }))],
    ['an always-on effect that does not match', 'afrika-korps', unit((c) => (c.aura!.strength = 2))],
    ['a type the text does not name', 'flak-battery', unit((c) => (c.deploy!.only = { type: 'naval' }))],
    ['a type the text names and the card does not', 'strafing-run', operation((c) => delete c.play.only)],
    ['a discount that is not the one in the text', 'production-line', operation((c) => ((c.play.effects[0] as { amount: number }).amount = 2))],
    ['a discount for another type', 'm4-sherman', unit((c) => ((c.deploy!.effects[0] as { type: string }).type = 'air'))],
    ['a wrong number of units', 'siberian-reserves', operation((c) => ((c.play.effects[0] as { amount: number }).amount = 2))],
    ['damage to the leader the text does not mention', 'motti-tactics', operation((c) => c.play.effects.push({ do: 'damage', amount: 3, to: 'enemyLeader' }))],
    ['a Tank that takes other damage', 'molotov-cocktail', operation((c) => ((c.play.effects[0] as { instead: { amount: number } }).instead.amount = 5))],
    ['a unit made out of nothing', 'requisition', operation((c) => c.play.effects.push({ do: 'deploy', card: 'dragon', amount: 1 }))],
  ])('finds %s', (_, id, change) => {
    expect(contentProblems(spoiled(id, change)).join()).toContain(id);
  });

  it('finds an illegal deck', () => {
    const [first, ...rest] = starterDecks.rommel.cards;
    expect(contentProblems(content, { rommel: { name: 'Short', cards: rest } })).toEqual(['Short: A deck has 30 cards; this one has 29.']);
    expect(contentProblems(content, { churchill: { name: 'Stolen', cards: [first, ...starterDecks.churchill.cards.slice(1)] } }).join()).toContain('cannot use');
  });
});

describe('the notes on the history behind the cards', () => {
  it('there is one for every card, with a source', () => {
    expect(noteProblems(notes, content)).toEqual([]);
  });

  it('finds what is wrong with one', () => {
    const { conscript, ...rest } = notes;
    const wrong = (change: Partial<typeof conscript>) => noteProblems({ ...rest, conscript: { ...conscript, ...change } }, content).join();
    expect(noteProblems(rest, content)).toEqual(['conscript: has no note']);
    expect(wrong({ text: 'Short.' })).toContain('its note has 6 letters');
    expect(wrong({ sources: [] })).toContain('no source');
    expect(wrong({ sources: [{ name: 'A book', url: 'somewhere' }] })).toContain('no address');
    expect(noteProblems({ ...notes, dragon: conscript }, content)).toEqual(['dragon: a note, but no such card']);
  });
});

describe('CARDS.md', () => {
  const text = readFileSync('CARDS.md', 'utf8');
  /** Every row of every card table, by card name, with each cell under its column's heading. */
  const printed = new Map<string, Record<string, string>>();
  let heading: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const cells = line.startsWith('|') ? line.split('|').slice(1, -1).map((c) => c.trim()) : [];
    if (cells[0] === 'Card') heading = cells;
    else if (cells.length === 0) heading = [];
    else if (heading.length > 0 && !cells[0].startsWith('---')) printed.set(cells[0].replace('★ ', ''), { ...Object.fromEntries(heading.map((h, i) => [h, cells[i]])), elite: String(cells[0].startsWith('★')) });
  }

  it('lists 92 cards and the tokens', () => {
    expect(printed.size).toBe(92 + 3);
  });

  it('says the same as the game about every card in it', () => {
    for (const card of cards) {
      const row = printed.get(card.name);
      expect(row, card.name).toBeDefined();
      const { Cost, Type = 'Operation', 'S/T': st = '', Keywords = '', Text, elite } = row!;
      expect({
        cost: card.cost,
        type: card.kind === 'unit' ? card.type : 'operation',
        stats: card.kind === 'unit' ? `${card.strength}/${card.toughness}` : '',
        keywords: card.kind === 'unit' ? card.keywords.map((k) => KEYWORDS[k].name).join(', ') : '',
        text: card.text,
        elite: String(card.elite ?? false),
      }, card.name).toEqual({ cost: Number(Cost), type: Type.toLowerCase(), stats: st, keywords: Keywords, text: Text, elite });
    }
  });

  it('has the same starter decks', () => {
    for (const [leader, deck] of Object.entries(starterDecks)) {
      const line = text.replace(/\r?\n/g, ' ').match(new RegExp(`\\*\\*\\w+, "${deck.name}" \\(30\\):\\*\\* ([^*]+?)(?= \\*\\*| ##)`))?.[1] ?? '';
      const listed = line.trim().split(/, */).map((part) => part.match(/^(\d) (.+)$/)!.slice(1));
      const held = [...new Set(deck.cards)].map((id) => [String(deck.cards.filter((c) => c === id).length), content.cards[id].name]);
      expect(listed.sort(), leader).toEqual(held.sort());
    }
  });
});

describe('explanations', () => {
  it('cover every keyword on a card and every special word in its text', () => {
    const names = (id: string) => termsOn(content.cards[id]).map((t) => t.name);
    expect(names('hms-warspite')).toEqual(['Guard', 'Bombard', 'Deploy']);
    expect(names('devils-gardens')).toEqual(['Suppressed']);
    expect(names('panzergrenadiers')).toEqual(['Blitz']);
    expect(names('mortar-team')).toEqual(['Deploy', 'Suppressed']);
    expect(names('home-guard')).toEqual(['Guard']);
  });

  it('say the same as DESIGN.md', () => {
    const design = readFileSync('DESIGN.md', 'utf8');
    for (const { name, text } of [...Object.values(KEYWORDS), ...Object.values(TERMS)]) {
      if (/^Armor/.test(name)) continue; // One row there covers both sizes of Armor.
      const row = design.match(new RegExp(`\\| \\*\\*${name}:?\\*\\* \\| (.*) \\|`))?.[1] ?? '';
      expect(row.replaceAll('"', '').toLowerCase(), name).toContain(text.replaceAll('"', '').toLowerCase());
    }
  });
});

/** Plays one card from hand, with 10 Supply. */
function play(card: string, target?: string, mine: Side = {}, theirs: Side = {}) {
  const { state } = actWith(content, table({ ...mine, hand: [card, ...(mine.hand ?? [])] }, theirs, content), 0, { type: 'play', card: 'h1', target });
  return { state, you: state.players[0], enemy: state.players[1], paid: 10 - state.players[0].supply };
}
const statsOf = (state: GameState, seat: 0 | 1, i = 0) => unitStats(state.players[seat].units[i], state.players[seat].units, content);
const attack = (state: GameState, unit: string, target: string) => actWith(content, state, 0, { type: 'attack', unit, target }).state;
const big = 'battleship';

describe('each unit', () => {
  it.each(cards.filter((c) => c.kind === 'unit').map((c) => [c.name, c] as const))('%s arrives with the numbers it shows', (_, card) => {
    const { state, paid } = play(card.id);
    expect(paid).toBe(card.cost);
    const { strength, toughness, keywords } = card;
    expect(statsOf(state, 0)).toEqual({ strength, toughness, maxToughness: toughness, keywords });
  });

  it('Combat Engineers deal 1 damage to a unit', () => {
    expect(play('combat-engineers', 'b1', {}, { units: [big] }).enemy.units[0].damage).toBe(1);
  });

  it('Field Medic restores 2 life to a unit or the leader', () => {
    const hurt = { life: 20, units: [{ card: big, damage: 4 }] };
    expect(play('field-medic', 'a1', hurt).you.units[0].damage).toBe(2);
    expect(play('field-medic', 'leader0', hurt).you.life).toBe(22);
  });

  it('Quartermaster draws a card', () => {
    expect(play('quartermaster').you.hand).toHaveLength(1);
  });

  it('Mortar Team suppresses an enemy unit', () => {
    const { state } = play('mortar-team', 'b1', {}, { units: [big] });
    const theirs = actWith(content, state, 0, { type: 'endTurn' }).state;
    expect(refusal(theirs, 1, { type: 'attack', unit: 'b1', target: 'leader0' }, content)).toBe('suppressed');
  });

  it('Anti-Tank Gun deals 3 damage to an enemy Tank and nothing else', () => {
    expect(play('anti-tank-gun', 'b1', {}, { units: ['panzer-iii'] }).enemy.units).toEqual([]);
    expect(() => play('anti-tank-gun', 'b1', {}, { units: [big] })).toThrow('refused');
    expect(() => play('anti-tank-gun', 'a1', { units: ['panzer-iii'] })).toThrow('refused');
  });

  // An enemy of every type, tough enough to survive.
  const everyType = { infantry: 'afrika-korps', tank: 'desert-rats', artillery: 'anti-tank-gun', air: 'lancaster-bomber', naval: big };

  it.each([
    ['sharpshooter', 2, ['infantry']],
    ['torpedo-boat', 4, ['naval']],
    ['flak-battery', 3, ['air']],
    ['anti-tank-gun', 3, ['tank']],
    ['strafing-run', 3, ['infantry', 'tank', 'artillery']],
  ])('%s deals %i damage to an enemy that is %s, and to nothing else', (card, amount, types) => {
    for (const [type, enemy] of Object.entries(everyType)) {
      const use = () => play(card, 'b1', {}, { units: [enemy, big] }).enemy.units[0];
      if (!types.includes(type)) expect(use, type).toThrow('refused');
      else expect(use().card === enemy ? use().damage : 'gone', type).toBe(amount >= (content.cards[enemy] as UnitCard).toughness ? 'gone' : amount);
    }
    expect(() => play(card, 'a1', { units: Object.values(everyType) })).toThrow('refused');
  });

  it('Every type of unit has a common card that hunts it', () => {
    const hunted = cards.filter((c) => c.pool === 'common').map((c) => (c.kind === 'unit' ? c.deploy : c.play)?.only?.type);
    expect(hunted).toEqual(expect.arrayContaining(Object.keys(everyType).filter((t) => t !== 'artillery').concat('land')));
  });

  it('Field Officer gives your other units +1 Strength this turn', () => {
    const { state } = play('field-officer', undefined, { units: ['rifle-squad'] }, { units: ['rifle-squad'] });
    expect([statsOf(state, 0, 0).strength, statsOf(state, 0, 1).strength, statsOf(state, 1).strength]).toEqual([2, 3, 1]);
    expect(statsOf(actWith(content, state, 0, { type: 'endTurn' }).state, 0, 0).strength).toBe(1);
  });

  it.each(['medium-bomber', 'stuka'])('%s deals 2 damage to an enemy unit', (card) => {
    expect(play(card, 'b1', {}, { units: [big] }).enemy.units[0].damage).toBe(2);
    expect(() => play(card, 'a1', { units: [big] })).toThrow('refused');
  });

  it('Lancaster Bomber deals 1 damage to all enemy units', () => {
    const { you, enemy } = play('lancaster-bomber', undefined, { units: [big] }, { units: [big, 'motorcycle-scout', big] });
    expect(enemy.units.map((u) => u.damage)).toEqual([1, 1]);
    expect([you.units[0].damage, enemy.life]).toEqual([0, full]);
  });

  it('HMS Warspite restores 4 life to your leader', () => {
    expect(play('hms-warspite', undefined, { life: 10 }).you.life).toBe(14);
  });

  it('Panzergrenadiers have Blitz while you have a Tank', () => {
    const { state } = play('panzergrenadiers', undefined, { units: ['armored-car'] });
    expect(statsOf(state, 0, 1).keywords).toEqual(['blitz']);
    expect(attack(state, 'u1', 'leader1').players[1].life).toBe(full - 2);
  });

  it('Afrika Korps gives your other units +1 Strength', () => {
    const { state } = play('afrika-korps', undefined, { units: ['armored-car'] }, { units: ['armored-car'] });
    expect([statsOf(state, 0, 0).strength, statsOf(state, 0, 1).strength, statsOf(state, 1).strength]).toEqual([2, 4, 1]);
  });

  it('Liberty Ship draws a card', () => {
    expect(play('liberty-ship').you.hand).toHaveLength(1);
  });

  it('M4 Sherman makes your next Tank cost 1 less', () => {
    const { state, you } = play('m4-sherman', undefined, { hand: ['p-51-mustang', 'heavy-tank'] });
    expect(you.hand.map((held) => costOf(held, you.discounts, content))).toEqual([4, 5]);
    expect(actWith(content, state, 0, { type: 'play', card: 'h3' }).state.players[0].discounts).toEqual([]);
  });

  it.each(['uss-enterprise', 'simo-hayha'])('%s deals 2 damage to a random enemy unit at the end of your turn', (card) => {
    const { state } = play(card, undefined, {}, { units: [big, big] });
    const { players } = actWith(content, state, 0, { type: 'endTurn' }).state;
    expect(players[1].units.map((u) => u.damage).sort()).toEqual([0, 2]);
    expect(players[1].life).toBe(full);
  });

  it('Conscript Squad leaves a Conscript behind', () => {
    const after = attack(table({ units: ['conscript-squad'] }, { units: [big] }, content), 'a1', 'b1');
    expect(after.players[0].units.map((u) => u.card)).toEqual(['conscript']);
  });

  it('Partisans deal 1 damage to a random enemy unit when destroyed', () => {
    const after = attack(table({ units: ['partisans'] }, { units: [big] }, content), 'a1', 'b1');
    expect([after.players[0].units.length, after.players[1].units[0].damage]).toEqual([0, 2 + 1]);
  });

  it('Katyusha Battery deals 1 damage to all enemy units', () => {
    const { you, enemy } = play('katyusha-battery', undefined, { units: [big] }, { units: [big, big] });
    expect([you, enemy].map((side) => side.units.map((u) => u.damage))).toEqual([[0, 0], [1, 1]]);
  });

  it('Shock Army brings two Conscripts', () => {
    expect(play('shock-army').you.units.map((u) => u.card)).toEqual(['shock-army', 'conscript', 'conscript']);
  });

  it("Pavlov's House is whole again at the end of your turn", () => {
    const start = table({ units: [{ card: 'pavlovs-house', damage: 5 }, { card: big, damage: 5 }] }, {}, content);
    expect(actWith(content, start, 0, { type: 'endTurn' }).state.players[0].units.map((u) => u.damage)).toEqual([0, 5]);
  });

  it('Kate Torpedo Bomber deals 2 damage to an enemy unit or the enemy leader', () => {
    expect(play('kate-torpedo-bomber', 'b1', {}, { units: [big] }).enemy.units[0].damage).toBe(2);
    expect(play('kate-torpedo-bomber', 'leader1').enemy.life).toBe(full - 2);
  });

  it('Carrier Akagi adds 1 damage to your Directive', () => {
    const start = table({ leader: 'yamamoto', units: ['carrier-akagi'] }, { units: [big] }, content);
    expect(actWith(content, start, 0, { type: 'directive', target: 'b1' }).state.players[1].units[0].damage).toBe(2);
    expect(actWith(content, start, 0, { type: 'directive', target: 'leader1' }).state.players[1].life).toBe(full - 2);
  });

  it('Lotta Svärd Medics restore 1 life to your units and your leader at the end of your turn', () => {
    const start = table({ life: 10, units: ['lotta-svard-medics', { card: big, damage: 3 }] }, { units: [{ card: big, damage: 3 }] }, content);
    const { players } = actWith(content, start, 0, { type: 'endTurn' }).state;
    expect([players[0].units[1].damage, players[0].life, players[1].units[0].damage]).toEqual([2, 11, 3]);
  });

  // What the units with nothing but keywords do in a fight. The defender is a Battleship, 7/8 with Bombard.
  it.each([
    ['field-gun', 3, 0],
    ['cruiser', 5, 0],
    ['battleship', 7, 0],
    ['lancaster-bomber', 4, 0],
    ['88-mm-gun', 4, 0],
    ['heavy-tank', 6, 'gone'],
    ['desert-rats', 4, 'gone'],
    ['b-17-flying-fortress', 4, 0],
    ['katyusha-battery', 3, 0],
    ['yamato', 'gone', 0],
  ])('%s attacks a Battleship: it takes %i and the attacker %s', (card, dealt, back) => {
    const after = attack(table({ units: [card] }, { units: [big] }, content), 'a1', 'b1');
    expect([after.players[1].units[0]?.damage ?? 'gone', after.players[0].units[0]?.damage ?? 'gone']).toEqual([dealt, back]);
  });

  it.each([
    ['medium-tank', 3],
    ['matilda-ii', 3],
    ['heavy-tank', 3],
    ['tiger-i', 2],
    ['entrenched-infantry', 0],
    ['101st-airborne', 0],
    ['us-marines', 0],
    ['yukikaze', 0],
    ['b-17-flying-fortress', 3],
    ['t-34', 3],
    ['captured-t-26', 3],
    ['yamato', 3],
  ])('%s takes %i when an Air Strike hits it', (card, taken) => {
    const damage = play('air-strike', 'b1', {}, { units: [card] }).enemy.units[0]?.damage ?? 'gone';
    expect(damage).toBe(taken >= (content.cards[card] as UnitCard).toughness ? 'gone' : taken);
  });

  it.each(['spitfire-squadron', '88-mm-gun', 'brewster-squadron', 'sissi-rangers', 'ski-patrol'])('%s hits first when attacked', (card) => {
    const after = attack(table({ units: ['light-tank'] }, { units: [{ card, lost: ['concealed'] }] }, content), 'a1', 'b1');
    expect([after.players[0].units.length, after.players[1].units[0].damage]).toEqual([0, 0]);
  });

  it.each([['desert-rats', 2], ['tiger-i', 4], ['us-marines', 2]])('%s sends %i through to the leader past a Rifle Squad', (card, beyond) => {
    expect(attack(table({ units: [card] }, { units: ['rifle-squad'] }, content), 'a1', 'b1').players[1].life).toBe(full - beyond);
  });

  it.each(['commandos', 'partisans', 'night-witches', 'submarine-i-19', 'sissi-rangers', 'simo-hayha'])('%s cannot be chosen until it attacks', (card) => {
    expect(() => play('air-strike', 'b1', {}, { units: [card, big] })).toThrow('Concealed');
  });

  it.each(['home-guard', 'machine-gun-nest', 'destroyer', 'entrenched-infantry', 'matilda-ii', 'hms-warspite', 'pavlovs-house', 'mannerheim-line'])('%s must be attacked first', (card) => {
    expect(refusal(table({ units: ['rifle-squad'] }, { units: [card] }, content), 0, { type: 'attack', unit: 'a1', target: 'leader1' }, content)).toBe('guarded');
  });

  it.each(['motorcycle-scout', 'fighter-patrol', 'light-tank', 'spitfire-squadron', 'armored-car', 'panzer-iii', 'p-51-mustang', '101st-airborne', 'a6m-zero'])('%s attacks at once', (card) => {
    expect(attack(play(card).state, 'u1', 'leader1').players[1].life).toBe(full - (content.cards[card] as UnitCard).strength);
  });
});

describe('each operation', () => {
  it('costs what it says', () => {
    for (const card of cards) {
      if (card.kind !== 'operation' || card.id === 'reserve-crate') continue;
      const start = attack(table({ hand: [card.id, 'tiger-i'], units: [big, big], life: 20, maxSupply: 9, supply: 10 }, { units: ['heavy-tank', big] }, content), 'a1', 'b2');
      const command = legalCommands(viewFor(start, 0), content).find((c) => c.type === 'play' && c.card === 'h1')!;
      expect(actWith(content, start, 0, command).state.players[0].supply, card.name).toBe(10 - card.cost);
    }
  });

  it('Field Repairs restores 5 life to a unit or the leader', () => {
    expect(play('field-repairs', 'leader0', { life: 12 }).you.life).toBe(17);
    expect(play('field-repairs', 'a1', { units: [{ card: big, damage: 7 }] }).you.units[0].damage).toBe(2);
  });

  it('Forced March gives a friendly unit +4 Strength this turn', () => {
    const { state } = play('forced-march', 'a1', { units: ['rifle-squad'] });
    expect(attack(state, 'a1', 'leader1').players[1].life).toBe(full - 5);
    expect(statsOf(actWith(content, state, 0, { type: 'endTurn' }).state, 0).strength).toBe(1);
  });

  it('Fortify gives a friendly unit +1/+3 and Guard for good', () => {
    const { state } = play('fortify', 'a1', { units: ['rifle-squad'] });
    expect(statsOf(actWith(content, state, 0, { type: 'endTurn' }).state, 0)).toEqual({ strength: 2, toughness: 5, maxToughness: 5, keywords: ['guard'] });
  });

  it('Smoke Screen suppresses two random enemy units', () => {
    const { enemy } = play('smoke-screen', undefined, {}, { units: [big, 'commandos', big] });
    expect(enemy.units.filter((u) => u.suppressedOn === 10)).toHaveLength(2);
  });

  it('Air Strike deals 4 damage to a unit', () => {
    expect(play('air-strike', 'b1', {}, { units: [big] }).enemy.units[0].damage).toBe(4);
    expect(play('air-strike', 'a1', { units: [big] }).you.units[0].damage).toBe(4);
  });

  it('Requisition draws 2 cards', () => {
    expect(play('requisition').you.hand).toHaveLength(2);
  });

  it('Artillery Barrage deals 2 damage to all enemy units', () => {
    const { you, enemy } = play('artillery-barrage', undefined, { units: [big] }, { units: [big, 'rifle-squad', big] });
    expect(enemy.units.map((u) => u.damage)).toEqual([2, 2]);
    expect([you.units[0].damage, enemy.life]).toEqual([0, full]);
  });

  it('Direct Hit destroys an enemy unit, whatever protects it', () => {
    expect(play('direct-hit', 'b1', {}, { units: ['entrenched-infantry'] }).enemy.units).toEqual([]);
    expect(play('direct-hit', 'b1', {}, { units: [big] }).enemy.units).toEqual([]);
  });

  it('Operation Dynamo returns a friendly unit, and it costs 2 less', () => {
    const { state, you } = play('operation-dynamo', 'a1', { units: [{ card: 'desert-rats', damage: 3 }] });
    expect(you.units).toEqual([]);
    const { players } = actWith(content, state, 0, { type: 'play', card: you.hand[0].id }).state;
    expect([players[0].units[0].damage, players[0].supply]).toEqual([0, 10 - 2 - 2]);
  });

  it('Their Finest Hour gives your units +0/+2 and Guard', () => {
    const { state } = play('their-finest-hour', undefined, { units: ['rifle-squad', 'commandos'] }, { units: ['rifle-squad'] });
    expect(statsOf(state, 0, 0)).toEqual({ strength: 1, toughness: 4, maxToughness: 4, keywords: ['guard'] });
    expect(statsOf(state, 0, 1)).toEqual({ strength: 2, toughness: 5, maxToughness: 5, keywords: ['concealed', 'guard'] });
    expect(statsOf(state, 1).keywords).toEqual([]);
  });

  it('Bletchley Park draws 3 cards and restores 4 life to your leader', () => {
    const { you } = play('bletchley-park', undefined, { life: 10 });
    expect([you.hand.length, you.life]).toEqual([3, 14]);
  });

  it('Captured Fuel draws a card, or 2 if an enemy unit was destroyed this turn', () => {
    expect(play('captured-fuel').you.hand).toHaveLength(1);
    const { state } = play('air-strike', 'b1', { hand: ['captured-fuel'] }, { units: ['rifle-squad'] });
    expect(actWith(content, state, 0, { type: 'play', card: 'h2' }).state.players[0].hand).toHaveLength(2);
  });

  it("Devil's Gardens deals 2 damage to an enemy unit and suppresses it", () => {
    expect(play('devils-gardens', 'b1', {}, { units: [big] }).enemy.units[0]).toMatchObject({ damage: 2, suppressedOn: 10 });
    expect(play('devils-gardens', 'b1', {}, { units: ['rifle-squad'] }).enemy.units).toEqual([]);
  });

  it('Relentless Advance lets a friendly unit that has attacked attack again', () => {
    const once = attack(table({ hand: ['relentless-advance'], units: ['light-tank'] }, {}, content), 'a1', 'leader1');
    const { state } = actWith(content, once, 0, { type: 'play', card: 'h1', target: 'a1' });
    expect(attack(state, 'a1', 'leader1').players[1].life).toBe(full - 6);
  });

  it('War Bonds raise your maximum Supply by 1, from your next turn on', () => {
    const { state, you } = play('war-bonds', undefined, { maxSupply: 6, supply: 10 });
    expect([you.maxSupply, you.supply]).toEqual([7, 8]);
    const round = actWith(content, actWith(content, state, 0, { type: 'endTurn' }).state, 1, { type: 'endTurn' }).state;
    expect(round.players[0].supply).toBe(8);
  });

  it('Production Line makes the units in your hand cost 1 less, and nothing else', () => {
    const { you } = play('production-line', undefined, { hand: ['m4-sherman', 'air-strike', 'yamato'] });
    expect(you.hand.map((held) => costOf(held, [], content))).toEqual([2, 3, 8]);
  });

  it('Operation Overlord deploys three 3/3 GI Squads that attack at once', () => {
    const { state, you } = play('operation-overlord');
    expect(you.units.map((u) => u.card)).toEqual(['gi-squad', 'gi-squad', 'gi-squad']);
    expect(statsOf(state, 0, 2)).toMatchObject({ strength: 3, toughness: 3 });
    expect(attack(state, 'u3', 'leader1').players[1].life).toBe(full - 3);
  });

  it('Ura! gives your units +2 Strength this turn', () => {
    const { state } = play('ura', undefined, { units: ['conscript', big] }, { units: [big] });
    const strength = (s: GameState) => [statsOf(s, 0, 0).strength, statsOf(s, 0, 1).strength, statsOf(s, 1).strength];
    expect(strength(state)).toEqual([3, 9, 7]);
    expect(strength(actWith(content, state, 0, { type: 'endTurn' }).state)).toEqual([1, 7, 7]);
  });

  it('Siberian Reserves deploy three Conscripts', () => {
    expect(play('siberian-reserves').you.units.map((u) => u.card)).toEqual(['conscript', 'conscript', 'conscript']);
  });

  it('Operation Bagration gives your units +3 Strength and Overrun this turn', () => {
    const { state } = play('operation-bagration', undefined, { units: ['conscript'] }, { units: ['conscript'] });
    expect(attack(state, 'a1', 'b1').players[1].life).toBe(full - 3);
    expect(statsOf(actWith(content, state, 0, { type: 'endTurn' }).state, 0)).toMatchObject({ strength: 1, keywords: [] });
  });

  it('Long Lance Torpedo deals 3 damage to an enemy unit or the enemy leader', () => {
    expect(play('long-lance-torpedo', 'b1', {}, { units: [big] }).enemy.units[0].damage).toBe(3);
    expect(play('long-lance-torpedo', 'leader1').enemy.life).toBe(full - 3);
    expect(() => play('long-lance-torpedo', 'a1', { units: [big] })).toThrow('refused');
    expect(() => play('long-lance-torpedo', 'leader0')).toThrow('refused');
  });

  it('Night Action gives a friendly unit +2/+1 and Concealed for good', () => {
    const { state } = play('night-action', 'a1', { units: ['rifle-squad'] });
    expect(statsOf(actWith(content, state, 0, { type: 'endTurn' }).state, 0)).toEqual({ strength: 3, toughness: 3, maxToughness: 3, keywords: ['concealed'] });
  });

  it('Decisive Battle deals 3 damage to all units, including yours', () => {
    const { you, enemy } = play('decisive-battle', undefined, { units: [big, 'rifle-squad'] }, { units: ['rifle-squad', big] });
    expect([you, enemy].map((side) => side.units.map((u) => u.damage))).toEqual([[3], [3]]);
    expect([you.life, enemy.life]).toEqual([full, full]);
  });

  it('Dawn Raid deals 3 damage to an enemy unit and 3 to the enemy leader', () => {
    const { enemy } = play('dawn-raid', 'b1', {}, { units: [big] });
    expect([enemy.units[0].damage, enemy.life]).toEqual([3, full - 3]);
    expect(() => play('dawn-raid', undefined)).toThrow('refused');
  });

  it('Molotov Cocktail deals 2 damage to a unit, or 4 to a Tank', () => {
    expect(play('molotov-cocktail', 'b1', {}, { units: [big] }).enemy.units[0].damage).toBe(2);
    expect(play('molotov-cocktail', 'b1', {}, { units: ['tiger-i'] }).enemy.units[0].damage).toBe(4 - 2);
    expect(play('molotov-cocktail', 'a1', { units: [big] }).you.units[0].damage).toBe(2);
  });

  it('Motti Tactics deal 3 damage to an enemy unit and suppress it', () => {
    expect(play('motti-tactics', 'b1', {}, { units: [big] }).enemy.units[0]).toMatchObject({ damage: 3, suppressedOn: 10 });
  });

  it('Deep Winter suppresses all enemy units', () => {
    const { you, enemy } = play('deep-winter', undefined, { units: [big] }, { units: [big, 'commandos', big] });
    expect([you, enemy].map((side) => side.units.map((u) => u.suppressedOn))).toEqual([[0], [10, 10, 10]]);
  });

  it('Reserve Crate gives a friendly unit +1/+2 for good', () => {
    const { state, paid } = play('reserve-crate', 'a1', { units: ['rifle-squad'] });
    expect(paid).toBe(0);
    expect(statsOf(actWith(content, state, 0, { type: 'endTurn' }).state, 0)).toMatchObject({ strength: 2, toughness: 4 });
  });
});

describe('each Directive', () => {
  it('Never Surrender gives a friendly unit +0/+1 and Guard for good', () => {
    let { state } = actWith(content, table({ units: ['rifle-squad'] }, {}, content), 0, { type: 'directive', target: 'a1' });
    expect(state.players[0].supply).toBe(8);
    state = actWith(content, state, 0, { type: 'endTurn' }).state;
    expect(statsOf(state, 0)).toEqual({ strength: 1, toughness: 3, maxToughness: 3, keywords: ['guard'] });
  });

  it('Flanking Strike gives a friendly unit +1 Strength and Blitz this turn', () => {
    const start = { ...table({}, { hand: ['rifle-squad'] }, content), active: 1 as const };
    const { state } = actWith(content, start, 1, { type: 'play', card: 'h1' }, { type: 'directive', target: 'u1' }, { type: 'attack', unit: 'u1', target: 'leader0' });
    expect(state.players[0].life).toBe(full - 2);
    const later = actWith(content, state, 1, { type: 'endTurn' }).state;
    expect(statsOf(later, 1)).toMatchObject({ strength: 1, keywords: [] });
  });

  const use = (leader: string, target?: string, mine: Side = {}, theirs: Side = {}) => actWith(content, table({ leader, ...mine }, theirs, content), 0, { type: 'directive', target }).state;

  it('Lend-Lease makes your next unit cost 2 less, in a later turn too', () => {
    const { discounts, supply, hand } = use('roosevelt', undefined, { hand: ['air-strike', 'heavy-tank'] }).players[0];
    expect([supply, ...hand.map((held) => costOf(held, discounts, content))]).toEqual([8, 3, 4]);
    const later = actWith(content, use('roosevelt'), 0, { type: 'endTurn' }).state;
    expect(later.players[0].discounts).toEqual([{ amount: 2 }]);
  });

  it('Call Up Reserves deploys a Conscript', () => {
    const state = use('zhukov');
    expect(state.players[0].units.map((u) => u.card)).toEqual(['conscript']);
    expect(statsOf(state, 0)).toMatchObject({ strength: 1, toughness: 1 });
  });

  it('Carrier Strike deals 1 damage to an enemy unit or the enemy leader', () => {
    expect(use('yamamoto', 'b1', {}, { units: [big] }).players[1].units[0].damage).toBe(1);
    expect(use('yamamoto', 'leader1').players[1].life).toBe(full - 1);
  });

  it('Whiteout takes 2 Strength from an enemy unit until your next turn', () => {
    const state = use('mannerheim', 'b1', {}, { units: [big] });
    const theirs = actWith(content, state, 0, { type: 'endTurn' }).state;
    expect([statsOf(state, 1).strength, statsOf(theirs, 1).strength]).toEqual([5, 5]);
    expect(statsOf(actWith(content, theirs, 1, { type: 'endTurn' }).state, 1).strength).toBe(7);
  });
});
