// @vitest-environment jsdom
/** Builds decks through the real screens, finding everything by the names a screen reader would say. */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { content, starterDecks } from '../../src/content';
import { deckCode, deckText, readDeckCode } from '../../src/game/deckCode';
import { deckBox } from '../../src/game/decks';
import { loadBattle } from '../../src/game/saves';
import { open as goTo } from '../../src/ui/address';
import { App } from '../../src/ui/App';

const nameOf = (el: Element): string => el.getAttribute('aria-label') ?? el.textContent ?? '';
const buttons = () => [...document.querySelectorAll('button')];
const find = (pattern: RegExp) => buttons().find((b) => !b.disabled && pattern.test(nameOf(b)));
function press(pattern: RegExp): void {
  const button = find(pattern);
  if (!button) throw new Error(`No button like ${pattern}. There are: ${buttons().map((b) => nameOf(b) + (b.disabled ? ' (off)' : '')).join(' | ')}`);
  fireEvent.click(button);
}
const show = () => render(<StrictMode><App pace="instant" seed={() => 1} /></StrictMode>);
const decks = () => deckBox(localStorage).getSnapshot().decks;
const put = (leader: string, name: string, cards: string[]) => deckBox(localStorage).add({ leader, name, cards });
const saved = () => loadBattle(content, localStorage);
const lead = (leader: string) => fireEvent.click(within(screen.getByRole('group', { name: 'You lead' })).getByText(leader));
const rows = () => buttons().map(nameOf).filter((name) => name.startsWith('About ')).map((name) => name.slice(6, name.indexOf(':')));
const status = () => screen.getByRole('status').textContent;
const startButton = () => buttons().find((b) => /^Start battle/.test(nameOf(b)))!;
const fox = starterDecks.rommel.cards;

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '', '/');
});
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

describe('building a deck', () => {
  it('goes from an empty deck to a battle with exactly those cards', () => {
    show();
    lead('Rommel');
    press(/^Leader and decks$/);
    press(/^Build a new deck$/);
    expect(status()).toBe('A deck has 30 cards; this one has 0.');
    expect(find(/^Play with this deck$/)).toBeUndefined();
    fireEvent.change(screen.getByRole('textbox', { name: 'Deck name' }), { target: { value: 'My tanks' } });
    // Two of everything from the top, until it is full.
    for (let i = 0; i < 30; i++) press(/^Add /);
    expect(screen.getByLabelText('30 of 30 cards')).toBeTruthy();
    expect(find(/^Add /), 'nothing more fits').toBeUndefined();
    expect(status()).toMatch(/^Ready to play/);
    const [mine] = decks();
    expect(mine).toMatchObject({ leader: 'rommel', name: 'My tanks' });

    press(/^Play with this deck$/);
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Deck' }).selectedOptions[0].textContent).toBe('My tanks');
    press(/^Start battle/);
    const record = saved()!.record!;
    expect(record.players[0]).toEqual({ leader: 'rommel', deck: mine.cards });
    expect(record.players[1]).toEqual({ leader: 'churchill', deck: starterDecks.churchill.cards });
  });

  it('allows two of a card, one of an Elite card, and counts them', () => {
    show();
    press(/^Leader and decks$/);
    press(/^Build a new deck$/);
    press(/^Add Rifle Squad$/);
    press(/^Add Rifle Squad$/);
    expect(find(/^Add Rifle Squad$/)).toBeUndefined();
    press(/^Add HMS Warspite$/);
    expect(find(/^Add HMS Warspite$/)).toBeUndefined();
    press(/^Take out Rifle Squad$/);
    expect(find(/^Add Rifle Squad$/)).toBeTruthy();
    expect(decks()[0].cards).toEqual(['rifle-squad', 'hms-warspite']);
    expect(find(/^Cost 1: 1 in this deck$/)).toBeTruthy();
    expect(find(/^Cost 7 or more: 1 in this deck$/)).toBeTruthy();
    expect(find(/^Take out Commandos$/)).toBeUndefined();
  });

  it('starts from a copy of the starter deck, which itself never changes', () => {
    show();
    press(/^Leader and decks$/);
    press(/^Hold the Line/);
    press(/^Change a copy$/);
    press(/^Take out Commandos$/);
    expect(decks()).toMatchObject([{ name: 'Hold the Line 2', leader: 'churchill' }]);
    expect(decks()[0].cards).toHaveLength(29);
    expect(starterDecks.churchill.cards).toHaveLength(30);
  });

  it('does not leave a trail of empty decks', async () => {
    show();
    press(/^Leader and decks$/);
    for (let i = 0; i < 3; i++) {
      press(/^Build a new deck$/);
      press(/^Back to Churchill$/);
      await waitFor(() => expect(find(/^Build a new deck$/)).toBeTruthy());
    }
    expect(decks()).toHaveLength(1);
  });

  it('only shows cards the leader can use', () => {
    const id = put('rommel', 'Tanks', fox);
    location.hash = `#deck/rommel/${id}`;
    show();
    expect(rows().sort()).toEqual(Object.values(content.cards).filter((c) => ['common', 'rommel'].includes(c.pool)).map((c) => c.name).sort());
  });

  it('is deleted with a second tap, and the starter deck is played instead', async () => {
    const id = put('churchill', 'Old', starterDecks.churchill.cards);
    localStorage.setItem('warstory.choices', JSON.stringify({ decks: { churchill: id } }));
    show();
    press(/^Leader and decks$/);
    press(/^Old/);
    press(/^Delete this deck$/);
    expect(decks()).toHaveLength(1);
    press(/^Tap again to delete$/);
    expect(decks()).toHaveLength(0);
    expect(screen.getByRole('heading', { name: 'Winston Churchill' })).toBeTruthy();
    await waitFor(() => expect(location.hash).toBe('#leader/churchill'));
    press(/^Back to the main menu$/);
    await waitFor(() => expect(startButton()).toBeTruthy());
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Deck' }).selectedOptions[0].textContent).toBe('Starter deck');
    press(/^Start battle/);
    expect(saved()!.record!.players[0].deck).toEqual(starterDecks.churchill.cards);
  });
});

