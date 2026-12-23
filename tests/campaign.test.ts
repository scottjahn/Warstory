/** Campaign battles: each rule a battle can have, the battles themselves, and keeping what was won. */
import { describe, expect, it } from 'vitest';
import { computerPlayer, LEVELS } from '../src/ai/planner';
import { simpleCommand } from '../src/ai/simplePlayer';
import { codeNumbers, content } from '../src/content';
import { campaigns, enemySetup, findBattle, rulesInWords, type Campaign, type CampaignBattle } from '../src/content/campaigns';
import { campaignProblems } from '../src/content/checkCampaigns';
import { apply, costOf, createGame, eventsFor, seedRng, turnsToHold, unitStats, viewFor, type BattleRules, type Command, type Content, type GameState, type OperationCard, type Seat, type SideRules, type Step } from '../src/engine';
import { newBattle, openBattle, type Battle, type BattleOptions } from '../src/game/battle';
import { applyEvent } from '../src/game/playback';
import { sealed } from '../src/game/codeLetters';
import { addProgress, bestOf, loadProgress, nextBattle, progressCode, progressText, readProgress, type Progress } from '../src/game/progress';
import { gameText, readGame, replay } from '../src/game/record';
import { loadBattle, type Storage } from '../src/game/saves';
import { gameChecker } from '../src/runner/check';
import { starter } from '../src/runner/decks';
import { act, actWith, fixture, gruntDeck, refusal, table } from './fixture';

const end: Command = { type: 'endTurn' };
const play = (target?: string, card = 'h1'): Command => ({ type: 'play', card, ...(target ? { target } : {}) });

const setup = (mine: SideRules, theirs: SideRules = {}, first: Seat = 0) => ({
  seed: 1,
  players: [{ leader: 'grey', deck: gruntDeck }, { leader: 'brown', deck: gruntDeck }] as Parameters<typeof createGame>[0]['players'],
  special: { first, sides: [mine, theirs] } as BattleRules,
});
/** A game with these rules, in which both players keep their cards. */
function begin(mine: SideRules, theirs?: SideRules, first?: Seat): GameState {
  const { state } = createGame(setup(mine, theirs, first), fixture);
  return act(act(state, 0, { type: 'swap', cards: [] }).state, 1, { type: 'swap', cards: [] }).state;
}
/** Nothing but ended turns, until this many have begun or the game is over. */
function passTo(turn: number, state: GameState): Step {
  let step: Step = { state, events: [] };
  while (step.state.turn < turn && step.state.phase !== 'over') step = act(step.state, step.state.active, end);
  return step;
}
/** The middle of a game with rules of its own. */
const middle = (mine: SideRules, theirs: SideRules, ...sides: Parameters<typeof table>): GameState => ({ ...table(...sides), special: { sides: [mine, theirs] } });

describe('holding out', () => {
  it.each([[1, 3], [0, 4]] as [Seat, number][])('wins as the enemy ends the last of two turns, when seat %i goes first', (first, last) => {
    const before = passTo(last, begin({ holdsFor: 2 }, {}, first)).state;
    expect([before.phase, before.turn, before.active]).toEqual(['main', last, 1]);
    const { state, events } = act(before, 1, end);
    expect(state.result).toEqual({ winner: 0, reason: 'held' });
    expect(events.map((e) => e.type)).toEqual(['turnEnded', 'gameOver']);
  });

  it('counts down the turns that are left, with the one going on', () => {
    const left = (first: Seat) => [1, 2, 3, 4, 5].map((turn) => turnsToHold(passTo(turn, begin({ holdsFor: 3 }, {}, first)).state, 0));
    expect(left(1)).toEqual([3, 2, 2, 1, 1]);
    expect(left(0)).toEqual([3, 3, 2, 2, 1]);
    expect(turnsToHold(begin({}), 0)).toBeUndefined();
  });

  it('does not help a leader who falls on the last turn', () => {
    const state = { ...middle({ holdsFor: 5 }, {}, { life: 2 }, { units: ['grunt'] }), active: 1 as Seat, first: 1 as Seat };
    expect(turnsToHold(state, 0)).toBe(1);
    expect(act(state, 1, { type: 'attack', unit: 'b1', target: 'leader0' }).state.result).toEqual({ winner: 1, reason: 'life' });
  });

  it('makes Hard hurry: it goes for the leader when little time is left', () => {
    const choice = (holdsFor: number) => {
      const state = middle({}, { holdsFor }, { units: ['grunt'], supply: 0 }, { life: 16, units: ['sniper'] });
      return computerPlayer('hard')(viewFor(state, 0), fixture, seedRng(1));
    };
    // Seat 1 has to hold out for eleven more turns, and then for two.
    expect(choice(15)).toEqual({ type: 'attack', unit: 'a1', target: 'b1' });
    expect(choice(6)).toEqual({ type: 'attack', unit: 'a1', target: 'leader1' });
  });
});

