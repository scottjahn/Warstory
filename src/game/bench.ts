/** The test bench: a battle that starts with whatever cards you like, to try out rules and odd cases. */
import { content as real, starterDecks } from '../content';
import { createGame, freshUnit, type Command, type Content, type GameState, type PlayerView, type Seat, type Unit } from '../engine';

export type BenchUnit = { card: string } & Partial<Pick<Unit, 'damage' | 'buffs'>>;

export interface BenchSide {
  leader: string;
  life: number;
  supply: number;
  units: BenchUnit[];
  hand: string[];
}

export interface BenchSetup {
  you: BenchSide;
  enemy: BenchSide;
  /** Whether the computer plays the enemy's turns, or only ends them. */
  enemyPlays: boolean;
}

/** A battle in the middle, on your turn, with these cards on the table. Units have been there long enough to attack. */
export function benchGame({ you, enemy }: BenchSetup, content: Content): GameState {
  const { state } = createGame({ seed: 1, players: [you, enemy].map(({ leader }) => ({ leader, deck: starterDecks[leader].cards })) as Parameters<typeof createGame>[0]['players'] }, content);
  for (const [seat, side] of ([[0, you], [1, enemy]] as [Seat, BenchSide][])) {
    Object.assign(state.players[seat], {
      swapped: true,
      life: side.life,
      supply: side.supply,
      maxSupply: side.supply,
      hand: side.hand.map((card, i) => ({ id: `c${100 + i}`, card })),
      nextCard: 200,
      units: side.units.map(({ card, ...rest }) => ({ ...freshUnit(`u${state.nextUnit++}`, card, 1), ...structuredClone(rest) })),
    });
  }
  return { ...state, phase: 'main', turn: 9, first: 0, active: 0 };
}

/** An enemy that never does anything. */
export const passes = (view: PlayerView): Command => (view.phase === 'swap' ? { type: 'swap', cards: [] } : { type: 'endTurn' });

export const emptyBench = (): BenchSetup => ({
  you: { leader: 'churchill', life: real.rules.startingLife, supply: 10, units: [], hand: [] },
  enemy: { leader: 'rommel', life: real.rules.startingLife, supply: 10, units: [], hand: [] },
  enemyPlays: false,
});

/** For each leader a battle with all their units and operations. Together they have every card in the game, for looking at the models. */
export function showcases(): { leader: string; setup: BenchSetup }[] {
  const leaders = Object.keys(real.leaders);
  const cards = Object.values(real.cards);
  const pool = (name: string, kind: 'unit' | 'operation') => cards.filter((c) => c.pool === name && (c.kind === 'unit') === (kind === 'unit')).map((c) => c.id);
  const [units, operations] = [pool('common', 'unit'), [...pool('common', 'operation'), ...pool('token', 'operation')]];
  // A share of the common cards for each, going round so that a battle has units of several kinds.
  const share = (list: string[], i: number) => list.filter((_, at) => at % leaders.length === i);
  return leaders.map((leader, i) => {
    const own = pool(leader, 'unit');
    return {
      leader,
      setup: {
        // With room on the board for whom the operations bring, and for one more Supply.
        you: { leader, life: 22, supply: 9, units: own.slice(0, 4).map((card) => ({ card })), hand: [...pool(leader, 'operation'), ...share(operations, i), ...own.slice(4)] },
        enemy: { leader: leaders[(i + 1) % leaders.length], life: 22, supply: 10, units: share(units, i).map((card) => ({ card })), hand: ['air-strike', 'field-repairs', 'rifle-squad'] },
        enemyPlays: true,
      },
    };
  });
}

export interface BenchCase {
  name: string;
  /** What to do, and what the rules say should come of it. */
  doThis: string;
  expect: string;
  /** Who you lead, if it matters. */
  leader?: string;
  yours: BenchUnit[];
  hand?: string[];
  theirs: BenchUnit[];
  life?: number;
}

const units = (...cards: string[]): BenchUnit[] => cards.map((card) => ({ card }));

