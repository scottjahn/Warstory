// @vitest-environment jsdom
/** Plays the campaign through the real screens, finding everything by the names a screen reader would say. */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { content, starterDecks } from '../../src/content';
import { campaignName, campaigns, enemySetup, findBattle, rulesInWords } from '../../src/content/campaigns';
import { benchGame } from '../../src/game/bench';
import { deckBox } from '../../src/game/decks';
import { addProgress, loadProgress, progressCode, progressText } from '../../src/game/progress';
import { loadBattle, saveBattle } from '../../src/game/saves';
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
const region = (name: string) => screen.getByRole('region', { name });
const desk = () => region('Orders').textContent;
const picked = () => within(region('Battle')).getByRole('heading', { level: 2 }).textContent;
const saved = () => loadBattle(content, localStorage)!;
const [{ battles }] = campaigns;
/** From the main menu to Churchill's map. */
function toMap(): void {
  press(/^Campaign/);
  press(/^Churchill's war/);
}

/** A campaign battle in the middle, on the player's turn, as if it had been left there. */
function leftOff(id: string, set: { mine?: string[]; theirs?: string[]; theirLife?: number; turn?: number; hand?: string[] } = {}): void {
  const { rules, enemy } = findBattle(id)!.battle;
  const units = (cards: string[] = []) => cards.map((card) => ({ card }));
  const state = benchGame(
    {
      you: { leader: 'churchill', life: 20, supply: 10, hand: set.hand ?? [], units: units(set.mine) },
      enemy: { leader: enemy.leader, life: set.theirLife ?? 22, supply: 4, hand: [], units: units(set.theirs) },
      enemyPlays: false,
    },
    content,
  );
  // Whoever went first has the odd turns.
  const first = rules.first ?? 0;
  Object.assign(state, { special: rules, first, turn: set.turn ?? 9 + first });
  for (const seat of [0, 1] as const) state.players[seat].discounts = (rules.sides[seat].cheaper ?? []).map(({ type, amount }) => ({ type, amount, always: true as const }));
  saveBattle({ state, human: 0, log: ['# Turn 9: Churchill'], level: 'normal', campaign: id }, localStorage);
}

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '', '/');
});
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