describe('life and Supply', () => {
  it('start and stop where the battle says', () => {
    const state = begin({ life: 8, maxSupply: 2 });
    expect(state.players.map((p) => p.life)).toEqual([8, 20]);
    expect(passTo(9, state).state.players.map((p) => p.maxSupply)).toEqual([2, 4]);
  });

  it('are never restored or raised past that', () => {
    const { state } = act(middle({ life: 8, maxSupply: 2 }, {}, { life: 6, hand: ['mend', 'bonds'], supply: 2, maxSupply: 1 }), 0, play('leader0'), play(undefined, 'h2'));
    expect(state.players[0]).toMatchObject({ life: 8, maxSupply: 2 });
    expect(refusal({ ...state, players: [{ ...state.players[0], supply: 2, hand: [{ id: 'h3', card: 'bonds' }] }, state.players[1]] }, 0, play(undefined, 'h3'))).toBe('pointless');
  });
});

it('a card that raises Supply by more than there is room for stops at the most', () => {
  const bonds = fixture.cards.bonds as OperationCard;
  const cards: Content = { ...fixture, cards: { ...fixture.cards, bonds: { ...bonds, play: { effects: [{ do: 'raiseMaxSupply', amount: 3 }] } } } };
  const { state, events } = actWith(cards, middle({ maxSupply: 2 }, {}, { hand: ['bonds'], supply: 1, maxSupply: 1 }), 0, play());
  expect(state.players[0].maxSupply).toBe(2);
  expect(events).toContainEqual({ type: 'maxSupplyRaised', seat: 0, amount: 1 });
});

describe('units in play from the start', () => {
  const special = setup({ units: [{ card: 'grunt' }, { card: 'wall', keywords: ['dugIn'] }] }, { units: [{ card: 'raider' }] });

  it('stand there in order, with keywords of their own', () => {
    const { state, events } = createGame(special, fixture);
    expect(state.players.map((p) => p.units.map((u) => u.card))).toEqual([['grunt', 'wall'], ['raider']]);
    expect(unitStats(state.players[0].units[1], state.players[0].units, fixture).keywords).toEqual(['guard', 'dugIn']);
    expect(events.filter((e) => e.type === 'unitDeployed')).toHaveLength(3);
    // They come on top of the deck.
    expect(state.players[0].deck.length + state.players[0].hand.length).toBe(12);
  });

  it('can attack on the first turn', () => {
    const state = begin(special.special.sides[0], special.special.sides[1]);
    const [grunt] = state.players[0].units;
    const [raider] = state.players[1].units;
    expect(act(state, 0, { type: 'attack', unit: grunt.id, target: raider.id }).state.players[1].units).toEqual([]);
  });
});

describe('keywords given to a type of unit', () => {
  const gives: SideRules = { gives: [{ type: 'tank', keywords: ['blitz'] }] };
  const keywordsOf = (state: GameState, seat: Seat) => state.players[seat].units.map((u) => unitStats(u, state.players[seat].units, fixture).keywords);

  it('go to each one that comes into play on that side, and to no other', () => {
    const { state } = act(middle(gives, {}, { hand: ['tank', 'grunt'] }), 0, play(), play(undefined, 'h2'));
    expect(keywordsOf(state, 0)).toEqual([['blitz'], []]);
    const theirs = act({ ...middle(gives, {}, {}, { hand: ['tank'] }), active: 1 }, 1, play()).state;
    expect(keywordsOf(theirs, 1)).toEqual([[]]);
  });

  it('go to units that are there from the start, and to those a card brings', () => {
    expect(keywordsOf(begin({ ...gives, units: [{ card: 'tank' }] }), 0)).toEqual([['blitz']]);
    const infantry: SideRules = { gives: [{ type: 'infantry', keywords: ['guard'] }] };
    expect(keywordsOf(act(middle(infantry, {}, { hand: ['reinforce'] }), 0, play()).state, 0)).toEqual([['guard'], ['guard']]);
  });

  it('are there again after a unit was taken back to hand', () => {
    const back = act(middle(gives, {}, { hand: ['recall', 'tank'] }), 0, play(undefined, 'h2')).state;
    const { state } = act(back, 0, play(back.players[0].units[0].id));
    const again = act(state, 0, play(undefined, state.players[0].hand[0].id)).state;
    expect(keywordsOf(again, 0)).toEqual([['blitz']]);
  });
});