describe('finding a card', () => {
  const open = () => {
    location.hash = `#deck/rommel/${put('rommel', 'Tanks', ['tiger-i', 'light-tank', 'stuka'])}`;
    show();
  };
  const search = (text: string) => fireEvent.change(screen.getByRole('searchbox', { name: 'Search cards' }), { target: { value: text } });

  it('by cost, by type and by both', () => {
    open();
    press(/^Cost 7 or more/);
    expect(rows()).toEqual(['Tiger I', 'Battleship']);
    press(/^Tank$/);
    expect(rows()).toEqual(['Tiger I']);
    press(/^Cost 7 or more/);
    press(/^Artillery$/);
    expect(rows()).toEqual(['Armored Car', 'Panzer III', '88 mm Gun', 'Tiger I', 'Field Gun', 'Flak Battery', 'Light Tank', 'Mortar Team', 'Anti-Tank Gun', 'Medium Tank', 'Heavy Tank']);
  });

  it('by words in its name, type, keywords and text', () => {
    open();
    search('stuka');
    expect(rows()).toEqual(['Stuka']);
    search('  BLITZ air ');
    expect(rows()).toEqual(['Fighter Patrol']);
    search('damage land');
    expect(rows()).toContain('Strafing Run');
    search('elite');
    expect(rows()).toEqual(['Tiger I']);
  });

  it('in this deck, without moving a card away when it is taken out', () => {
    open();
    press(/^In this deck$/);
    expect(rows()).toEqual(['Stuka', 'Tiger I', 'Light Tank']);
    press(/^Take out Stuka$/);
    expect(rows()).toEqual(['Stuka', 'Tiger I', 'Light Tank']);
    press(/^In this deck$/);
    press(/^In this deck$/);
    expect(rows()).toEqual(['Tiger I', 'Light Tank']);
  });

  it('says so when nothing fits, and shows everything again', () => {
    open();
    const all = rows().length;
    search('submarine');
    expect(rows()).toEqual([]);
    press(/^Show all cards$/);
    expect(rows()).toHaveLength(all);
  });

  it('explains a card when it is tapped', () => {
    open();
    press(/^About Tiger I:/);
    expect(screen.getByRole('dialog', { name: 'Tiger I' }).textContent).toContain('Every hit on this deals 2 less damage');
  });
});

