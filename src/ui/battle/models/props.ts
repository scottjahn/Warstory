/** Things that only come by: lorries, landing craft, a train, crates on parachutes. */
import { Kit } from './kit';
import { mark, type Maker } from './marks';
import { hull, smallPlane } from './ships';
import { crate, drum, flag, soldier, wheel } from './soldiers';

const { PI } = Math;
const still = (kit: Kit) => ({ kit, rest: 0, height: 0 });

/** What stands on the back of a lorry. */
const lorry = (load: (kit: Kit, nation: Parameters<Maker>[0]) => void): Maker => (nation) => {
  const kit = new Kit();
  kit.both((s) => { for (const z of [-0.62, 0.34, 0.68]) wheel(kit, s * 0.33, z, 0.17, 0.12); });
  kit.box('dark', 0.34, 0.08, 1.7, { y: 0.26, z: 0.04 }).box('paint', 0.42, 0.24, 0.36, { y: 0.42, z: -0.72 }).box('paint', 0.62, 0.46, 0.34, { y: 0.57, z: -0.37 }).box('glass', 0.5, 0.17, 0.02, { y: 0.68, z: -0.55 });
  kit.box('wood', 0.66, 0.05, 1.08, { y: 0.36, z: 0.38 }).both((s) => kit.box('paint', 0.03, 0.2, 1.08, { x: s * 0.33, y: 0.47, z: 0.38 }));
  load(kit, nation);
  kit.both((s) => mark(kit, nation, 0.11, { x: s * 0.316, y: 0.56, z: -0.36, rz: (-s * PI) / 2 }));
  return still(kit);
};

const landingCraft: Maker = (nation) => {
  const kit = new Kit();
  kit.box('foam', 1.0, 0.02, 1.9, { y: 0.01, z: 0.06 }).box('hull', 0.74, 0.06, 1.5, { y: 0.06 }).both((s) => kit.box('hull', 0.06, 0.4, 1.5, { x: s * 0.36, y: 0.24 })).box('hull', 0.74, 0.34, 0.3, { y: 0.24, z: 0.72 }).box('trim', 0.62, 0.44, 0.05, { y: 0.28, z: -0.8, rx: 0.25 });
  const men = new Kit();
  for (const [x, z] of [[-0.17, -0.42], [0.17, -0.3], [-0.16, 0.02], [0.18, 0.14], [0, 0.4]]) soldier(men, nation, x, z, 0, { pose: 'kneel', arms: 'none' });
  for (const { geometry, stuff } of men.shapes) kit.add(stuff, geometry, { y: 0.08 });
  kit.both((s) => mark(kit, nation, 0.13, { x: s * 0.395, y: 0.26, z: 0.5, rz: (-s * PI) / 2 }));
  return still(kit);
};

/** A fishing boat, as came across in their hundreds. */
const littleShip: Maker = (nation) => {
  const kit = new Kit();
  hull(kit, 1.5, 0.52, 0.24);
  kit.box('white', 0.3, 0.22, 0.32, { y: 0.35, z: 0.24 }).box('glass', 0.26, 0.07, 0.02, { y: 0.4, z: 0.075 }).bar('wood', 'y', 0.016, 0.022, 0.7, { y: 0.58, z: -0.1 }, 5);
  kit.plate('white', [[0, 0], [0.34, 0], [0, -0.52]], 0.012, { x: 0.01, y: 0.34, z: -0.1, rx: PI / 2 - 0.02, ry: PI / 2 });
  mark(kit, nation, 0.08, { y: 0.262, z: -0.5 });
  return still(kit);
};