describe('a type that always costs less', () => {
  const cheaper: SideRules = { cheaper: [{ type: 'tank', amount: 2 }] };
  const tanks = { hand: ['big-tank', 'big-tank', 'grunt'], supply: 5 };

  it('does so for every one, not only the next', () => {
    const state = begin(cheaper);
    expect(state.players[0].discounts).toEqual([{ amount: 2, type: 'tank', always: true }]);
    const { state: after, events } = act(middle(cheaper, {}, { ...tanks, discounts: state.players[0].discounts }), 0, play());
    expect(after.players[0]).toMatchObject({ supply: 2, discounts: state.players[0].discounts });
    expect(events.some((e) => e.type === 'discountUsed')).toBe(false);
    expect(after.players[0].hand.map((c) => costOf(c, after.players[0].discounts, fixture))).toEqual([3, 1]);
  });

  it('adds up with a discount for the next one, which is still used up', () => {
    const always = { amount: 2, type: 'tank', always: true } as const;
    const { state } = act(middle(cheaper, {}, { hand: ['tank-maker', 'big-tank', 'big-tank'], supply: 5, discounts: [always] }), 0, play());
    expect(costOf(state.players[0].hand[0], state.players[0].discounts, fixture)).toBe(2);
    expect(act(state, 0, play(undefined, 'h2')).state.players[0]).toMatchObject({ supply: 2, discounts: [always] });
  });
});

it('a discount for the next one is worth playing beside one for all of them, and both are shown', () => {
  const lease = fixture.cards.lease as OperationCard;
  const cards: Content = { ...fixture, cards: { ...fixture.cards, lease: { ...lease, play: { effects: [{ do: 'discountNext', amount: 1, type: 'tank' }] } } } };
  const always = { amount: 2, type: 'tank', always: true } as const;
  const before = middle({ cheaper: [{ type: 'tank', amount: 2 }] }, {}, { hand: ['lease'], discounts: [always] });
  const { state, events } = actWith(cards, before, 0, play());
  expect(state.players[0].discounts).toEqual([always, { amount: 1, type: 'tank' }]);
  expect(eventsFor(events, 0).reduce(applyEvent, viewFor(before, 0))).toEqual(viewFor(state, 0));
});

describe('drawing only on some turns', () => {
  it('draws on the first turn and every second one after it, and says so on the others', () => {
    const state = begin({ drawsEvery: 2 });
    const drew = [1, 3, 5, 7].map((turn) => passTo(turn, state).events.filter((e) => e.type === 'cardDrawn' || e.type === 'drawMissed').map((e) => e.type));
    expect(drew.slice(1)).toEqual([['drawMissed'], ['cardDrawn'], ['drawMissed']]);
    expect(state.players[0].hand).toHaveLength(3);
    expect(passTo(7, state).state.players.map((p) => p.hand.length)).toEqual([4, 5]);
  });

  it('spares an empty deck on a turn without a draw', () => {
    // Seat 0 has had five turns by turn 9, so the next one is its sixth.
    const state = act(middle({ drawsEvery: 2 }, {}, { deck: [] }), 0, end).state;
    const { state: next } = act(state, 1, end);
    expect(next.players[0]).toMatchObject({ life: 20, attrition: 0 });
    expect(act(act(next, 0, end).state, 1, end).state.players[0]).toMatchObject({ life: 19, attrition: 1 });
  });
});

it('only the side that may bring any deck can', () => {
  const special = { sides: [{}, { anyDeck: true }] } as BattleRules;
  const odd = Array<string>(12).fill('champion');
  const start = (mine: string[], theirs: string[]) => createGame({ seed: 1, players: [{ leader: 'grey', deck: mine }, { leader: 'brown', deck: theirs }], special }, fixture);
  expect(() => start(gruntDeck, odd)).not.toThrow();
  expect(() => start(odd, gruntDeck)).toThrow();
  expect(() => start(gruntDeck, odd.slice(1)), 'of any size').not.toThrow();
  expect(() => start(gruntDeck, [...odd, 'secret']), 'but not with the cards of another leader').toThrow();
});