describe('a deck that is not legal', () => {
  const broken: [string, string[], RegExp][] = [
    ['too few cards', fox.slice(1), /this one has 29/],
    ['too many cards', [...fox, 'rifle-squad'], /this one has 31/],
    ['three of a card', ['stuka', 'stuka', 'stuka', ...fox.filter((card) => card !== 'stuka').slice(0, 27)], /At most 2 of Stuka/],
    ["another leader's card", ['home-guard', ...fox.slice(1)], /cannot use Home Guard/],
    ['a card that no longer exists', ['zeppelin', ...fox.slice(1)], /no card called "zeppelin"/],
  ];

  it.each(broken)('with %s never starts a battle, and says why', (_, cards, why) => {
    const id = put('rommel', 'Broken', cards);
    localStorage.setItem('warstory.choices', JSON.stringify({ you: 'rommel', opponent: 'churchill', level: 'easy', decks: { rommel: id } }));
    show();
    expect(startButton().disabled).toBe(true);
    expect(document.getElementById('deck-problems')!.textContent).toMatch(why);
    fireEvent.submit(document.querySelector('form')!);
    expect(saved()).toBeNull();
    press(/^Leader and decks$/);
    expect(nameOf(find(/^Broken/)!)).toMatch(/Not finished|Needs changes/);
    press(/^Broken/);
    expect(status()).toMatch(why);
    expect(find(/^Play with this deck$/)).toBeUndefined();
  });

  it('can always be put right, whatever is in it', () => {
    location.hash = `#deck/rommel/${put('rommel', 'Mixed', ['zeppelin', 'home-guard', ...fox.slice(2)])}`;
    show();
    press(/^Take out zeppelin$/);
    press(/^Take out Home Guard$/);
    press(/^Add Armored Car$/);
    press(/^Add Armored Car$/);
    expect(status()).toMatch(/^Ready to play/);
  });

  it('does not cost you the battle in progress', () => {
    const id = put('rommel', 'Short', fox);
    localStorage.setItem('warstory.choices', JSON.stringify({ you: 'rommel', opponent: 'churchill', level: 'easy', decks: { rommel: id } }));
    show();
    press(/^Start battle/);
    const before = localStorage.getItem('warstory.battle');
    cleanup();
    // Changed in another window since.
    deckBox(localStorage).change(id, { cards: [] });
    show();
    expect(startButton().disabled).toBe(true);
    expect(localStorage.getItem('warstory.battle')).toBe(before);
    press(/^Carry on your battle/);
    expect(screen.getByRole('dialog', { name: 'Opening cards' })).toBeTruthy();
    press(/^Keep all$/);
    press(/^Battle log and menu$/);
    press(/^Concede$/);
    press(/^Tap again to concede$/);
    press(/^Play again$/);
    expect(startButton().disabled, 'back at the menu, which says why').toBe(true);
  });
});

describe('sharing', () => {
  const load = (text: string) => {
    press(/^Load a deck code$/);
    fireEvent.change(screen.getByRole('textbox', { name: /^Paste the code here/ }), { target: { value: text } });
    press(/^Load this deck$/);
  };

  it('copies a code that another device can load, for either leader', async () => {
    const written: string[] = [];
    vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: { writeText: async (text: string) => void written.push(text) } } }));
    location.hash = `#deck/rommel/${put('rommel', 'Tanks', fox)}`;
    show();
    press(/^Copy deck code$/);
    await screen.findByRole('button', { name: 'Copied' });
    expect(readDeckCode(written[0])).toMatchObject({ deck: { leader: 'rommel', name: 'Tanks' } });
    press(/^Take out Stuka$/);
    expect(find(/^Copy deck code$/), 'what was copied is no longer this deck').toBeTruthy();

    cleanup();
    localStorage.clear();
    location.hash = '#leader/churchill';
    show();
    load(written[0]);
    expect(decks()).toMatchObject([{ leader: 'rommel', name: 'Tanks' }]);
    expect([...decks()[0].cards].sort()).toEqual([...fox].sort());
    expect(status()).toMatch(/^Ready to play/);
  });

  it('shows the code to copy by hand where the browser does not allow copying', async () => {
    location.hash = '#leader/rommel';
    show();
    press(/^Desert Fox/);
    press(/^Copy deck code$/);
    const box = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Deck code' });
    expect(box.value).toBe(deckText('Desert Fox', 'rommel', fox));
  });

  it('keeps nothing when a code is wrong, and says why', () => {
    location.hash = '#leader/rommel';
    show();
    load(deckCode('rommel', fox).slice(0, -3));
    expect(screen.getByRole('alert').textContent).toMatch(/missing or wrong/);
    expect(decks()).toEqual([]);
  });
});

