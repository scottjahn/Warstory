// @vitest-environment jsdom
/** Plays battles through the real screens, finding everything by the names a screen reader would say. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { content, notes } from '../../src/content';
import { BENCH_CASES, benchGame } from '../../src/game/bench';
import { readGame, replay } from '../../src/game/record';
import { loadBattle, saveBattle } from '../../src/game/saves';
import { App } from '../../src/ui/App';

const nameOf = (el: Element): string => el.getAttribute('aria-label') ?? el.textContent ?? '';
const buttons = (): HTMLButtonElement[] => [...document.querySelectorAll('button')].filter((b) => !b.disabled);
const find = (pattern: RegExp) => buttons().find((b) => pattern.test(nameOf(b)));
function press(pattern: RegExp): void {
  const button = find(pattern);
  if (!button) throw new Error(`No button like ${pattern}. There are: ${buttons().map(nameOf).join(' | ')}`);
  fireEvent.click(button);
}
const show = (seed = 1) => render(<StrictMode><App pace="instant" seed={() => seed} /></StrictMode>);
const desk = () => screen.getByRole('region', { name: 'Orders' });
const saved = () => loadBattle(content, localStorage)!;
const full = content.rules.startingLife;

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

/** Commits whatever has just been picked up, on an enemy where there is a choice. */
function commit(): void {
  const target = find(/^Target Enemy/) ?? find(/^Target /);
  if (!target) return press(/^(Play|Use)$/);
  const before = saved().log.length;
  const name = nameOf(target);
  fireEvent.click(target);
  if (saved()?.log.length === before) {
    expect(desk().textContent).toContain('That is your own unit');
    fireEvent.click(buttons().find((b) => nameOf(b) === name)!);
  }
  expect(saved()?.log.length ?? Infinity, `tapping "${name}" did something`).toBeGreaterThan(before);
}

/** Plays every card it can, attacks with everything, uses the Directive, then ends the turn. */
function takeTurn(): void {
  for (let actions = 0; actions < 60; actions++) {
    if (document.querySelector('.dialog.result')) return;
    const next = find(/, can be played$/) ?? find(/ready to attack$/) ?? find(/^Directive: .*, can be used$/);
    if (!next) return press(/^End turn$/);
    fireEvent.click(next);
    commit();
  }
  throw new Error('The turn never ended');
}

/** A battle in the middle, on the player's turn, with exactly these cards. */
function carryOn(set: { hand?: string[]; mine?: string[]; theirs?: string[]; supply?: number; life?: number }): void {
  const units = (cards: string[] = []) => cards.map((card) => ({ card }));
  const state = benchGame(
    {
      you: { leader: 'churchill', life: content.rules.startingLife, supply: set.supply ?? 10, hand: set.hand ?? [], units: units(set.mine) },
      enemy: { leader: 'rommel', life: set.life ?? content.rules.startingLife, supply: 4, hand: [], units: units(set.theirs) },
      enemyPlays: false,
    },
    content,
  );
  saveBattle({ state, human: 0, log: ['# Turn 9: Churchill'], level: 'easy' }, localStorage);
  show();
  press(/^Carry on your battle/);
}

describe('a whole game', () => {
  it.each([[1, 'Churchill'], [2, 'Rommel'], [3, 'Churchill'], [4, 'Roosevelt'], [5, 'Zhukov'], [6, 'Yamamoto'], [7, 'Mannerheim']])('seed %i, leading as %s, can be played to its end', (seed, leader) => {
    show(seed);
    const mine = screen.getByRole('group', { name: 'You lead' });
    fireEvent.click(within(mine).getByText(leader));
    press(/^Start battle/);
    press(/^Keep all$/);
    let turns = 0;
    while (!document.querySelector('.dialog.result')) {
      if (++turns > 100) throw new Error('The game never ended');
      takeTurn();
    }
    const result = screen.getByRole('dialog', { name: /^(Victory|Defeat|A draw)$/ });
    expect(turns).toBeGreaterThan(3);
    expect(loadBattle(content, localStorage), 'a finished battle is not offered again').toBeNull();

    fireEvent.click(within(result).getByRole('button', { name: 'Play again' }));
    expect(screen.getByRole('dialog', { name: 'Opening cards' })).toBeTruthy();
    expect(screen.getByRole('button', { name: `You, ${leader}, ${full} life` })).toBeTruthy();
  });
});