const locomotive: Maker = (nation) => {
  const kit = new Kit();
  kit.bar('dark', 'z', 0.2, 0.2, 0.94, { y: 0.46, z: -0.2 }, 12).box('paint', 0.5, 0.52, 0.42, { y: 0.54, z: 0.46 }).box('dark', 0.56, 0.05, 0.5, { y: 0.82, z: 0.46 }).box('dark', 0.44, 0.1, 1.5, { y: 0.24, z: 0.04 });
  kit.bar('dark', 'y', 0.09, 0.07, 0.24, { y: 0.74, z: -0.52 }, 9).dome('brass', 0.09, { y: 0.64, z: -0.14 }, 8).both((s) => { for (const z of [-0.5, -0.16, 0.18]) kit.bar('red', 'x', 0.16, 0.16, 0.06, { x: s * 0.24, y: 0.16, z }, 11); kit.box('steel', 0.03, 0.04, 0.76, { x: s * 0.29, y: 0.16, z: -0.16 }); });
  kit.box('red', 0.5, 0.1, 0.06, { y: 0.2, z: -0.74 });
  mark(kit, nation, 0.13, { y: 0.46, z: -0.68, rx: -PI / 2 });
  return still(kit);
};
const wagon: Maker = (nation) => {
  const kit = new Kit();
  kit.box('dark', 0.44, 0.08, 1.3, { y: 0.24 }).box('trim', 0.54, 0.44, 1.24, { y: 0.52 }).box('dark', 0.6, 0.04, 1.28, { y: 0.76 }).both((s) => { for (const z of [-0.42, 0.42]) kit.bar('dark', 'x', 0.13, 0.13, 0.06, { x: s * 0.24, y: 0.13, z }, 10); kit.box('dark', 0.02, 0.34, 0.36, { x: s * 0.275, y: 0.5 }); });
  mark(kit, nation, 0.12, { x: 0.28, y: 0.54, z: 0.4, rz: -PI / 2 });
  return still(kit);
};

const chute: Maker = (nation) => {
  const kit = new Kit();
  crate(kit, 0, 0, 0, 0.42, 0.3);
  kit.dome('white', 0.62, { y: 1.06, sy: 0.62 }, 12).both((s) => kit.both((t) => kit.bar('wood', 'y', 0.008, 0.008, 0.86, { x: s * 0.25, y: 0.7, z: t * 0.18, rz: -s * 0.55, rx: t * 0.4 }, 4)));
  mark(kit, nation, 0.2, { y: 1.45 });
  return still(kit);
};
const parachutist: Maker = (nation) => {
  const kit = new Kit();
  soldier(kit, nation, 0, 0, 0, { arms: 'none' });
  kit.dome('white', 0.62, { y: 1.5, sy: 0.62 }, 12).both((s) => kit.both((t) => kit.bar('wood', 'y', 0.008, 0.008, 0.94, { x: s * 0.26, y: 1.08, z: t * 0.18, rz: -s * 0.5, rx: t * 0.36 }, 4)));
  return still(kit);
};

export const PROPS = {
  'lorry-crates': lorry((kit) => { crate(kit, -0.14, 0.38, 0.12, 0.32, 0.1); crate(kit, 0.12, 0.38, 0.52, 0.34, -0.1); crate(kit, -0.16, 0.38, 0.72, 0.26, 0.2); crate(kit, -0.06, 0.64, 0.3, 0.26, 0.4); }),
  'lorry-drums': lorry((kit) => { const drums = new Kit(); for (const x of [-0.18, 0.12]) for (const z of [0.02, 0.32, 0.62]) drum(drums, x + (z > 0.4 ? 0.03 : 0), z, 0.13); for (const { geometry, stuff } of drums.shapes) kit.add(stuff === 'trim' ? 'red' : stuff, geometry, { y: 0.38 }); }),
  'lorry-men': lorry((kit, nation) => { const men = new Kit(); for (const [x, z] of [[-0.16, 0.06], [0.16, 0.1], [-0.15, 0.42], [0.16, 0.46], [0, 0.76]]) soldier(men, nation, x, z, 0, { pose: 'kneel', hat: 'fur', arms: 'none' }); for (const { geometry, stuff } of men.shapes) kit.add(stuff, geometry, { y: 0.38 }); }),
  'landing-craft': landingCraft,
  'little-ship': littleShip,
  locomotive,
  wagon,
  chute,
  parachutist,
  flag: ((nation) => { const kit = new Kit(); flag(kit, nation, 0, 0, 1.5, 'red'); return still(kit); }) as Maker,
  mine: (() => { const kit = new Kit(); kit.bar('steel', 'y', 0.13, 0.16, 0.07, { y: 0.035 }, 11).bar('red', 'y', 0.045, 0.045, 0.05, { y: 0.09 }, 8); return still(kit); }) as Maker,
  'deck-plane': ((nation) => { const kit = new Kit(); smallPlane(kit, nation, 0, 0, 0, 1); return still(kit); }) as Maker,
  /** A beam of light, standing on its narrow end. */
  beam: (() => { const kit = new Kit(); kit.bar('white', 'y', 0.42, 0.07, 6, { y: 3 }, 14); return still(kit); }) as Maker,
} satisfies Record<string, Maker>;
export type Prop = keyof typeof PROPS;
