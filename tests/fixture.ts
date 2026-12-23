/** A small fixed set of cards and rules, so changing the real cards never breaks the rule tests. */
import { apply, createGame, type Card, type Command, type Content, type Discount, type GameState, type Keyword, type OperationCard, type RuleCode, type Seat, type Step, type Unit, type UnitCard } from '../src/engine';

const unit = (id: string, stats: string, extra: Partial<UnitCard> = {}): UnitCard => {
  const [strength, toughness] = stats.split('/').map(Number);
  return { id, name: id, pool: 'common', cost: 1, text: '', kind: 'unit', type: 'infantry', strength, toughness, keywords: [], ...extra };
};
const operation = (id: string, play: OperationCard['play'], extra: Partial<OperationCard> = {}): OperationCard => ({ id, name: id, pool: 'common', cost: 1, text: id, kind: 'operation', play, ...extra });
const keywords = (...list: Keyword[]) => ({ keywords: list });

const cards: Card[] = [
  unit('grunt', '2/3'),
  unit('giant', '6/7', { cost: 5 }),
  unit('wall', '1/4', keywords('guard')),
  unit('raider', '3/1', keywords('blitz')),
  unit('unarmed', '0/3'),
  unit('sapper', '1/1', { deploy: { target: 'unit', effects: [{ do: 'damage', amount: 1, to: 'target' }] } }),
  unit('scholar', '1/1', { deploy: { effects: [{ do: 'draw', amount: 1 }] } }),
  operation('strike', { target: 'unit', effects: [{ do: 'damage', amount: 4, to: 'target' }] }),
  operation('sweep', { effects: [{ do: 'damage', amount: 2, to: { all: 'enemyUnit' } }] }),
  operation('blast', { effects: [{ do: 'damage', amount: 3, to: { all: 'unit' } }] }),
  operation('mend', { target: 'friendlyUnitOrLeader', effects: [{ do: 'restore', amount: 3, to: 'target' }] }),
  operation('study', { effects: [{ do: 'draw', amount: 2 }] }),
  operation('brace', { target: 'friendlyUnit', effects: [{ do: 'buff', strength: 1, toughness: 2, to: 'target', lasts: 'thisTurn' }] }),
  operation('shoot-twice', { target: 'enemyUnit', effects: [{ do: 'damage', amount: 3, to: 'target' }, { do: 'damage', amount: 3, to: 'target' }] }),
  operation('champion', { effects: [] }, { elite: true }),
  operation('secret', { effects: [] }, { pool: 'grey' }),
  operation('crate', { effects: [{ do: 'gainSupply', amount: 1 }] }, { pool: 'token', cost: 0 }),
  // One unit for each keyword and each kind of ability.
  unit('lurker', '3/2', keywords('ambush')),
  unit('cannon', '3/2', keywords('bombard')),
  unit('roller', '6/6', keywords('overrun')),
  unit('plated', '2/4', keywords('armor1')),
  unit('fortress', '2/4', keywords('armor2')),
  unit('digger', '2/3', keywords('dugIn')),
  unit('dug-plate', '2/3', keywords('dugIn', 'armor1')),
  unit('ghost', '2/2', keywords('concealed')),
  unit('ghost-wall', '1/3', keywords('concealed', 'guard')),
  unit('tank', '2/2', { type: 'tank' }),
  unit('gun', '2/2', { type: 'artillery' }),
  unit('plane', '2/2', { type: 'air' }),
  unit('ship', '2/2', { type: 'naval' }),
  unit('captain', '2/2', { aura: { to: 'others', strength: 1 } }),
  unit('rider', '2/2', { aura: { to: 'self', keywords: ['blitz'], if: { have: 'tank' } } }),
  unit('heir', '1/1', { lastStand: { effects: [{ do: 'draw', amount: 1 }] } }),
  unit('mother', '1/1', { lastStand: { effects: [{ do: 'deploy', card: 'grunt', amount: 2 }] } }),
  unit('mine', '1/1', { lastStand: { effects: [{ do: 'damage', amount: 2, to: { all: 'enemyUnit' } }] } }),
  unit('avenger', '1/1', { lastStand: { effects: [{ do: 'damage', amount: 1, to: { random: 'enemyUnit', count: 1 } }] } }),
  unit('nurse', '0/4', { endOfTurn: { effects: [{ do: 'restore', amount: 1, to: { all: 'friendlyUnit' } }] } }),
  unit('sniper', '1/2', { endOfTurn: { effects: [{ do: 'damage', amount: 2, to: { random: 'enemyUnit', count: 1 } }] } }),
  unit('phoenix', '1/6', { endOfTurn: { effects: [{ do: 'restore', amount: 'full', to: 'self' }] } }),
  unit('burner', '1/1', { endOfTurn: { effects: [{ do: 'damage', amount: 1, to: 'yourLeader' }] } }),
  operation('retreat', { effects: [{ do: 'returnToHand', to: { all: 'friendlyUnit' }, discount: 0 }] }),
  operation('refuel', { effects: [{ do: 'draw', amount: 1, if: { have: 'tank' } }] }),
  operation('demolish', { target: 'enemyUnit', effects: [{ do: 'destroy', to: 'target' }] }),
  operation('pin', { target: 'enemyUnit', effects: [{ do: 'suppress', to: 'target' }] }),
  operation('pin-two', { effects: [{ do: 'suppress', to: { random: 'enemyUnit', count: 2 } }] }),
  operation('recall', { target: 'friendlyUnit', effects: [{ do: 'returnToHand', to: 'target', discount: 2 }] }),
  operation('again', { target: 'friendlyUnit', only: { hasAttacked: true }, effects: [{ do: 'readyAgain', to: 'target' }] }),
  operation('strafe', { target: 'enemyUnit', only: { type: 'land' }, effects: [{ do: 'damage', amount: 3, to: 'target' }] }),
  operation('pierce', { target: 'enemyUnit', only: { type: 'tank' }, effects: [{ do: 'damage', amount: 3, to: 'target' }] }),
  operation('reinforce', { effects: [{ do: 'deploy', card: 'heir', amount: 2 }] }),
  operation('exploit', { effects: [{ do: 'draw', amount: 1, if: 'enemyLostUnit' }] }),
  operation('bonds', { effects: [{ do: 'raiseMaxSupply', amount: 1 }] }),
  operation('factory', { effects: [{ do: 'discountHand', amount: 1 }] }),
  operation('lease', { effects: [{ do: 'discountNext', amount: 2 }] }),
  unit('tank-maker', '1/1', { deploy: { effects: [{ do: 'discountNext', amount: 1, type: 'tank' }] } }),
  unit('big-tank', '5/5', { type: 'tank', cost: 5 }),
  operation('torpedo', { target: 'enemyUnitOrLeader', effects: [{ do: 'damage', amount: 3, to: 'target' }] }),
  operation('raid', { target: 'enemyUnit', effects: [{ do: 'damage', amount: 3, to: 'target' }, { do: 'damage', amount: 3, to: 'enemyLeader' }] }),
  operation('flame', { target: 'unit', effects: [{ do: 'damage', amount: 2, to: 'target', instead: { type: 'tank', amount: 4 } }] }),
  operation('chill', { target: 'enemyUnit', effects: [{ do: 'buff', strength: -2, to: 'target', lasts: 'untilYourNextTurn' }] }),
  operation('shelter', { target: 'friendlyUnit', effects: [{ do: 'buff', toughness: 2, to: 'target', lasts: 'untilYourNextTurn' }] }),
  operation('charge', { effects: [{ do: 'buff', strength: 3, to: { all: 'friendlyUnit' }, lasts: 'thisTurn' }] }),
  unit('spotter', '1/3', { aura: { to: 'directive', damage: 1 } }),
  operation('hide', { target: 'friendlyUnit', effects: [{ do: 'giveKeyword', keyword: 'concealed', to: 'target', lasts: 'forGood' }] }),
];

