/** What is on each card's picture. The figures are the game's own models; `studio.ts` sets them up and draws them. */
import type { Nation } from '../src/ui/battle/models/marks';

/** Somebody or something in the picture. Turned by `turn`: 0 looks at us, 1 is towards the right edge, -1 to the left. */
export interface Actor {
  model: string;
  nation?: Nation;
  /** To the right, up and towards us, in halves of a unit's base. */
  x?: number;
  y?: number;
  z?: number;
  turn?: number;
  size?: number;
  /** Nose up, and leaning over to its left. */
  nose?: number;
  lean?: number;
  /** How thick the ink is around it, where the usual line would hide thin things. */
  ink?: number;
  /** Only what is above this height counts when the picture is framed. */
  above?: number;
  /** Not counted when the picture is framed, so it may stand half outside. */
  extra?: boolean;
}
/** Clouds of round shapes, as the smoke and fire on the board. */
export interface Puff {
  of: 'fire' | 'smoke' | 'dust' | 'spray' | 'snow' | 'haze' | 'steam';
  x?: number;
  y?: number;
  z?: number;
  size?: number;
  count?: number;
  wide?: number;
  high?: number;
}
export type Far = 'hills' | 'dunes' | 'forest' | 'mountains' | 'ruins' | 'factory' | 'city' | 'islands' | 'cliffs' | 'nothing';
export interface Picture {
  place: 'land' | 'desert' | 'snow' | 'sea' | 'sky' | 'mud' | 'table' | 'poster';
  /** The colour of a poster, which has nothing behind it but a disc. */
  ground?: string;
  time?: 'day' | 'dawn' | 'dusk' | 'night';
  far?: Far;
  actors: Actor[];
  puffs?: Puff[];
  /** Falling snow. */
  flakes?: number;
  /** Beams of light in the sky. */
  beams?: number;
  /** From how high we look, in degrees, and how much room is left around everything. */
  from?: number;
  room?: number;
}

const HOME: Record<string, Pick<Picture, 'place' | 'far'>> = {
  churchill: { place: 'land', far: 'hills' }, rommel: { place: 'desert', far: 'dunes' }, roosevelt: { place: 'land', far: 'hills' },
  zhukov: { place: 'mud', far: 'ruins' }, yamamoto: { place: 'sea', far: 'islands' }, mannerheim: { place: 'snow', far: 'forest' },
  common: { place: 'land', far: 'hills' }, token: { place: 'land', far: 'hills' },
};

/** The usual picture of a unit: itself, where its side fights or where such a unit belongs. */
export function portrait(id: string, type: string, pool: string): Picture {
  const own = OWN[id];
  const home = HOME[pool] ?? HOME.common;
  const turn = { infantry: 0.5, tank: 0.62, artillery: 0.66, air: 0.75, naval: 0.72 }[type] ?? 0.6;
  const me: Actor = { model: id, turn };
  const usual: Picture =
    type === 'air' ? { place: 'sky', far: 'nothing', from: -4, actors: [{ ...me, nose: 0.1, lean: 0.35 }] }
    : type === 'naval' ? { place: 'sea', far: 'nothing', from: 9, actors: [me], puffs: [{ of: 'spray', x: 0.66, z: 0.62, size: 0.07, count: 14, wide: 0.17, high: 0.05 }] }
    : { ...home, from: 11, actors: [me] };
  return { ...usual, ...own, actors: own?.actors ?? usual.actors };
}

const row = (model: string, spots: [x: number, z: number, y?: number][], rest: Partial<Actor> = {}): Actor[] => spots.map(([x, z, y = 0]) => ({ model, x, z, y, ...rest }));