describe('the leader screen', () => {
  it('tells who they are, what they can do and which decks they have', () => {
    put('rommel', 'Tanks', fox);
    put('rommel', 'Half', fox.slice(0, 12));
    put('churchill', 'Not here', []);
    location.hash = '#leader/rommel';
    show();
    expect(screen.getByRole('heading', { name: 'Erwin Rommel' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Biography' }).textContent).toContain('one of Hitler’s favourite generals');
    expect(screen.getByRole('region', { name: 'Directive' }).textContent).toContain(content.leaders.rommel.directive.text);
    const list = within(screen.getByRole('region', { name: 'Decks' })).getAllByRole('listitem').map((el) => el.textContent);
    expect(list).toEqual(['Desert FoxStarter deck, ready to play', 'TanksReady to play', 'HalfNot finished: 12 of 30 cards']);
  });

  it("is left by the device's Back button, and the menu still has what was picked", async () => {
    show();
    lead('Rommel');
    fireEvent.click(screen.getByText('Hard'));
    press(/^Leader and decks$/);
    press(/^Build a new deck$/);
    history.back();
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Erwin Rommel' })).toBeTruthy());
    history.back();
    await waitFor(() => expect(startButton()).toBeTruthy());
    expect(screen.getAllByRole<HTMLInputElement>('radio').filter((r) => r.checked).map((r) => r.value)).toEqual(['rommel', 'churchill', 'hard']);
  });

  it('shows the main menu for an address that leads nowhere', () => {
    for (const address of ['#leader/nobody', '#deck/nobody/x', '#leader', '#constructor', '#leader/constructor', '#x/y/z']) {
      location.hash = address;
      show();
      expect(startButton(), address).toBeTruthy();
      cleanup();
    }
  });

  it('keeps a battle that is left with the Back button, and stops it', async () => {
    show();
    press(/^Leader and decks$/);
    press(/^Back to the main menu$/);
    await waitFor(() => expect(startButton()).toBeTruthy());
    press(/^Leader and decks$/);
    press(/^Back to the main menu$/);
    await waitFor(() => expect(startButton()).toBeTruthy());
    press(/^Start battle/);
    history.forward();
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Winston Churchill' })).toBeTruthy());
    press(/^Back to the main menu$/);
    await waitFor(() => expect(find(/^Carry on your battle/)).toBeTruthy());
  });
});

describe('leaving a battle for another screen', () => {
  it('stops the computer in the middle of its turn', () => {
    vi.useFakeTimers();
    try {
      render(<StrictMode><App seed={() => 1} /></StrictMode>);
      press(/^Start battle/);
      press(/^Keep all$/);
      act(() => vi.advanceTimersByTime(20_000));
      if (find(/^End turn$/)) press(/^End turn$/);
      const before = localStorage.getItem('warstory.battle');
      expect(saved()!.state.active, 'the computer is to move').toBe(1);
      act(() => goTo('#leader/rommel'));
      act(() => vi.advanceTimersByTime(60_000));
      expect(localStorage.getItem('warstory.battle')).toBe(before);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a new version of the game', () => {
  it('keeps the decks, the choices and the battle', () => {
    show();
    lead('Rommel');
    press(/^Leader and decks$/);
    press(/^Desert Fox/);
    press(/^Change a copy$/);
    press(/^Take out Stuka$/);
    press(/^Add Air Strike$/);
    press(/^Play with this deck$/);
    press(/^Start battle/);
    press(/^Keep all$/);
    press(/^End turn$/);
    const before = { ...localStorage };
    cleanup();
    // A new version starts with nothing but what the old one stored.
    localStorage.clear();
    for (const [key, value] of Object.entries(before)) localStorage.setItem(key, value);
    history.replaceState(null, '', '/');
    show();
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Deck' }).selectedOptions[0].textContent).toBe('Desert Fox 2');
    press(/^Carry on your battle/);
    expect(find(/^End turn$/)).toBeTruthy();
    expect(saved()!.record!.players[0].deck).toContain('air-strike');
  });
});