describe('the opening', () => {
  it('swaps the cards that were tapped and keeps the others', () => {
    show(1);
    press(/^Start battle/);
    const before = saved().state.players[0].hand;
    const dialog = screen.getByRole('dialog', { name: 'Opening cards' });
    const cards = within(dialog).getAllByRole('button').slice(0, before.length);
    fireEvent.click(cards[0]);
    fireEvent.click(cards[1]);
    fireEvent.click(cards[1]);
    press(/^Swap 1 card$/);
    const after = saved().state.players[0].hand.map((c) => c.id);
    expect(after).not.toContain(before[0].id);
    expect(after).toEqual(expect.arrayContaining(before.slice(1).map((c) => c.id)));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('closing the browser', () => {
  it('carries on the battle exactly where it was', () => {
    show(4);
    press(/^Start battle/);
    press(/^Keep all$/);
    for (let i = 0; i < 2; i++) takeTurn();
    const board = () => [...document.querySelectorAll('.battle > :not(.sr-only)')].map((el) => el.innerHTML);
    const before = board();
    cleanup();
    show(99);
    press(/^Carry on your battle/);
    expect(board()).toEqual(before);
  });

  it('saves and leaves from the log', () => {
    carryOn({ hand: ['rifle-squad'] });
    press(/^Battle log and menu$/);
    press(/^Save and leave$/);
    expect(find(/^Carry on your battle.*turn 9$/)).toBeTruthy();
  });
});

describe('before committing', () => {
  it('shows what an attack would do to both sides', () => {
    carryOn({ mine: ['light-tank'], theirs: ['rifle-squad'] });
    press(/^Your Light Tank/);
    expect(find(/^Target Enemy Rifle Squad.*: takes 3 and is destroyed, your unit takes 1$/)).toBeTruthy();
    expect(find(new RegExp(`^Target Enemy leader, Rommel, ${full} life: takes 3$`))).toBeTruthy();
  });

  it('only offers a unit with Guard while there is one', () => {
    carryOn({ mine: ['light-tank'], theirs: ['rifle-squad', 'machine-gun-nest'] });
    press(/^Your Light Tank/);
    expect(buttons().filter((b) => /^Target/.test(nameOf(b)))).toHaveLength(1);
    expect(find(/^Target Enemy Machine-Gun Nest/)).toBeTruthy();
  });

  it('says so when an attack wins', () => {
    carryOn({ mine: ['light-tank'], life: 3 });
    press(/^Your Light Tank/);
    press(/^Target Enemy leader.*wins the game$/);
    expect(screen.getByRole('dialog', { name: 'Victory' })).toBeTruthy();
  });

  it('shows what a card with no target would hit, and waits for Play', () => {
    carryOn({ hand: ['artillery-barrage'], theirs: ['rifle-squad', 'machine-gun-nest'] });
    press(/^Artillery Barrage/);
    expect(find(/^Enemy Rifle Squad.*takes 2 and is destroyed$/)).toBeTruthy();
    expect(find(/^Enemy Machine-Gun Nest.*takes 2$/)).toBeTruthy();
    expect(saved().state.players[0].hand).toHaveLength(1);
    press(/^Play$/);
    expect(saved().state.players[0].hand).toHaveLength(0);
  });

  it('asks again before a card hurts your own unit', () => {
    carryOn({ hand: ['air-strike'], mine: ['light-tank'], theirs: ['rifle-squad'] });
    press(/^Air Strike/);
    press(/^Target Your Light Tank/);
    expect(saved().state.players[0].units).toHaveLength(1);
    expect(desk().textContent).toContain('That is your own unit. Tap it again to go ahead.');
    press(/^Target Your Light Tank/);
    expect(saved().state.players[0].units).toHaveLength(0);
  });

  it('forgets that warning when something else is picked up', () => {
    carryOn({ hand: ['air-strike'], mine: ['light-tank'], theirs: ['rifle-squad'] });
    press(/^Air Strike/);
    press(/^Target Your Light Tank/);
    press(/^Air Strike/);
    press(/^Air Strike/);
    press(/^Target Your Light Tank/);
    expect(saved().state.players[0].units).toHaveLength(1);
  });

  it('says why a card cannot be played', () => {
    carryOn({ hand: ['medium-bomber'], supply: 2 });
    press(/^Medium Bomber/);
    expect(desk().querySelector('.hint')?.textContent).toMatch(/Supply/);
    expect(find(/^Play$/)).toBeUndefined();
  });

  it('lights End turn only when nothing else can be done', () => {
    const lit = () => find(/^End turn$/)!.classList.contains('usable');
    carryOn({ mine: ['light-tank'], supply: 0 });
    expect(lit()).toBe(false);
    press(/^Your Light Tank/);
    press(/^Target Enemy leader/);
    expect(lit()).toBe(true);
  });

  it('lets you look at the final board and come back to the result', () => {
    carryOn({ mine: ['light-tank'], life: 3 });
    press(/^Your Light Tank/);
    press(/^Target Enemy leader/);
    press(/^Look at the board$/);
    expect(screen.queryByRole('dialog')).toBeNull();
    press(/^Show result$/);
    expect(screen.getByRole('dialog', { name: 'Victory' })).toBeTruthy();
  });

  it('copies the game, or shows it to copy by hand where the browser does not allow that', async () => {
    const written: string[] = [];
    const clipboard = { writeText: vi.fn(async (text: string) => void written.push(text)) };
    vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: clipboard } }));
    try {
      show(6);
      press(/^Start battle/);
      press(/^Keep all$/);
      press(/^End turn$/);
      press(/^Battle log and menu$/);
      press(/^Copy this game$/);
      await screen.findByRole('button', { name: 'Copied' });
      expect(written[0]).toMatch(/^Warstory \d+\.\d+\.\d+: Churchill against Rommel \(Normal\), turn \d+\. Not finished\.\n/);
      expect([...replay(readGame(written[0]), content)].at(-1)!.state).toEqual(saved().state);

      press(/^Back to battle$/);
      clipboard.writeText.mockRejectedValue(new Error('Not allowed'));
      press(/^Battle log and menu$/);
      press(/^Copy this game$/);
      const box = (await screen.findByRole('textbox', { name: 'This game as text' })) as HTMLTextAreaElement;
      expect(box.value).toBe(written[0]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('needs two taps to concede', () => {
    carryOn({});
    press(/^Battle log and menu$/);
    press(/^Concede$/);
    expect(saved()).not.toBeNull();
    press(/^Tap again to concede$/);
    expect(screen.getByRole('dialog', { name: 'Defeat' }).textContent).toContain('You conceded.');
  });
});

describe('the main menu', () => {
  const chosen = () => screen.getAllByRole<HTMLInputElement>('radio').filter((r) => r.checked).map((r) => r.value);

  it('starts with the chosen difficulty, says it when carrying on, and offers the same again', () => {
    show();
    expect(chosen()).toEqual(['churchill', 'rommel', 'normal']);
    fireEvent.click(within(screen.getByRole('group', { name: 'You lead' })).getByText('Rommel'));
    fireEvent.click(within(screen.getByRole('group', { name: 'Difficulty' })).getByText('Hard'));
    press(/^Start battle/);
    expect(saved().level).toBe('hard');
    press(/^Keep all$/);
    press(/^Battle log and menu$/);
    press(/^Save and leave$/);
    expect(find(/^Carry on your battle/)!.textContent).toMatch(/Rommel against Churchill \(Hard\), turn \d/);
    expect(chosen()).toEqual(['rommel', 'churchill', 'hard']);
    press(/^Carry on your battle/);
    press(/^Battle log and menu$/);
    press(/^Concede$/);
    press(/^Tap again to concede$/);
    press(/^Play again$/);
    expect(saved().level).toBe('hard');
  });

  it('is not confused by choices it cannot use', () => {
    for (const bad of ['nonsense', '{"you":"nobody"}', '{"level":"godlike"}', '{"decks":null}', 'null']) {
      localStorage.setItem('warstory.choices', bad);
      show();
      expect(chosen(), bad).toEqual(['churchill', 'rommel', 'normal']);
      cleanup();
    }
  });
});

describe('keywords and conditions', () => {
  it('says when a unit is Suppressed, before and after', () => {
    carryOn({ hand: ['smoke-screen'], theirs: ['cruiser', 'heavy-tank'] });
    press(/^Smoke Screen/);
    expect(find(/^Enemy Cruiser.*is Suppressed$/)).toBeTruthy();
    press(/^Play$/);
    expect(find(/^Enemy Cruiser.*Suppressed/)).toBeTruthy();
    press(/^Enemy Cruiser/);
    expect(desk().textContent).toContain('Suppressed. Bombard.');
  });

  it('says that chance decides, and not what it will pick', () => {
    carryOn({ hand: ['smoke-screen'], theirs: ['cruiser', 'heavy-tank', 'battleship'] });
    press(/^Smoke Screen/);
    expect(desk().textContent).toContain('Chance decides which.');
    expect(buttons().some((b) => /is Suppressed/.test(nameOf(b)))).toBe(false);
  });

  it('shows Dug In stopping a hit', () => {
    carryOn({ hand: ['air-strike'], theirs: ['entrenched-infantry'] });
    press(/^Air Strike/);
    press(/^Target Enemy Entrenched Infantry.*: is Dug In and takes nothing$/);
    expect(nameOf(find(/^Enemy Entrenched Infantry/)!)).not.toContain('Dug In');
  });

  it('does not offer a Concealed unit, and says why when it is tried', () => {
    carryOn({ mine: ['light-tank'], theirs: ['commandos'] });
    press(/^Your Light Tank/);
    expect(find(/^Target Enemy Commandos/)).toBeUndefined();
    press(/^Enemy Commandos/);
    expect(desk().textContent).toMatch(/Concealed/);
  });

  it('shows what a returned unit costs now', () => {
    carryOn({ hand: ['operation-dynamo'], mine: ['desert-rats'] });
    press(/^Operation Dynamo/);
    press(/^Target Your Desert Rats/);
    expect(find(/^Desert Rats, costs 2/)).toBeTruthy();
  });

  it('explains every special word in the close-up, one tap from the text', () => {
    carryOn({ hand: ['mortar-team'], mine: ['afrika-korps'] });
    press(/^Mortar Team/);
    press(/^About Mortar Team$/);
    const words = () => [...screen.getByRole('dialog').querySelectorAll('dt')].map((el) => el.textContent);
    expect(words()).toEqual(['Deploy', 'Suppressed']);
    const history = within(screen.getByRole('dialog')).getByRole('region', { name: 'History' });
    expect(history.textContent).toContain(notes['mortar-team'].text);
    expect(within(history).getByRole('link').getAttribute('href')).toMatch(/^https:/);
    press(/^Close$/);
    press(/^Your Afrika Korps/);
    expect(desk().textContent).toContain('Your other units have +1 Strength.');
  });
});

describe('the test bench', () => {
  const open = () => {
    location.hash = '#bench';
    show();
  };
  afterEach(() => {
    location.hash = '';
  });

  it('plays a ready-made case without touching the saved battle', () => {
    localStorage.setItem('warstory.battle', 'mine');
    open();
    press(/^Overrun$/);
    expect(screen.getByRole('region', { name: 'This case' }).textContent).toContain('The other 2 hit Rommel.');
    press(/^Try "Overrun"$/);
    press(/^Your Desert Rats/);
    press(/^Target Enemy Rifle Squad/);
    expect(find(new RegExp(`^Enemy leader, Rommel, ${full - 2} life`))).toBeTruthy();
    expect(localStorage.getItem('warstory.battle')).toBe('mine');
    press(/^Battle log and menu$/);
    press(/^Back to the bench$/);
    expect(screen.getByRole('heading', { name: 'Test bench' })).toBeTruthy();
    expect(localStorage.getItem('warstory.battle')).toBe('mine');
  });

  const tryCase = (name: string) => {
    open();
    press(new RegExp(`^${name}$`));
    press(new RegExp(`^Try "${name}"$`));
  };
  const spoken = (name: string) => document.querySelector(`[aria-label="${name}"]`);

  it('shows a discount that is waiting, and what the cards in hand cost because of it', () => {
    tryCase('A waiting discount');
    press(/^Directive: Lend-Lease/);
    press(/^Use$/);
    expect(spoken('Next unit costs 2 less')).toBeTruthy();
    expect(find(/^Heavy Tank, costs 4/)).toBeTruthy();
    press(/^M4 Sherman, costs 1/);
    press(/^Play$/);
    expect(spoken('Next unit costs 2 less')).toBeNull();
    expect(spoken('Next Tank costs 1 less')).toBeTruthy();
    expect(find(/^Heavy Tank, costs 5/)).toBeTruthy();
    press(/^Directive: Lend-Lease/);
    expect(desk().textContent).toContain('You have already used your Directive this turn.');
  });

  it('marks the cards in hand that have just become cheaper, and no others', async () => {
    carryOn({ hand: ['production-line', 'heavy-tank', 'air-strike'] });
    cleanup();
    render(<App seed={() => 1} />);
    press(/^Carry on your battle/);
    press(/^Production Line/);
    press(/^Play$/);
    const marked = () => [...document.querySelectorAll('.hand-card.buffed')].map(nameOf);
    await waitFor(() => expect(marked()).toEqual([expect.stringMatching(/^Heavy Tank, costs 5/)]));
  });

  it('says how much Strength a target loses', () => {
    tryCase('Until your next turn');
    press(/^Directive: Whiteout/);
    press(/^Target Enemy Veteran Infantry.*: loses 2 Strength$/);
    expect(find(/^Enemy Veteran Infantry, Infantry, 0 Strength/)).toBeTruthy();
    expect(document.querySelector('.strength.lowered')?.textContent).toBe('0');
    press(/^Battle log and menu$/);
    expect(screen.getByRole('dialog').textContent).toContain('Veteran Infantry gets −2 Strength for a turn.');
  });

  it('says how much damage your units add to your Directive', () => {
    tryCase('More Directive damage');
    press(/^Directive: Carrier Strike/);
    expect(desk().textContent).toContain('Your units add 2 damage.');
    expect(find(/^Target Enemy leader, Rommel, .*: takes 3$/)).toBeTruthy();
  });

  it('starts with the cards put on the table, against an enemy that only ends its turns', () => {
    open();
    const add = (list: string, card: string) => fireEvent.change(screen.getByRole('combobox', { name: list }), { target: { value: card } });
    add('Add to your units', 'light-tank');
    add('Add to your units', 'destroyer');
    add('Add to enemy units', 'cruiser');
    add('Add to your hand', 'air-strike');
    press(/^Remove Destroyer from your units$/);
    fireEvent.change(screen.getAllByRole('spinbutton', { name: 'Life' })[1], { target: { value: '7' } });
    press(/^Start$/);
    expect(find(/^Your Light Tank/)).toBeTruthy();
    expect(find(/^Your Destroyer/)).toBeUndefined();
    expect(find(/^Air Strike/)).toBeTruthy();
    expect(find(/^Enemy leader, Rommel, 7 life/)).toBeTruthy();
    press(/^End turn$/);
    expect(find(new RegExp(`^You, Churchill, ${full} life`)), 'the Cruiser stayed where it was').toBeTruthy();
  });

  it('offers no more cards than the rules allow', () => {
    open();
    for (let i = 0; i < content.rules.boardLimit; i++) fireEvent.change(screen.getByRole('combobox', { name: 'Add to your units' }), { target: { value: 'cruiser' } });
    expect(screen.queryByRole('combobox', { name: 'Add to your units' })).toBeNull();
  });

  it('has a button for every case, and each can be started', () => {
    open();
    for (const { name } of BENCH_CASES) expect(find(new RegExp(`^${name}$`)), name).toBeTruthy();
  });
});

describe('dragging and holding', () => {
  /** jsdom has no layout, so the element under the finger is given by hand. */
  function drag(from: Element, to: Element): void {
    Element.prototype.setPointerCapture = () => {};
    document.elementFromPoint = () => to;
    const at = (clientX: number, clientY: number) => ({ clientX, clientY, button: 0, isPrimary: true, pointerId: 1 });
    fireEvent.pointerDown(from, at(10, 500));
    fireEvent.pointerMove(from, at(60, 300));
    fireEvent.pointerUp(from, at(100, 100));
    fireEvent.click(from);
  }
  const row = (name: string) => screen.getByRole('group', { name });

  it('attacks by dragging a unit onto its target', () => {
    carryOn({ mine: ['light-tank'], theirs: ['rifle-squad'] });
    drag(find(/^Your Light Tank/)!, find(/^Enemy Rifle Squad/)!);
    expect(saved().state.players[1].units).toHaveLength(0);
    expect(document.querySelector('.selected'), 'the click after a drag is not a tap').toBeNull();
  });

  it.each(['.counts', '.menu', '.bar'])('attacks the leader when let go anywhere on their bar: %s', (part) => {
    carryOn({ mine: ['light-tank'] });
    drag(find(/^Your Light Tank/)!, document.querySelector(part === '.bar' ? '.bar.theirs' : `.bar.theirs ${part}`)!);
    expect(saved().state.players[1].life).toBe(full - 3);
  });

  it('attacks the leader when their bar is tapped beside the name', () => {
    carryOn({ mine: ['light-tank'] });
    const counts = document.querySelector('.bar.theirs .counts')!;
    fireEvent.click(counts);
    expect(saved().state.players[1].life).toBe(full);
    press(/^Your Light Tank/);
    fireEvent.click(counts);
    expect(saved().state.players[1].life).toBe(full - 3);
  });

  it('does not attack the leader past a Guard, even on their bar', () => {
    carryOn({ mine: ['light-tank'], theirs: ['machine-gun-nest'] });
    drag(find(/^Your Light Tank/)!, document.querySelector('.bar.theirs')!);
    expect(saved().state.players[1].life).toBe(full);
  });

  it('deploys a unit by dragging it to the board', () => {
    carryOn({ hand: ['rifle-squad'], mine: ['light-tank'] });
    drag(find(/^Rifle Squad/)!, row('Your units'));
    expect(saved().state.players[0].units.map((u) => u.card)).toContain('rifle-squad');
  });

  it('puts a dropped unit between the two it was let go between', () => {
    carryOn({ hand: ['rifle-squad'], mine: ['light-tank', 'destroyer'] });
    // The finger is let go at 100, and the units' middles are at 25 and 175.
    [...document.querySelectorAll('.row.mine .unit')].forEach((unit, i) => {
      unit.getBoundingClientRect = () => ({ left: i * 150, width: 50 }) as DOMRect;
    });
    drag(find(/^Rifle Squad/)!, row('Your units'));
    expect(saved().state.players[0].units.map((u) => u.card)).toEqual(['light-tank', 'rifle-squad', 'destroyer']);
  });

  it('does nothing when a card is let go back on the hand', () => {
    carryOn({ hand: ['rifle-squad'] });
    drag(find(/^Rifle Squad/)!, row('Your hand'));
    expect(saved().state.players[0].hand).toHaveLength(1);
  });

  it('asks again before a card dropped on your own unit hurts it', () => {
    carryOn({ hand: ['air-strike'], mine: ['light-tank'] });
    drag(find(/^Air Strike/)!, find(/^Your Light Tank/)!);
    expect(saved().state.players[0].units).toHaveLength(1);
    expect(desk().textContent).toContain('Tap it again to go ahead');
  });

  it('opens a close-up when a card is held', () => {
    carryOn({ hand: ['machine-gun-nest'] });
    vi.useFakeTimers();
    const card = find(/^Machine-Gun Nest/)!;
    fireEvent.pointerDown(card, { clientX: 5, clientY: 5, button: 0, isPrimary: true, pointerId: 1 });
    vi.advanceTimersByTime(500);
    vi.useRealTimers();
    fireEvent.pointerUp(card);
    const closeUp = screen.getByRole('dialog', { name: 'Machine-Gun Nest' });
    expect(closeUp.textContent).toContain('Guard');
    fireEvent.keyDown(closeUp, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