/** What makes one unit's picture different from the usual one. */
const OWN: Record<string, Partial<Picture>> = {
  'fighter-patrol': { actors: [{ model: 'fighter-patrol', turn: 0.75, nose: 0.12, lean: 0.4 }, { model: 'fighter-patrol', turn: 0.75, nose: 0.12, lean: 0.3, x: 1.7, y: 1.5, z: -4, extra: true }] },
  'medium-bomber': { actors: [{ model: 'medium-bomber', turn: 0.7, nose: 0.06, lean: 0.25 }, { model: 'medium-bomber', turn: 0.7, nose: 0.06, lean: 0.2, x: 2, y: 1, z: -3.4, extra: true }] },
  'field-medic': { far: 'ruins' },
  'entrenched-infantry': { place: 'mud', far: 'nothing' },
  'torpedo-boat': { puffs: [{ of: 'spray', x: 0.5, z: 0.5, size: 0.09, count: 22, wide: 0.28, high: 0.08 }, { of: 'spray', x: -0.9, z: -0.9, size: 0.13, count: 20, wide: 0.45, high: 0.12 }] },
  battleship: { time: 'dusk', puffs: [{ of: 'smoke', x: 1.0, y: 0.52, z: 0.85, size: 0.11, count: 9, wide: 0.16, high: 0.14 }, { of: 'fire', x: 0.86, y: 0.46, z: 0.78, size: 0.09, count: 7, wide: 0.09, high: 0.06 }] },
  'home-guard': { far: 'cliffs' },
  commandos: { time: 'night', far: 'cliffs' },
  'spitfire-squadron': { actors: [{ model: 'spitfire-squadron', turn: 0.72, nose: 0.16, lean: 0.5 }, ...row('spitfire-squadron', [[-1.9, -2.6, 0.7], [1.9, -3.6, 1.1]], { turn: 0.72, nose: 0.14, lean: 0.42, extra: true })] },
  'desert-rats': { place: 'desert', far: 'dunes', puffs: [{ of: 'dust', x: -0.9, z: -1, size: 0.17, count: 14, wide: 0.6, high: 0.25 }] },
  'matilda-ii': { place: 'desert', far: 'dunes' },
  'lancaster-bomber': { time: 'night', beams: 3, far: 'city' },
  'afrika-korps': { from: 9 },
  'armored-car': { puffs: [{ of: 'dust', x: -0.9, z: -1, size: 0.16, count: 13, wide: 0.55, high: 0.22 }] },
  panzergrenadiers: { place: 'land', far: 'hills' },
  'tiger-i': { place: 'land', far: 'forest' },
  '88-mm-gun': { from: 9 },
  stuka: { actors: [{ model: 'stuka', turn: 0.7, nose: -0.55, lean: 0.25 }], far: 'nothing' },
  'm4-sherman': { far: 'cliffs' },
  'us-marines': { place: 'mud', far: 'islands' },
  '101st-airborne': { time: 'dawn', actors: [{ model: '101st-airborne', turn: 0.5 }, ...row('parachutist', [[-1.7, -2.4, 1.5], [1.5, -3, 1.9], [0.2, -4.4, 2.3]], { size: 0.8, extra: true, ink: 0.014 })] },
  'b-17-flying-fortress': { actors: [{ model: 'b-17-flying-fortress', turn: 0.68, nose: 0.05, lean: 0.25 }, ...row('b-17-flying-fortress', [[-2.6, -4, 1.2], [2.8, -4.6, 0.8]], { turn: 0.68, nose: 0.05, lean: 0.2, extra: true })] },
  'conscript-squad': { far: 'ruins' },
  conscript: { place: 'snow', far: 'forest' },
  'night-witches': { time: 'night', far: 'forest', from: 2 },
  't-34': { place: 'snow', far: 'forest' },
  'katyusha-battery': { time: 'dusk', far: 'nothing', puffs: [{ of: 'smoke', x: -1.25, y: 0.1, z: -1.3, size: 0.2, count: 18, wide: 0.5, high: 0.5 }, { of: 'fire', x: -0.7, y: 0.75, z: -0.85, size: 0.1, count: 9, wide: 0.16, high: 0.12 }] },
  partisans: { place: 'land', far: 'forest' },
  'pavlovs-house': { from: 12, puffs: [{ of: 'smoke', x: -1.3, y: 0.4, z: -2, size: 0.24, count: 13, wide: 0.35, high: 1.5 }] },
  'a6m-zero': { time: 'dawn' },
  'kate-torpedo-bomber': { place: 'sea', far: 'nothing', from: 4, actors: [{ model: 'kate-torpedo-bomber', y: 0.5, turn: 0.72, lean: 0.15 }] },
  'submarine-i-19': { time: 'dusk', puffs: [{ of: 'spray', x: 0.8, z: 0.78, size: 0.06, count: 16, wide: 0.17, high: 0.04 }] },
  'carrier-akagi': { from: 14, far: 'nothing' },
  'uss-enterprise': { from: 14 },
  'flak-battery': { time: 'night', beams: 3, far: 'city' },
  yamato: { from: 9, far: 'nothing' },
  'ski-patrol': { flakes: 40 },
  'sissi-rangers': { time: 'dusk', flakes: 30 },
  'mannerheim-line': { from: 14, flakes: 20, actors: [{ model: 'mannerheim-line', x: -0.2, z: -0.5, turn: 0.4 }, { model: 'teeth', x: 0.35, z: 0.75, turn: 0.4 }, { model: 'spruce', x: -1.35, z: -1.4, size: 1.2 }, { model: 'spruce', x: 1.3, z: -1.7, size: 1.35 }] },
  'simo-hayha': { flakes: 40, from: 8 },
  'captured-t-26': { flakes: 30 },
  'brewster-squadron': { actors: [{ model: 'brewster-squadron', turn: 0.75, nose: 0.1, lean: 0.4 }, { model: 'brewster-squadron', turn: 0.75, nose: 0.1, lean: 0.35, x: 1.6, y: 1.5, z: -4, extra: true }] },
};