describe('on the screen', () => {
  it('following the events gives the new view with every rule at once', () => {
    const side: SideRules = { units: [{ card: 'tank', keywords: ['dugIn'] }], gives: [{ type: 'infantry', keywords: ['blitz'] }], cheaper: [{ type: 'infantry', amount: 1 }], drawsEvery: 3, maxSupply: 3, life: 9 };
    const special: BattleRules = { sides: [{ ...side, holdsFor: 6 }, side] };
    for (let seed = 1; seed <= 20; seed++) {
      let state = createGame({ ...setup({}), seed, special }, fixture).state;
      const checker = gameChecker(setup({}).players, fixture, special);
      checker(createGame({ ...setup({}), seed, special }, fixture), state, null);
      const rng = seedRng(seed);
      while (state.phase !== 'over') {
        const seat: Seat = state.phase === 'swap' ? (state.players[0].swapped ? 1 : 0) : state.active;
        const command: Command = state.phase === 'swap' ? { type: 'swap', cards: [] } : simpleCommand(viewFor(state, seat), fixture, rng);
        const step = apply(state, seat, command, fixture) as Step;
        checker(step, state, command);
        if (state.phase !== 'swap') for (const eye of [0, 1] as const) expect(eventsFor(step.events, eye).reduce(applyEvent, viewFor(state, eye))).toEqual(viewFor(step.state, eye));
        ({ state } = step);
      }
    }
  });
});

describe('the battles', () => {
  it('have no mistakes in them', () => {
    expect(campaignProblems(campaigns, content)).toEqual([]);
    expect(campaigns.map(({ leader }) => leader)).toEqual(Object.keys(content.leaders));
    for (const { battles } of campaigns) expect(battles).toHaveLength(5);
  });

  it('would be caught if they had', () => {
    const wrong = (change: (battle: CampaignBattle, campaign: Campaign) => void): string => {
      const copy = structuredClone(campaigns);
      change(copy[0].battles[0], copy[0]);
      return campaignProblems(copy, content).join('\n');
    };
    const [mine, theirs] = [0, 1].map((seat) => (battle: CampaignBattle) => battle.rules.sides[seat]);
    expect(wrong((b) => Object.assign(mine(b), { maxsupply: 3 }))).toBe('Dunkirk: there is no rule "maxsupply"');
    expect(wrong((b) => Object.assign(b.rules, { frist: 1 }))).toContain('no rule "frist"');
    expect(wrong((b) => (mine(b).life = 0))).toContain('life 0');
    expect(wrong((b) => (theirs(b).maxSupply = 11))).toContain('Supply 11');
    expect(wrong((b) => (mine(b).units = Array(7).fill({ card: 'cruiser' })))).toContain('starts with 7 units');
    expect(wrong((b) => (mine(b).units = [{ card: 'air-strike' }]))).toContain('"air-strike" is not a unit');
    expect(wrong((b) => (theirs(b).gives = [{ type: 'air', keywords: ['gaurd' as 'guard'] }]))).toContain('no keyword "gaurd"');
    expect(wrong((b) => (theirs(b).cheaper = [{ type: 'air', amount: 0 }]))).toContain('air units cost 0 less');
    expect(wrong((b) => (mine(b).anyDeck = true))).toContain('what your deck may hold');
    expect(wrong((b) => (b.rules = { sides: [{}, {}] }))).toContain('has no rule of its own');
    expect(wrong((b) => (b.enemy.deck['armored-car'] = 3))).toContain('Dunkirk: ');
    expect(wrong((b) => (b.sources = []))).toContain('its note has no source');
    expect(wrong((b) => (b.sources[0].url = 'wikipedia'))).toContain('has no address');
    expect(wrong((b) => (b.badge = [28, 10]))).toContain('its button is off the map');
    expect(wrong((b) => (b.place = [70, 10]))).toContain('its place is off the map');
    expect(wrong((b, { battles }) => (b.badge = battles[1].badge))).toContain("0 pixels from Battle of Britain's");
    expect(wrong((b) => (b.id = 'tobruk'))).toContain('used twice');
    expect(wrong((b) => (b.scene = []))).toContain('its scene has 0 paragraphs');
  });

  it('are told in words that leave out no rule', () => {
    const [{ battles }] = campaigns;
    const every: SideRules = { life: 9, maxSupply: 4, units: [{ card: 'cruiser' }], gives: [{ type: 'air', keywords: ['guard'] }], cheaper: [{ type: 'tank', amount: 1 }], drawsEvery: 3, holdsFor: 7 };
    for (const name of [undefined, 'Luftwaffe']) {
      const words = rulesInWords({ rules: { first: 1, sides: [every, { ...every, ...(name ? { name } : {}) }] }, enemy: battles[0].enemy }, content);
      const foe = name ? 'The Luftwaffe' : 'Rommel';
      expect(words).toEqual([
        `Hold out until ${name ? 'the Luftwaffe' : 'Rommel'} has had 7 turns, and you win.`, 'You start with 9 life instead of 22.', 'You have units in play from the start: Cruiser.', 'Your Air units have Guard.',
        'Your Tank units cost 1 less.', 'You never have more than 4 Supply a turn.', 'You draw a card only on every third turn.',
        `${foe} wins after 7 of your turns.`, `${foe} starts with 9 life instead of 22.`, `${foe} has units in play from the start: Cruiser.`, `${foe}'s Air units have Guard.`,
        `${foe}'s Tank units cost 1 less.`, `${foe} never has more than 4 Supply a turn.`, `${foe} draws a card only on every third turn.`, `${foe} goes first.`,
      ]);
    }
  });

  it('each have a number for the progress code that never changes', () => {
    expect(codeNumbers.battles.slice(0, 30)).toEqual([
      'dunkirk', 'britain', 'tobruk', 'alamein', 'normandy',
      'meuse', 'arras', 'gazala', 'kasserine', 'atlantic-wall',
      'bataan', 'midway', 'guadalcanal', 'omaha', 'bastogne',
      'khalkhin-gol', 'moscow', 'stalingrad', 'kursk', 'berlin',
      'pearl-harbor', 'malaya', 'coral-sea', 'midway-yamamoto', 'santa-cruz',
      'kollaa', 'suomussalmi', 'summa', 'tali-ihantala', 'lapland',
    ]);
    expect(new Set(codeNumbers.battles).size).toBe(codeNumbers.battles.length);
    for (const { battles } of campaigns) for (const { id } of battles) expect(codeNumbers.battles).toContain(id);
  });
});

