/** Which model stands for which card, and what it stands on. */
import type { UnitType } from '../../../engine';
import { AIRCRAFT } from './aircraft';
import { Kit } from './kit';
import type { Maker, Model, Nation } from './marks';
import { PROPS } from './props';
import { SHIPS } from './ships';
import { SOLDIERS } from './soldiers';
import { VEHICLES } from './vehicles';

export type { Model, Nation } from './marks';

const { sin, cos } = Math;

/** By card, and for each unit type the one for cards without a model of their own. */
const MAKERS: Record<string, Maker> = { ...SOLDIERS, ...VEHICLES, ...AIRCRAFT, ...SHIPS };
export const MODELS = Object.keys(MAKERS);
export const modelKey = (card: string, type: UnitType): string => (MAKERS[card] ? card : type);
/** Also for what only comes by. */
export const makeModel = (key: string, nation: Nation): Model => (MAKERS[key] ?? PROPS[key as keyof typeof PROPS])(nation);

/** What a unit stands on: a piece of land, sky or sea. */
export function makeBase(type: UnitType): Kit {
  const kit = new Kit();
  kit.bar('rim', 'y', 0.97, 1, 0.1, { y: 0.05 }, 28);
  if (type === 'air') {
    kit.bar('sky', 'y', 0.9, 0.9, 0.03, { y: 0.1 }, 28);
    for (const [x, z, r] of [[-0.55, 0.42, 0.17], [-0.38, 0.55, 0.13], [-0.7, 0.28, 0.1], [0.5, -0.45, 0.15], [0.66, -0.32, 0.11], [0.34, -0.55, 0.1], [0.62, 0.44, 0.1]]) kit.ball('cloud', r, { x, y: 0.12, z, sy: 0.55 }, 7);
  } else if (type === 'naval') {
    kit.bar('sea', 'y', 0.9, 0.9, 0.03, { y: 0.1 }, 28);
    for (const [x, z, w, turn] of [[-0.62, -0.3, 0.26, 0.1], [0.6, 0.3, 0.3, -0.1], [-0.52, 0.52, 0.2, 0.2], [0.5, -0.5, 0.22, 0], [0.12, 0.74, 0.18, 0.1]]) kit.box('foam', w, 0.012, 0.035, { x, y: 0.118, z, ry: turn });
  } else {
    kit.bar('land', 'y', 0.9, 0.9, 0.03, { y: 0.1 }, 28);
    for (const [x, z, r] of [[-0.68, -0.42, 0.09], [-0.6, -0.5, 0.06], [0.7, -0.36, 0.08], [0.74, 0.3, 0.06], [-0.74, 0.34, 0.07], [0.08, 0.8, 0.07]]) kit.bar('grass', 'y', 0.01, r, r * 1.5, { x, y: 0.11 + r * 0.7, z }, 5);
  }
  return kit;
}

/** The sandbags in front of a unit that is Dug In. */
export function makeSandbags(): Kit {
  const kit = new Kit();
  for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 7 - layer; i++) {
    const a = ((i + layer / 2) / 6 - 0.5) * 1.9;
    kit.ball('bags', 0.13, { x: sin(a) * 0.93, y: 0.17 + layer * 0.12, z: -cos(a) * 0.93, sx: 1.25, sy: 0.55, sz: 0.75, ry: -a }, 7);
  }
  return kit;
}

/** The steel plates at the front of a unit with Guard, which others have to get past. */
export function makePlates(): Kit {
  const kit = new Kit();
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.36;
    kit.box('plate', 0.31, 0.3, 0.05, { x: sin(a) * 1.02, y: 0.21, z: -cos(a) * 1.02, ry: -a });
    kit.box('dark', 0.05, 0.2, 0.03, { x: sin(a) * 1.055, y: 0.21, z: -cos(a) * 1.055, ry: -a });
  }
  return kit;
}