describe('the map', () => {
  it('opens from the main menu at the first battle, and tells what each one is about', () => {
    show();
    toMap();
    expect(picked()).toBe('Dunkirk');
    for (const [i, battle] of battles.entries()) {
      press(new RegExp(`^Battle ${i + 1}: ${battle.name}$`));
      expect(picked()).toBe(battle.name);
      expect(find(new RegExp(`^Battle ${i + 1}`))!.getAttribute('aria-pressed')).toBe('true');
      const text = region('Battle').textContent!;
      for (const part of [battle.when, ...battle.scene, ...rulesInWords(battle, content)]) expect(text).toContain(part);
      expect(document.body.textContent, 'the history comes after the battle').not.toContain(battle.note);
    }
  });

  it('starts at the first battle not won yet, with what was won and at which level', () => {
    addProgress({ dunkirk: 'hard', tobruk: 'easy' }, localStorage);
    show();
    expect(nameOf(find(/^Campaign/)!)).toContain('2 of 30 battles won');
    press(/^Campaign/);
    expect(nameOf(find(/^Churchill's war/)!)).toContain('2 of 5 battles won');
    expect(nameOf(find(/^Rommel's war/)!)).toContain('0 of 5 battles won');
    press(/^Churchill's war/);
    expect(picked()).toBe('Battle of Britain');
    press(/^Battle 1: Dunkirk, won on Hard$/);
    expect(region('What really happened').textContent).toContain('338,226');
    expect(find(/^Battle 3: Tobruk, won on Easy$/)).toBeTruthy();
  });

  it('adds no step for the Back button when battles are looked at', async () => {
    show();
    toMap();
    const steps = history.length;
    press(/^Battle 4/);
    press(/^Battle 3/);
    expect(history.length).toBe(steps);
    press(/^Back to the campaigns$/);
    await waitFor(() => expect(find(/^Churchill's war/)).toBeTruthy());
    press(/^Back to the main menu$/);
    await waitFor(() => expect(find(/^Campaign/)).toBeTruthy());
  });

  it('comes back to the same battle after a look at the decks', async () => {
    show();
    toMap();
    press(/^Battle 4/);
    press(/^Leader and decks$/);
    press(/^Back to the campaign$/);
    await waitFor(() => expect(picked()).toBe('El Alamein'));
  });

  it('plays with the deck that is picked, and not with an unfinished one', () => {
    const cards = starterDecks.churchill.cards;
    deckBox(localStorage).add({ leader: 'churchill', name: 'Mine', cards: [...cards].reverse() });
    deckBox(localStorage).add({ leader: 'churchill', name: 'Half', cards: cards.slice(15) });
    show();
    toMap();
    const pick = (name: string) => {
      const list = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Deck' });
      fireEvent.change(list, { target: { value: [...list.options].find((o) => o.textContent!.startsWith(name))!.value } });
    };
    pick('Half');
    expect(find(/^Start battle/)).toBeUndefined();
    pick('Mine');
    press(/^Start battle/);
    expect(saved()).toMatchObject({ campaign: 'dunkirk', record: { campaign: 'dunkirk', players: [{ leader: 'churchill', deck: [...cards].reverse() }, enemySetup(battles[0])] } });
  });
});

describe("the other leaders' campaigns", () => {
  it.each(campaigns.slice(1).map((campaign) => [campaignName(campaign, content), campaign] as const))('%s shows each battle and starts it with their starter deck', (name, campaign) => {
    show();
    press(/^Campaign/);
    press(new RegExp(`^${name}`));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(name);
    for (const [i, battle] of campaign.battles.entries()) {
      press(new RegExp(`^Battle ${i + 1}: ${battle.name}$`));
      const text = region('Battle').textContent!;
      for (const part of [battle.when, ...battle.scene, ...rulesInWords(battle, content)]) expect(text).toContain(part);
    }
    press(/^Battle 1/);
    press(/^Start battle/);
    expect(within(screen.getByRole('dialog', { name: 'Opening cards' })).getByRole('heading').textContent).toBe(campaign.battles[0].name);
    expect(saved()).toMatchObject({ campaign: campaign.battles[0].id, record: { players: [{ leader: campaign.leader, deck: starterDecks[campaign.leader].cards }, enemySetup(campaign.battles[0])] } });
  });

  it('has the borders on the map only where the campaign asks for them', () => {
    const withBorders = campaigns.filter(({ leader }) => {
      history.replaceState(null, '', `/#campaign/${leader}`);
      show();
      const lines = document.querySelectorAll('.campaign-map polyline').length;
      cleanup();
      return lines > 0;
    });
    expect(withBorders.map(({ leader }) => leader)).toEqual(['mannerheim']);
  });

  it('leads from the last battle back to the map, and counts a war as won when it is', () => {
    const { battles: five } = campaigns[5];
    addProgress(Object.fromEntries(five.map(({ id }) => [id, 'easy'])), localStorage);
    show();
    expect(nameOf(find(/^Campaign/)!)).toContain('5 of 30 battles won');
    press(/^Campaign/);
    expect(nameOf(find(/^Mannerheim's war/)!)).toContain('Every battle won');
    press(/^Mannerheim's war/);
    expect(picked()).toBe(five[0].name);
  });

  it('an address with no such leader shows all of them', () => {
    history.replaceState(null, '', '/#campaign/napoleon');
    show();
    expect(buttons().filter((b) => /'s war/.test(nameOf(b)))).toHaveLength(6);
  });
});

describe('a battle', () => {
  it('opens with its name and who goes first, and has its rules in the log', () => {
    show();
    toMap();
    press(/^Start battle/);
    const opening = screen.getByRole('dialog', { name: 'Opening cards' });
    expect(within(opening).getByRole('heading').textContent).toBe('Dunkirk');
    expect(opening.textContent).toContain('You go second.');
    press(/^Keep all$/);
    expect(desk()).toContain('Hold out for 7 more enemy turns.');
    press(/^Battle log and menu$/);
    const log = document.querySelector('.dialog')!;
    expect(log.textContent).toContain('Hold out until Rommel has had 8 turns, and you win.');
  });

  it('is won by holding out, tells what really happened, and leads on to the next', () => {
    leftOff('dunkirk', { mine: ['cruiser'], turn: 14 });
    show();
    expect(nameOf(find(/^Carry on your battle/)!)).toContain('Churchill: Dunkirk (Normal), turn 14');
    press(/^Carry on your battle/);
    expect(desk()).toContain('Hold out for 1 more enemy turn.');
    press(/^End turn$/);
    const result = screen.getByRole('dialog', { name: 'Victory' });
    expect(result.textContent).toContain('You held out long enough.');
    expect(result.textContent).toContain(battles[0].note);
    expect(within(result).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(battles[0].sources.map((s) => s.url));
    expect(loadProgress(localStorage)).toEqual({ dunkirk: 'normal' });
    press(/^On to Battle of Britain$/);
    expect(picked()).toBe('Battle of Britain');
    expect(find(/^Battle 1: Dunkirk, won on Normal$/)).toBeTruthy();
  });

  it('that is lost tells the history too, and stays the one to play', () => {
    leftOff('alamein', { mine: ['light-tank'] });
    show();
    press(/^Carry on/);
    press(/^Battle log and menu$/);
    press(/^Concede$/);
    press(/^(Concede|Yes|Tap again|Really)/);
    const result = screen.getByRole('dialog', { name: 'Defeat' });
    expect(result.textContent).toContain(battles[3].note);
    expect(loadProgress(localStorage)).toEqual({});
    press(/^Campaign map$/);
    expect(picked()).toBe('El Alamein');
  });

  it('is lost when the enemy only had to hold out, and did', () => {
    leftOff('tobruk');
    const battle = saved();
    // Turn 9 is your fifth.
    battle.state.special = { sides: [{}, { holdsFor: 5 }] };
    saveBattle(battle, localStorage);
    show();
    press(/^Carry on/);
    press(/^End turn$/);
    expect(screen.getByRole('dialog', { name: 'Defeat' }).textContent).toContain('Rommel held out long enough.');
  });

  it('starts again with the same rules', () => {
    leftOff('tobruk', { mine: ['light-tank'], theirLife: 3 });
    show();
    press(/^Carry on/);
    press(/ready to attack$/);
    press(/^Target Enemy leader/);
    expect(loadProgress(localStorage)).toEqual({ tobruk: 'normal' });
    press(/^Play again$/);
    expect(saved()).toMatchObject({ campaign: 'tobruk', state: { special: battles[2].rules } });
  });

  it('can be left, and carried on or started again from the map', () => {
    leftOff('normandy');
    show();
    press(/^Carry on/);
    press(/^Battle log and menu$/);
    press(/^Save and leave$/);
    expect(picked()).toBe('Normandy');
    expect(find(/^Start it again/)).toBeTruthy();
    press(/^Battle 1/);
    expect(find(/^Carry on this battle/)).toBeUndefined();
    press(/^Battle 5/);
    press(/^Carry on this battle/);
    expect(region('Orders')).toBeTruthy();
  });

  it('that is under way is the one the map opens at', () => {
    leftOff('tobruk');
    show();
    toMap();
    expect(picked()).toBe('Tobruk');
    expect(find(/^Carry on this battle/)).toBeTruthy();
  });

  it('leaves the leaders picked for an ordinary battle alone', () => {
    localStorage.setItem('warstory.choices', JSON.stringify({ you: 'zhukov', opponent: 'mannerheim', level: 'easy', decks: {} }));
    leftOff('dunkirk');
    show();
    press(/^Carry on/);
    expect(JSON.parse(localStorage.getItem('warstory.choices')!)).toMatchObject({ you: 'zhukov', opponent: 'mannerheim' });
  });

  it('calls an enemy by the name it has, and shows what always costs less', () => {
    leftOff('britain', { mine: ['spitfire-squadron'] });
    show();
    press(/^Carry on/);
    expect(document.querySelector('.battle')!.textContent).toContain('Luftwaffe');
    expect(document.querySelector('.battle')!.textContent).not.toContain('Rommel');
    expect(screen.getByLabelText('Air units cost 1 less')).toBeTruthy();
  });
});

describe('progress', () => {
  it('is copied as a code', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    addProgress({ dunkirk: 'hard' }, localStorage);
    show();
    press(/^Campaign/);
    await act(async () => press(/^Copy progress$/));
    expect(writeText).toHaveBeenCalledWith(progressText({ dunkirk: 'hard' }));
  });

  it('comes in from another device and takes nothing away', () => {
    addProgress({ dunkirk: 'hard' }, localStorage);
    show();
    press(/^Campaign/);
    press(/^Load progress$/);
    const box = () => screen.getByRole('textbox');
    fireEvent.change(box(), { target: { value: 'WP-0000' } });
    press(/^Load it$/);
    expect(screen.getByRole('alert').textContent).toBeTruthy();
    fireEvent.change(box(), { target: { value: `Here: ${progressCode({ dunkirk: 'easy', britain: 'normal' })}` } });
    press(/^Load it$/);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(loadProgress(localStorage)).toEqual({ dunkirk: 'hard', britain: 'normal' });
    expect(screen.getByText('2 of 30 battles won')).toBeTruthy();
    press(/^Churchill's war/);
    expect(picked()).toBe('Tobruk');
  });
});