function memory(): Storage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

describe('progress', () => {
  it('keeps the hardest level each battle was won at', () => {
    const storage = memory();
    expect(loadProgress(storage)).toEqual({});
    addProgress({ dunkirk: 'normal' }, storage);
    addProgress({ dunkirk: 'easy', tobruk: 'hard' }, storage);
    expect(loadProgress(storage)).toEqual({ dunkirk: 'normal', tobruk: 'hard' });
    expect(bestOf({ dunkirk: 'easy' }, { dunkirk: 'hard' })).toEqual({ dunkirk: 'hard' });
    expect(nextBattle(campaigns[0], loadProgress(storage))?.id).toBe('britain');
    expect(nextBattle(campaigns[0], Object.fromEntries(campaigns[0].battles.map(({ id }) => [id, 'easy'])))).toBeUndefined();
  });

  it('is not confused by what it cannot read, and goes on without storage', () => {
    const storage = memory();
    for (const bad of ['nonsense', 'null', '[]', '{"dunkirk":"gigantic","atlantis":"easy"}']) {
      storage.data.set('warstory.progress', bad);
      expect(loadProgress(storage), bad).toEqual({});
    }
    const broken: Storage = { getItem: () => { throw new Error(); }, setItem: () => { throw new Error(); }, removeItem: () => { throw new Error(); } };
    expect(addProgress({ dunkirk: 'easy' }, broken)).toEqual({ dunkirk: 'easy' });
  });

  it('goes into a code and out again, whatever has been won', () => {
    const ids = codeNumbers.battles;
    for (let i = 0; i < 4 ** 5; i++) {
      const progress: Progress = {};
      for (let k = 0; k < 5; k++) if ((i >> (2 * k)) & 3) progress[ids[k]] = LEVELS[((i >> (2 * k)) & 3) - 1];
      expect(readProgress(progressCode(progress))).toEqual({ progress });
    }
    // Every battle further on: alone at each level, and together with all before it.
    ids.forEach((id, i) => {
      for (const level of LEVELS) {
        const all = Object.fromEntries(ids.slice(0, i + 1).map((each, k) => [each, k === i ? level : LEVELS[k % 3]]));
        for (const progress of [{ [id]: level }, all]) expect(readProgress(progressCode(progress))).toEqual({ progress });
      }
    });
  });

  it('from an older version can still be read', () => {
    // As version 0.7.1 wrote it. This must never change.
    expect(progressCode({ dunkirk: 'easy', britain: 'normal', normandy: 'hard' })).toBe('WP-044G663C');
    // That version also wrote down the zeros after the last battle won.
    expect(readProgress(`WP-${sealed([1, 1, 0])}`)).toEqual({ progress: { dunkirk: 'easy' } });
  });

  it('is found in a message, forgives small letters, and says what is wrong', () => {
    const progress: Progress = { dunkirk: 'hard', alamein: 'easy' };
    const code = progressCode(progress);
    expect(readProgress(`Hello,\n${progressText(progress).toLowerCase()} and goodbye`)).toEqual({ progress });
    expect(readProgress('nothing here')).toEqual({ problem: 'There is no progress code in this. A code starts with "WP-".' });
    expect(readProgress(code.slice(0, -2))).toEqual({ problem: expect.stringContaining('missing or wrong') });
    const swapped = code.slice(0, 5) + (code[5] === '7' ? '8' : '7') + code.slice(6);
    expect(readProgress(swapped)).toEqual({ problem: expect.stringContaining('missing or wrong') });
    expect(readProgress(`WP-${sealed([2, 1])}`)).toEqual({ problem: expect.stringContaining('newer version') });
  });
});