export const fixture: Content = {
  rules: { version: 1, deckSize: 12, copies: 12, eliteCopies: 1, startingLife: 20, maxSupply: 5, boardLimit: 3, handLimit: 5, openingHand: [2, 3], secondPlayerCard: 'crate' },
  cards: Object.fromEntries(cards.map((c) => [c.id, c])),
  leaders: {
    grey: { id: 'grey', name: 'General Grey', nation: 'North', side: 'allies', directive: { name: 'Rally', cost: 2, text: '', ability: { effects: [{ do: 'draw', amount: 1 }] } } },
    brown: {
      id: 'brown',
      name: 'Marshal Brown',
      nation: 'South',
      side: 'axis',
      directive: { name: 'Push', cost: 1, text: '', ability: { target: 'friendlyUnit', effects: [{ do: 'giveKeyword', keyword: 'blitz', to: 'target', lasts: 'thisTurn' }] } },
    },
    white: { id: 'white', name: 'Admiral White', nation: 'East', side: 'axis', directive: { name: 'Snipe', cost: 2, text: '', ability: { target: 'enemyUnitOrLeader', effects: [{ do: 'damage', amount: 1, to: 'target' }] } } },
    olive: { id: 'olive', name: 'Governor Olive', nation: 'West', side: 'allies', directive: { name: 'Order', cost: 2, text: '', ability: { effects: [{ do: 'discountNext', amount: 2 }] } } },
    red: { id: 'red', name: 'General Red', nation: 'Far North', side: 'allies', directive: { name: 'Enlist', cost: 2, text: '', ability: { effects: [{ do: 'deploy', card: 'grunt', amount: 1 }] } } },
  },
};