/** The cases from "Fine print" in DESIGN.md that are easiest to get wrong, ready to try. A test plays each one. */
export const BENCH_CASES: BenchCase[] = [
  {
    name: 'Ambush',
    doThis: 'Attack the Spitfire Squadron with the Light Tank.',
    expect: 'The Spitfires hit first. The tank is destroyed and they take nothing.',
    yours: units('light-tank'),
    theirs: units('spitfire-squadron'),
  },
  {
    name: 'Bombard against Ambush',
    doThis: 'Attack the Spitfire Squadron with the Field Gun.',
    expect: 'Bombard wins. The Spitfires are destroyed and the gun takes nothing.',
    yours: units('field-gun'),
    theirs: units('spitfire-squadron'),
  },
  {
    name: 'Dug In',
    doThis: 'Play one Air Strike on the Entrenched Infantry, then the other.',
    expect: 'The first does nothing and uses up Dug In. The second destroys it.',
    yours: [],
    hand: ['air-strike', 'air-strike'],
    theirs: units('entrenched-infantry'),
  },
  {
    name: 'Armor and the last point',
    doThis: 'Attack Tiger I with the Rifle Squad.',
    expect: 'Armor 2 cannot stop the last point, so the Tiger takes 1.',
    yours: units('rifle-squad'),
    theirs: units('tiger-i'),
  },
  {
    name: 'Overrun',
    doThis: 'Attack the Rifle Squad with Desert Rats.',
    expect: 'The squad needs 2 of the 4 damage. The other 2 hit Rommel.',
    yours: units('desert-rats'),
    theirs: units('rifle-squad'),
  },
  {
    name: 'Guard while Concealed',
    doThis: 'Pick up the Light Tank.',
    expect: 'The Commandos have Guard but are Concealed, so you can attack Rommel and not them.',
    yours: units('light-tank'),
    theirs: [{ card: 'commandos', buffs: [{ strength: 0, toughness: 0, keywords: ['guard'], lasts: 'forGood' }] }],
  },
  {
    name: 'Reaching a Concealed unit',
    doThis: 'Try the Air Strike, then play Artillery Barrage.',
    expect: 'The Air Strike cannot choose the Commandos. The barrage hits everyone, so it reaches them.',
    yours: [],
    hand: ['air-strike', 'artillery-barrage'],
    theirs: units('commandos', 'veteran-infantry'),
  },
  {
    name: 'Suppressed',
    doThis: 'Play Smoke Screen, then end your turn.',
    expect: 'Chance picks two of the three. Those two cannot attack in the next enemy turn.',
    yours: [],
    hand: ['smoke-screen'],
    theirs: units('cruiser', 'heavy-tank', 'battleship'),
  },
  {
    name: 'Returning a unit',
    doThis: 'Play Operation Dynamo on the damaged Desert Rats, then play them again.',
    expect: 'They cost 2 instead of 4 and come back without damage.',
    yours: [{ card: 'desert-rats', damage: 3 }],
    hand: ['operation-dynamo'],
    theirs: [],
  },
  {
    name: 'Attacking again',
    doThis: 'Attack Rommel with Panzer III, play Relentless Advance on it, and attack again.',
    expect: 'Two attacks for 3 each. Relentless Advance cannot be played before the first.',
    yours: units('panzer-iii'),
    hand: ['relentless-advance'],
    theirs: [],
  },
  {
    name: 'Always-on effects',
    doThis: 'Look at your Armored Car, then play Panzergrenadiers and attack with them.',
    expect: 'Afrika Korps gives both +1 Strength. The Armored Car is a Tank, so the Panzergrenadiers have Blitz.',
    yours: units('afrika-korps', 'armored-car'),
    hand: ['panzergrenadiers'],
    theirs: [],
  },
  {
    name: 'Air, Land and Naval',
    doThis: 'Pick up Flak Battery, Torpedo Boat and Strafing Run, and see which enemies light up.',
    expect: 'Only the Stuka, only the Cruiser, and only the Tank, the Artillery and the Infantry.',
    yours: [],
    hand: ['flak-battery', 'torpedo-boat', 'strafing-run'],
    theirs: units('stuka', 'cruiser', 'panzer-iii', 'field-gun', 'rifle-squad'),
  },
  {
    name: 'A destroyed unit this turn',
    doThis: 'Attack the Rifle Squad with the Field Gun, then play Captured Fuel.',
    expect: 'You draw 2 cards instead of 1.',
    yours: units('field-gun'),
    hand: ['captured-fuel'],
    theirs: units('rifle-squad'),
  },
  {
    name: 'A waiting discount',
    doThis: 'Use Lend-Lease, play M4 Sherman, and look at what the Heavy Tank costs.',
    expect: 'The Sherman costs 1 instead of 3 and uses up Lend-Lease. It makes your next Tank cost 1 less, so the Heavy Tank costs 5.',
    leader: 'roosevelt',
    yours: [],
    hand: ['m4-sherman', 'heavy-tank'],
    theirs: [],
  },
  {
    name: 'A full board',
    doThis: 'Play Siberian Reserves, then try your Directive.',
    expect: 'One Conscript finds room and the other two are lost. With 6 units in play the Directive is refused, so no Supply is wasted.',
    leader: 'zhukov',
    yours: units('t-34', 't-34', 't-34', 't-34', 't-34'),
    hand: ['siberian-reserves'],
    theirs: [],
  },
  {
    name: 'More Directive damage',
    doThis: 'Use Carrier Strike on the Medium Tank.',
    expect: 'It deals 1, and 1 more for each carrier, in one hit of 3. Armor 1 stops 1 of that, so the tank takes 2.',
    leader: 'yamamoto',
    yours: units('carrier-akagi', 'carrier-akagi'),
    theirs: units('medium-tank'),
  },
  {
    name: 'Until your next turn',
    doThis: 'Use Whiteout on the Veteran Infantry, then end your turn.',
    expect: 'It has 0 Strength, so it cannot attack in the enemy turn. It has its 2 Strength back when your turn starts.',
    leader: 'mannerheim',
    yours: [],
    theirs: units('veteran-infantry'),
  },
  {
    name: 'Shooting while Concealed',
    doThis: 'End your turn.',
    expect: 'Simo Häyhä deals 2 damage to the Rifle Squad and destroys it. That is not an attack, so he stays Concealed.',
    leader: 'mannerheim',
    yours: units('simo-hayha'),
    theirs: units('rifle-squad'),
  },
];

export function setupFor({ leader, yours, hand = [], theirs, life }: BenchCase): BenchSetup {
  const setup = emptyBench();
  return { ...setup, you: { ...setup.you, leader: leader ?? setup.you.leader, units: yours, hand }, enemy: { ...setup.enemy, units: theirs, life: life ?? setup.enemy.life }, enemyPlays: true };
}