describe('a campaign battle on this device', () => {
  const [{ leader, battles }] = campaigns;
  const options = (extra: Partial<BattleOptions> = {}): BattleOptions => ({ content, opponent: simpleCommand, storage: null, pace: 'instant', ...extra });
  const start = (battle: CampaignBattle, extra: Partial<BattleOptions>, seed = 1, mine = leader): Battle =>
    newBattle({ seed, players: [starter(mine), enemySetup(battle)], human: 0, level: 'normal', campaign: { id: battle.id, rules: battle.rules } }, options(extra));
  function playOn(battle: Battle, limit = 2000): void {
    for (let i = 0; i < limit && battle.getSnapshot().ready; i++) expect(battle.dispatch(simpleCommand(battle.getSnapshot().view, content, [1, 2, 3, i]))).toBeNull();
  }

  it('is saved with its rules, and carries on with them', () => {
    const storage = memory();
    playOn(start(battles[0], { storage }), 6);
    const saved = loadBattle(content, storage)!;
    expect(saved.campaign).toBe('dunkirk');
    expect(saved.state.special).toEqual(battles[0].rules);
    const again = openBattle(saved, options({ storage }));
    expect(again.campaign).toBe('dunkirk');
    playOn(again);
    expect(again.getSnapshot().view.result).not.toBeNull();
  });

  it('counts as won only when you win it', () => {
    const results = new Set<boolean>();
    for (let seed = 1; results.size < 2; seed++) {
      const storage = memory();
      const battle = start(battles[seed % 5], { storage }, seed);
      playOn(battle);
      const won = battle.getSnapshot().view.result!.winner === 0;
      expect(loadProgress(storage)).toEqual(won ? { [battles[seed % 5].id]: 'normal' } : {});
      results.add(won);
    }
  });

  it.each(campaigns.flatMap((c) => c.battles.map((b) => [c.leader, b.name, b] as const)))('of %s, %s, can be copied and played again to the same end', (mine, _, chosen) => {
    const battle = start(chosen, { opponent: computerPlayer('easy') }, 5, mine);
    playOn(battle);
    const { view, log } = battle.getSnapshot();
    const record = readGame(gameText('Title', log, battle.record()));
    expect(record.campaign).toBe(chosen.id);
    expect([...replay(record, content)].at(-1)!.state.result).toEqual(view.result);
  });

  it('has an enemy with its own name in the log', () => {
    const battle = start(battles[1], {});
    playOn(battle);
    const log = battle.getSnapshot().log.join('\n');
    expect(log).toContain('Luftwaffe plays');
    expect(log).toMatch(/^# Turn \d+: Luftwaffe$/m);
    expect(log).not.toContain('Rommel');
  });

  it('cannot be played again when there is no such battle', () => {
    const record = readGame(gameText('Title', [], start(battles[0], {}).record()).replace('@dunkirk', '@atlantis'));
    expect(() => [...replay(record, content)]).toThrow('There is no battle "atlantis"');
    expect(findBattle('atlantis')).toBeUndefined();
  });
});