/** Operations have no model of their own, so each has a scene. */
export const SCENES: Record<string, Picture> = {
  'field-repairs': { place: 'land', far: 'forest', from: 12, actors: [{ model: 'medium-tank', x: 0.25, z: -0.5, turn: 0.9 }, { model: 'mechanic', x: -0.35, z: 0.75, turn: 2.6 }, { model: 'toolbox', x: 0.45, z: 0.95, turn: 0.4 }] },
  'forced-march': { place: 'land', far: 'hills', from: 10, room: 1.12, actors: [...row('rifle-squad', [[0.9, 0.9], [-0.5, -0.5], [-1.9, -1.9], [-3.3, -3.3]], { turn: 0.5 })], puffs: [{ of: 'dust', x: -1.2, z: -1.4, size: 0.09, count: 24, wide: 1.5, high: 0.08 }] },
  fortify: { place: 'mud', far: 'hills', from: 14, actors: [{ model: 'sandbags', turn: 0.3, size: 1.15 }, { model: 'plates', turn: 0.3, z: 0.24, size: 1.15 }, { model: 'veteran-infantry', z: -0.35, turn: 0.3, size: 0.85 }] },
  'smoke-screen': { place: 'land', far: 'hills', from: 10, actors: [{ model: 'light-tank', x: -0.2, z: -0.6, turn: 0.7 }], puffs: [{ of: 'haze', x: 0.95, y: 0, z: 0.15, size: 0.26, count: 26, wide: 0.5, high: 0.7 }, { of: 'haze', x: -1.3, z: -0.7, size: 0.28, count: 22, wide: 0.5, high: 1 }, { of: 'haze', x: 0, z: -2.2, size: 0.4, count: 26, wide: 1.8, high: 1 }] },
  'strafing-run': { place: 'land', far: 'hills', from: 7, room: 1.0, actors: [{ model: 'fighter-patrol', x: -0.9, y: 1.4, z: -1.3, turn: 0.9, nose: -0.3, lean: 0.1 }, { model: 'lorry-crates', x: 0.9, z: 0.5, turn: 0.9, size: 0.9 }], puffs: [[0.35, 0.75], [-0.05, 0.45], [-0.45, 0.15], [-0.85, -0.15], [-1.25, -0.45]].map(([x, z]): Puff => ({ of: 'dust', x, z, size: 0.075, count: 9, wide: 0.06, high: 0.42 })) },
  'air-strike': { place: 'land', far: 'ruins', from: 4, actors: [{ model: 'medium-bomber', x: -0.1, y: 2, z: -0.4, turn: 0.75, lean: 0.12 }, { model: 'bomb', x: 0.35, y: 1.35, turn: 0.75, nose: -1.1 }, { model: 'bomb', x: 0.05, y: 1.05, turn: 0.75, nose: -1.2 }, { model: 'bomb', x: -0.25, y: 0.75, turn: 0.75, nose: -1.3 }], puffs: [{ of: 'fire', x: -0.75, y: 0, size: 0.15, count: 16, wide: 0.24, high: 0.35 }, { of: 'smoke', x: -0.85, y: 0.35, z: -0.25, size: 0.18, count: 18, wide: 0.36, high: 0.6 }] },
  requisition: { place: 'land', far: 'hills', from: 13, actors: [{ model: 'lorry-crates', x: -0.2, z: -0.4, turn: 0.9, size: 1.2 }, { model: 'quartermaster', x: 0.6, z: 0.9, turn: 0.3, size: 0.8 }] },
  'artillery-barrage': { place: 'mud', time: 'dusk', far: 'hills', from: 11, room: 1.05, actors: [...row('field-gun', [[0.55, 0.55], [-0.75, -0.75], [-1.9, -2]], { turn: 0.7 })], puffs: [[1.5, 1.25], [0.2, 0.05], [-0.95, -1.2]].flatMap(([x, z]): Puff[] => [{ of: 'smoke', x: x + 0.2, y: 0.78, z: z + 0.1, size: 0.13, count: 10, wide: 0.2, high: 0.26 }, { of: 'fire', x, y: 0.72, z, size: 0.1, count: 8, wide: 0.1, high: 0.1 }]) },
  'direct-hit': { place: 'mud', far: 'nothing', from: 9, actors: [{ model: 'light-tank', turn: 0.7, lean: -0.14, y: 0.05 }], puffs: [{ of: 'fire', x: 0, y: 0.55, z: -0.3, size: 0.19, count: 30, wide: 0.36, high: 0.55 }, { of: 'smoke', x: -0.1, y: 1, z: -0.7, size: 0.25, count: 30, wide: 0.55, high: 0.8 }, { of: 'dust', y: 0, z: 0.1, size: 0.11, count: 26, wide: 1.1, high: 0.12 }] },
  'reserve-crate': { place: 'land', far: 'hills', from: 5, actors: [{ model: 'chute', y: 0.5, turn: 0.4, ink: 0.014 }, { model: 'chute', x: -1.8, y: 1.2, z: -3, turn: 0.2, extra: true, ink: 0.014 }, { model: 'chute', x: 2, y: 1.6, z: -3.6, turn: 0.2, extra: true, ink: 0.014 }] },

  'operation-dynamo': { place: 'sea', time: 'dusk', far: 'cliffs', from: 11, actors: [{ model: 'little-ship', x: 0.45, z: 0.6, turn: 0.8 }, { model: 'little-ship', x: -1, z: -0.5, turn: 0.75, size: 0.9 }, { model: 'destroyer', x: 0.6, z: -2.3, turn: 0.95, size: 1.2 }], puffs: [{ of: 'smoke', x: -2.6, y: 0.4, z: -4.5, size: 0.5, count: 18, wide: 0.7, high: 2.2 }] },
  'their-finest-hour': { place: 'land', time: 'dusk', far: 'city', from: 1, beams: 2, actors: [{ model: 'spitfire-squadron', x: 0.4, y: 1.3, turn: 0.65, nose: 0.25, lean: 0.35 }, { model: 'spitfire-squadron', x: -1.1, y: 1.75, z: -1.1, turn: 0.65, nose: 0.25, lean: 0.35 }, { model: 'spitfire-squadron', x: 1.6, y: 2.2, z: -2, turn: 0.65, nose: 0.25, lean: 0.35 }] },
  'bletchley-park': { place: 'table', from: 24, room: 0.98, actors: [{ model: 'cipher', turn: 0.35 }] },
  'captured-fuel': { place: 'desert', far: 'dunes', from: 12, actors: [{ model: 'lorry-drums', x: -0.35, z: -0.5, turn: 0.85, size: 1.2 }, { model: 'drums', nation: 'churchill', x: 0.65, z: 0.75, turn: 0.2 }] },
  'devils-gardens': { place: 'desert', time: 'dusk', far: 'dunes', from: 17, actors: [{ model: 'warning', x: -0.55, z: -0.2, turn: 0.3, ink: 0.014 }, ...row('mine', [[0.35, 0.75], [0.95, 0.1], [0.2, -0.5], [-0.4, 0.95], [1.2, -0.9]], { size: 2.1 })] },
  'relentless-advance': { place: 'desert', far: 'dunes', from: 9, actors: [...row('panzer-iii', [[0.45, 0.6], [-0.95, -0.9], [-2.3, -2.4]], { turn: 0.55 })], puffs: [{ of: 'dust', x: -0.35, z: -0.4, size: 0.13, count: 20, wide: 0.4, high: 0.18 }, { of: 'dust', x: -1.7, z: -1.9, size: 0.18, count: 24, wide: 0.6, high: 0.3 }, { of: 'dust', x: -3, z: -3.6, size: 0.34, count: 26, wide: 1, high: 0.7 }] },
  'war-bonds': { place: 'table', from: 20, actors: [{ model: 'bonds', turn: 0.25 }] },
  'production-line': { place: 'table', far: 'factory', from: 11, actors: [...row('m4-sherman', [[0.7, 0.8], [-0.55, -0.7], [-1.75, -2.2], [-2.9, -3.7]], { turn: 0.6 })] },
  'operation-overlord': { place: 'sea', time: 'dawn', far: 'cliffs', from: 13, actors: [{ model: 'landing-craft', x: 0.4, z: 0.7, turn: 2.6 }, { model: 'landing-craft', x: -1.15, z: -0.1, turn: 2.7 }, { model: 'landing-craft', x: 1.5, z: -1, turn: 2.6 }], puffs: [{ of: 'smoke', x: 0.6, y: 0.4, z: -6, size: 0.5, count: 10, wide: 0.6, high: 1.2 }, { of: 'smoke', x: -3, y: 0.4, z: -6, size: 0.4, count: 8, wide: 0.5, high: 1 }] },
  ura: { place: 'snow', far: 'ruins', from: 8, actors: [{ model: 'shock-army', x: 0.3, z: 0.5, turn: 0.2 }, { model: 'conscript-squad', x: -1.2, z: -0.5, turn: 0.45 }, { model: 'conscript-squad', x: 1.5, z: -0.9, turn: 0.35 }] },
  'siberian-reserves': { place: 'snow', far: 'forest', from: 11, flakes: 50, actors: [{ model: 'locomotive', x: 0.7, z: 0.5, turn: 0.7, size: 1.2 }, { model: 'wagon', x: -0.4, z: -0.85, turn: 0.7, size: 1.2 }, { model: 'wagon', x: -1.45, z: -2.15, turn: 0.7, size: 1.2 }], puffs: [{ of: 'steam', x: 0.85, y: 1.25, z: 0.6, size: 0.12, count: 9, wide: 0.1, high: 0.25 }, { of: 'steam', x: 0.35, y: 1.5, z: 0, size: 0.2, count: 16, wide: 0.35, high: 0.3 }, { of: 'steam', x: -0.7, y: 1.75, z: -1.2, size: 0.26, count: 18, wide: 0.7, high: 0.35 }] },
  'operation-bagration': { place: 'mud', time: 'dawn', far: 'hills', from: 9, actors: [{ model: 't-34', x: 0.5, z: 0.6, turn: 0.55 }, { model: 't-34', x: -0.95, z: -0.6, turn: 0.55 }, { model: 't-34', x: 1.4, z: -1.6, turn: 0.55 }], puffs: [{ of: 'fire', x: -1.9, y: 0.2, z: -4, size: 0.4, count: 10, wide: 0.6, high: 0.5 }, { of: 'smoke', x: -1.9, y: 0.8, z: -4.4, size: 0.5, count: 18, wide: 1.1, high: 1.5 }] },
  'long-lance-torpedo': { place: 'sea', time: 'night', far: 'nothing', from: 15, actors: [{ model: 'torpedo', x: 0.3, y: 0.1, z: 0.7, turn: 2.45, size: 1.1 }, { model: 'cruiser', nation: 'neutral', x: 1.1, z: -2.6, turn: 1.4, size: 1.2 }], puffs: [{ of: 'spray', x: -0.5, z: 1.5, size: 0.05, count: 26, wide: 0.22, high: 0.03 }, { of: 'spray', x: 0.95, z: -0.05, size: 0.045, count: 14, wide: 0.1, high: 0.05 }] },
  'night-action': { place: 'sea', time: 'night', far: 'islands', from: 9, actors: [{ model: 'yukikaze', turn: 0.75 }, { model: 'searchlight', x: 0.35, y: 0.5, z: 0.4, turn: 0.8 }] },
  'decisive-battle': { place: 'sea', time: 'dusk', far: 'nothing', from: 11, actors: [{ model: 'yamato', x: -0.5, z: 0.7, turn: 0.95, size: 1.15 }, { model: 'battleship', nation: 'neutral', x: 1.2, z: -2.6, turn: -0.9, size: 1.1 }], puffs: [{ of: 'spray', x: 1.7, z: 0.3, y: 0, size: 0.12, count: 24, wide: 0.12, high: 1 }, { of: 'spray', x: -1.2, z: -1.2, y: 0, size: 0.13, count: 24, wide: 0.12, high: 1.2 }, { of: 'fire', x: 0.62, y: 0.42, z: 1.35, size: 0.085, count: 8, wide: 0.1, high: 0.07 }, { of: 'fire', x: 0.2, y: 0.4, z: -2, size: 0.1, count: 8, wide: 0.12, high: 0.07 }] },
  'dawn-raid': { place: 'sea', time: 'dawn', far: 'islands', from: 5, actors: [{ model: 'a6m-zero', x: 0.45, y: 0.9, z: 0.3, turn: 0.7, lean: 0.15 }, { model: 'a6m-zero', x: -1.1, y: 1.3, z: -0.9, turn: 0.7, lean: 0.15 }, { model: 'a6m-zero', x: 1.6, y: 1.75, z: -2, turn: 0.7, lean: 0.15 }] },
  'molotov-cocktail': { place: 'snow', time: 'dusk', far: 'forest', from: 8, actors: [{ model: 'bottle', x: 0.25, y: 0.1, z: 1.1, turn: 0.3, lean: 0.12 }, { model: 'light-tank', nation: 'neutral', x: -0.95, z: -0.9, turn: 0.5 }], puffs: [{ of: 'fire', x: -1, y: 0.55, z: -1, size: 0.15, count: 18, wide: 0.24, high: 0.35 }, { of: 'smoke', x: -1.1, y: 1, z: -1.3, size: 0.2, count: 18, wide: 0.24, high: 0.9 }] },
  'motti-tactics': { place: 'snow', far: 'forest', from: 14, flakes: 25, actors: [{ model: 'lorry-crates', nation: 'neutral', x: -0.1, z: -0.7, turn: 1.3 }, { model: 'ski-patrol', x: 1, z: 0.7, turn: -2.3 }, { model: 'ski-patrol', x: -1.25, z: 0.5, turn: 2.5 }] },
  'deep-winter': { place: 'snow', far: 'forest', from: 10, flakes: 170, actors: [{ model: 'medium-tank', nation: 'neutral', turn: 0.7, y: -0.14, lean: 0.05 }], puffs: [{ of: 'snow', x: 0.35, z: 0.85, y: -0.08, size: 0.17, count: 22, wide: 0.5, high: 0.08 }, { of: 'snow', x: -0.7, z: 0.2, y: -0.08, size: 0.2, count: 20, wide: 0.45, high: 0.12 }, { of: 'snow', x: -0.12, y: 0.68, z: -0.12, size: 0.075, count: 12, wide: 0.18, high: 0.03 }] },
};