export const gruntDeck: string[] = Array<string>(12).fill('grunt');

export interface Side {
  leader?: string;
  /** Cards in hand; the first gets the id `h1`. */
  hand?: string[];
  /** Units in play since earlier turns. Seat 0's get ids a1, a2...; seat 1's get b1, b2... */
  units?: (string | Partial<Unit>)[];
  deck?: string[];
  life?: number;
  supply?: number;
  maxSupply?: number;
  discounts?: Discount[];
}

/** A game in the middle of play on turn 9, with seat 0 to move. */
export function table(mine: Side = {}, theirs: Side = {}, content: Content = fixture): GameState {
  const [one, two] = Object.keys(content.leaders);
  const filler = Object.values(content.cards).find((c) => c.pool === 'common')!.id;
  const side = (leader: string, s: Side, prefix: string) => ({
    leader: s.leader ?? leader,
    life: s.life ?? content.rules.startingLife,
    supply: s.supply ?? content.rules.maxSupply,
    maxSupply: s.maxSupply ?? content.rules.maxSupply,
    directiveUsed: false,
    discounts: s.discounts ?? [],
    attrition: 0,
    lostUnitOn: 0,
    swapped: true,
    deck: s.deck ?? Array<string>(5).fill(filler),
    hand: (s.hand ?? []).map((card, i) => ({ id: `h${i + 1}`, card })),
    units: (s.units ?? []).map((u, i) => ({ id: `${prefix}${i + 1}`, card: '', damage: 0, buffs: [], deployedOn: 1, attackedOn: 0, suppressedOn: 0, lost: [], ...(typeof u === 'string' ? { card: u } : u) })),
    nextCard: 100,
  });
  return {
    rules: content.rules.version,
    rng: [1, 2, 3, 4],
    phase: 'main',
    turn: 9,
    first: 0,
    active: 0,
    players: [side(one, mine, 'a'), side(two, theirs, 'b')],
    nextUnit: 1,
    result: null,
  };
}

/** Carries out commands that must all be legal, and returns the last step. */
export function act(state: GameState, seat: Seat, ...commands: Command[]): Step {
  return actWith(fixture, state, seat, ...commands);
}

export function actWith(content: Content, state: GameState, seat: Seat, ...commands: Command[]): Step {
  let step: Step = { state, events: [] };
  for (const command of commands) {
    const next = apply(step.state, seat, command, content);
    if ('error' in next) throw new Error(`${JSON.stringify(command)} was refused: ${next.error.message}`);
    step = next;
  }
  return step;
}

/** Why a command is refused. Fails if it is not. */
export function refusal(state: GameState, seat: Seat, command: Command, content: Content = fixture): RuleCode {
  const step = apply(state, seat, command, content);
  if (!('error' in step)) throw new Error(`${JSON.stringify(command)} was allowed`);
  return step.error.code;
}

export const newGame = (seed = 1, decks: [string[], string[]] = [gruntDeck, gruntDeck]) =>
  createGame({ seed, players: [{ leader: 'grey', deck: decks[0] }, { leader: 'brown', deck: decks[1] }] }, fixture);
