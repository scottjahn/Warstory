/** Decks the player builds: what fits in them, the codes they travel in, and how they are kept. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { biographies, codeNumbers, content, starterDecks } from '../src/content';
import { canAdd, canUse, copiesAllowed, deckProblems, nextInt, seedRng } from '../src/engine';
import { deckCode, deckText, readDeckCode } from '../src/game/deckCode';
import { chosenDeck, deckBox, freeName, NAME_LENGTH, type SavedDeck } from '../src/game/decks';
import { loadChoices, type Storage } from '../src/game/saves';
import { randomDeck } from '../src/runner/decks';
import { cardsOf, FIRST } from './oldDecks';

const leaders = Object.keys(content.leaders);
const sorted = (cards: string[]) => [...cards].sort();
const cardsIn = (code: string) => {
  const read = readDeckCode(code);
  if ('problem' in read) throw new Error(read.problem);
  return read.deck;
};
const problemWith = (code: string) => (readDeckCode(code) as { problem?: string }).problem;

function store(entries: Record<string, string> = {}): Storage & { entries: Record<string, string> } {
  return { entries, getItem: (key) => entries[key] ?? null, setItem: (key, value) => void (entries[key] = value), removeItem: (key) => void delete entries[key] };
}

describe('what fits in a deck', () => {
  it('adding only what is allowed always ends in a legal deck', () => {
    const cards = Object.values(content.cards);
    for (let seed = 0; seed < 40; seed++) {
      const rng = seedRng(seed);
      const leader = leaders[seed % leaders.length];
      const deck: string[] = [];
      for (let tries = 0; tries < 600; tries++) {
        const card = cards[nextInt(rng, 0, cards.length - 1)];
        const [before, after] = [deckProblems(deck, leader, content), deckProblems([...deck, card.id], leader, content)];
        // It may be added exactly when that breaks no rule, apart from the deck not being full yet.
        const breaks = after.some((problem) => !problem.startsWith('A deck has')) || deck.length === content.rules.deckSize;
        expect(canAdd(deck, leader, card, content), `${card.id} to ${deck.length} cards`).toBe(!breaks);
        if (!breaks) deck.push(card.id);
        else expect(before.length).toBeLessThanOrEqual(1);
      }
      expect(deckProblems(deck, leader, content)).toEqual([]);
    }
  });

  it('there are enough cards for a leader, and no token among them', () => {
    for (const leader of leaders) {
      const usable = Object.values(content.cards).filter((card) => canUse(leader, card));
      expect(usable.some((card) => card.pool === 'token')).toBe(false);
      expect(usable.reduce((n, card) => n + copiesAllowed(card, content), 0)).toBeGreaterThan(content.rules.deckSize);
    }
  });
});

describe('deck codes', () => {
  it('from version 0.5 still give the same decks', () => {
    for (const [leader, { code, cards }] of Object.entries(FIRST)) {
      const deck = cardsOf(cards);
      expect(cardsIn(code), leader).toEqual({ leader, cards: expect.arrayContaining(deck) });
      expect(sorted(cardsIn(code).cards)).toEqual(sorted(deck));
    }
  });

  it('never give a card or leader another number', () => {
    // The numbers of version 0.5, in order. New ones go after these; never change this list.
    const cards =
      'rifle-squad combat-engineers motorcycle-scout veteran-infantry machine-gun-nest field-medic quartermaster ' +
      'fighter-patrol sharpshooter torpedo-boat light-tank field-gun mortar-team entrenched-infantry flak-battery ' +
      'medium-tank anti-tank-gun field-officer destroyer medium-bomber heavy-tank cruiser battleship field-repairs ' +
      'forced-march fortify smoke-screen strafing-run air-strike requisition artillery-barrage direct-hit home-guard ' +
      'commandos operation-dynamo spitfire-squadron desert-rats matilda-ii their-finest-hour bletchley-park ' +
      'lancaster-bomber hms-warspite armored-car panzergrenadiers captured-fuel devils-gardens panzer-iii ' +
      'relentless-advance 88-mm-gun stuka afrika-korps tiger-i';
    expect(codeNumbers.cards.slice(0, 52)).toEqual(cards.split(' '));
    expect(codeNumbers.leaders.slice(0, 2)).toEqual(['churchill', 'rommel']);
  });

  it('have a number for every leader and every card that can be in a deck', () => {
    expect([...codeNumbers.leaders].sort()).toEqual([...leaders].sort());
    expect([...codeNumbers.cards].sort()).toEqual(Object.values(content.cards).filter((c) => c.pool !== 'token').map((c) => c.id).sort());
  });

  it('give back any deck, finished or not', () => {
    for (let seed = 0; seed < 200; seed++) {
      const { leader, deck } = randomDeck(leaders[seed % leaders.length], seed);
      for (const cards of [deck, deck.slice(0, seed % 30), []]) {
        const read = cardsIn(deckCode(leader, cards));
        expect(read.leader).toBe(leader);
        expect(sorted(read.cards)).toEqual(sorted(cards));
      }
      expect(deckCode(leader, [...deck].reverse()), 'the order makes no difference').toBe(deckCode(leader, deck));
      expect(deckCode(leader, deck).length).toBeLessThan(60);
    }
  });

  it('are found in a message, with the name of the deck', () => {
    const { cards } = starterDecks.rommel;
    const text = deckText('Tanks "R" us', 'rommel', cards);
    expect(cardsIn(`Try this one!\n${text}\nSee you at 5`)).toMatchObject({ leader: 'rommel', name: 'Tanks "R" us' });
    expect(cardsIn(deckCode('rommel', cards))).not.toHaveProperty('name');
  });

  it('may be typed by hand, in small letters and with the usual mix-ups', () => {
    const code = deckCode('churchill', starterDecks.churchill.cards);
    expect(cardsIn(code.toLowerCase())).toEqual(cardsIn(code));
    expect(cardsIn(`WS-${code.slice(3).replaceAll('0', 'O').replaceAll('1', 'l')}`)).toEqual(cardsIn(code));
  });

  it.each(Object.values(FIRST))('are refused when any letter is wrong or missing ($code)', ({ code }) => {
    const wrong = 'Part of this code is missing or wrong. Copy it again, all of it.';
    for (let i = 3; i < code.length; i++) {
      for (const letter of ['7', 'K', 'U']) {
        if (code[i] === letter) continue;
        const read = readDeckCode(code.slice(0, i) + letter + code.slice(i + 1));
        // The end of the last letter may be filling, which changes nothing about the deck.
        if (i === code.length - 1 && 'deck' in read) expect(read).toEqual(readDeckCode(code));
        else expect(read, `${letter} at ${i}`).toEqual({ problem: wrong });
      }
      if (i > 11) expect(problemWith(code.slice(0, i)), `cut at ${i}`).toBe(wrong);
    }
    for (const nothing of ['', 'hello', 'WS-', 'WS-12']) expect(problemWith(nothing)).toMatch(/no deck code/);
  });

  it('work past card number 127, and say so when they come from a newer version', () => {
    const { cards } = codeNumbers;
    const known = cards.length;
    const deck = [...starterDecks.rommel.cards.slice(3), 'card-200', 'card-300', 'card-300'];
    let code = '';
    try {
      for (let n = known; n <= 300; n++) cards.push(`card-${n}`);
      code = deckCode('rommel', deck);
      expect(sorted(cardsIn(code).cards)).toEqual(sorted(deck));
    } finally {
      cards.length = known;
    }
    expect(problemWith(code)).toMatch(/newer version/);
  });
});

describe('kept decks', () => {
  const tanks = { leader: 'rommel', name: 'Tanks', cards: ['tiger-i', 'panzer-iii'] };
  afterEach(() => vi.useRealTimers());

  it('are still there the next time, with their changes', () => {
    const storage = store();
    const box = deckBox(storage);
    const [first, second] = [box.add(tanks), box.add({ ...tanks, name: 'More tanks' })];
    expect(first).not.toBe(second);
    box.change(first, { cards: ['tiger-i'] });
    box.change(first, { name: 'One tank' });
    box.remove(second);
    expect(deckBox(storage).getSnapshot()).toEqual({ decks: [{ id: first, leader: 'rommel', name: 'One tank', cards: ['tiger-i'] }], kept: true });
  });

  it('never share an id, even when made at the same moment', () => {
    vi.useFakeTimers();
    const box = deckBox(store());
    expect(new Set(Array.from({ length: 20 }, () => box.add(tanks))).size).toBe(20);
  });

  it('are not lost to another window that is open at the same time', () => {
    const storage = store();
    const [one, two] = [deckBox(storage), deckBox(storage)];
    one.add({ ...tanks, name: 'From one' });
    two.add({ ...tanks, name: 'From two' });
    one.add({ ...tanks, name: 'One again' });
    expect(deckBox(storage).getSnapshot().decks.map((deck) => deck.name)).toEqual(['From one', 'From two', 'One again']);
  });

  it('go on without storage, and say that they are not kept', () => {
    const full = { ...store(), setItem: () => { throw new Error('full'); } };
    for (const storage of [null, full]) {
      const box = deckBox(storage);
      const id = box.add(tanks);
      box.change(id, { name: 'Changed' });
      box.add(tanks);
      expect(box.getSnapshot()).toMatchObject({ kept: false, decks: [{ name: 'Changed' }, { name: 'Tanks' }] });
    }
  });

  it('leave alone what this version does not understand', () => {
    const odd = [{ id: 'x', shape: 'of things to come' }, 7, null, { id: 'y', leader: 'rommel', name: 'Broken', cards: [1] }];
    const storage = store({ 'warstory.decks': JSON.stringify(odd) });
    const box = deckBox(storage);
    expect(box.getSnapshot().decks).toEqual([]);
    box.add(tanks);
    expect(JSON.parse(storage.entries['warstory.decks'])).toEqual([...odd, expect.objectContaining(tanks)]);
    for (const bad of ['nonsense', '{}', 'null', '7']) expect(deckBox(store({ 'warstory.decks': bad })).getSnapshot().decks, bad).toEqual([]);
  });

  it('from version 0.5 can still be read', () => {
    // Written by version 0.5.0. Never change this text; make the new version read it.
    const text = '[{"leader":"rommel","name":"Tanks","cards":["tiger-i","panzer-iii"],"id":"mxzf3g51"}]';
    expect(deckBox(store({ 'warstory.decks': text })).getSnapshot().decks).toEqual([{ ...tanks, id: 'mxzf3g51' }]);
  });
});

describe('the deck to play with', () => {
  const mine: SavedDeck = { id: 'a1', leader: 'rommel', name: 'Tanks', cards: [] };

  it('is the one picked for that leader, and the starter deck where there is none', () => {
    expect(chosenDeck('rommel', 'a1', [mine])).toBe(mine);
    for (const id of [undefined, '', 'deleted']) expect(chosenDeck('rommel', id, [mine])).toBe(starterDecks.rommel);
    expect(chosenDeck('churchill', 'a1', [mine])).toBe(starterDecks.churchill);
  });

  it('is the starter deck after choices made in an older version', () => {
    const storage = store({ 'warstory.choices': '{"you":"rommel","opponent":"churchill","level":"hard"}' });
    expect(loadChoices(content, storage)).toEqual({ you: 'rommel', opponent: 'churchill', level: 'hard', decks: {} });
  });
});

describe('names for new decks', () => {
  const named = (...names: string[]): SavedDeck[] => names.map((name) => ({ id: name, leader: 'rommel', name, cards: [] }));
  it.each<[string | undefined, string[], string]>([
    [undefined, [], 'Deck 1'],
    [undefined, ['Deck 1', 'Deck 2'], 'Deck 3'],
    ['Tanks', [], 'Tanks'],
    ['Tanks', ['Tanks', 'Tanks 2'], 'Tanks 3'],
    ['Desert Fox', [], 'Desert Fox 2'],
    ['A name that is far too long to fit', [], 'A name that is far too lo'.slice(0, NAME_LENGTH)],
    ['A name that is far too long to fit', ['A name that is far too l'], 'A name that is far too 2'],
  ])('%s beside %j is "%s"', (wanted, others, name) => {
    expect(freeName('rommel', named(...others), wanted)).toBe(name);
    expect(name.length).toBeLessThanOrEqual(NAME_LENGTH);
  });
});

describe('a leader', () => {
  it('has a starter deck, weights for the computer player, a mark and colours', async () => {
    const { readFileSync } = await import('node:fs');
    const { NATION_MARKS } = await import('../src/ui/icons');
    const { default: weights } = await import('../src/ai/weights.json');
    const [page, battle] = ['src/ui/styles.css', 'src/ui/battle/battle.css'].map((file) => readFileSync(file, 'utf8'));
    for (const id of leaders) {
      expect([starterDecks[id], NATION_MARKS[id], Object.keys(weights.leaders).includes(id)].every(Boolean), id).toBe(true);
      expect(page, id).toMatch(new RegExp(`--${id}: #`));
      expect(battle, id).toContain(`.you-${id} {`);
      expect(battle, id).toContain(`.against-${id} {`);
    }
  });
});

describe('biographies', () => {
  it('there is one for every leader, with sources in CARDS.md', async () => {
    const { readFileSync } = await import('node:fs');
    const sources = readFileSync('CARDS.md', 'utf8').split('### Sources for the biographies')[1] ?? '';
    expect(Object.keys(biographies).sort()).toEqual([...leaders].sort());
    for (const [leader, { years, role, style, text }] of Object.entries(biographies)) {
      expect(years).toMatch(/^\d{4}–\d{4}$/);
      expect([role, style, ...text].every((part) => part.length > 20)).toBe(true);
      expect(sources, leader).toContain(content.leaders[leader].name);
    }
  });
});
