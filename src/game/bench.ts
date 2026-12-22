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

export interface BenchCase {
  name: string;
  /** What to do, and what the rules say should come of it. */
  doThis: string;
  expect: string;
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
];

export function setupFor({ yours, hand = [], theirs, life }: BenchCase): BenchSetup {
  const setup = emptyBench();
  return { ...setup, you: { ...setup.you, units: yours, hand }, enemy: { ...setup.enemy, units: theirs, life: life ?? setup.enemy.life }, enemyPlays: true };
}
