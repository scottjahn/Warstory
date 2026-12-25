/** Everything on foot, and what soldiers dig, build and ride. */
import { Kit, type Stuff } from './kit';
import { mark, type Maker, type Nation } from './marks';

const { PI, sin, cos } = Math;

interface Man {
  pose?: 'stand' | 'kneel' | 'prone' | 'skirt';
  hat?: 'helmet' | 'cap' | 'peaked' | 'beret' | 'fur' | 'hood' | 'brim';
  arms?: 'rifle' | 'smg' | 'long' | 'none' | 'point';
  pack?: boolean;
  skis?: boolean;
  /** What the clothes are made of, if not of the usual cloth. */
  coat?: Stuff;
}

const NATION_HAT: Record<Nation, Man['hat']> = { churchill: 'brim', rommel: 'helmet', roosevelt: 'helmet', zhukov: 'helmet', yamamoto: 'helmet', mannerheim: 'helmet', neutral: 'helmet' };

/** A head whose middle is at this height, looking ahead. */
function head(one: Kit, y: number, z = 0): void {
  one.ball('skin', 0.115, { y, z }).both((s) => one.box('black', 0.022, 0.036, 0.02, { x: s * 0.042, y: y - 0.005, z: z - 0.106 }));
}
/** What is on a head whose middle is at this height. */
function hatOn(one: Kit, nation: Nation, hat: Man['hat'], y: number, z = 0): void {
  if (hat === 'brim') one.dome('helmet', 0.135, { y: y + 0.045, z, sy: 0.7 }).bar('helmet', 'y', 0.185, 0.2, 0.025, { y: y + 0.045, z }, 12);
  if (hat === 'cap') one.dome('helmet', 0.125, { y: y + 0.04, z, sy: 0.75 }).box('dark', 0.16, 0.02, 0.1, { y: y + 0.045, z: z - 0.14 });
  if (hat === 'peaked') one.bar('helmet', 'y', 0.17, 0.125, 0.07, { y: y + 0.12, z }, 10).bar('red', 'y', 0.126, 0.126, 0.03, { y: y + 0.08, z }, 10).box('dark', 0.17, 0.02, 0.1, { y: y + 0.06, z: z - 0.13 });
  if (hat === 'beret') one.dome('helmet', 0.15, { x: 0.025, y: y + 0.05, z, sy: 0.55 });
  if (hat === 'fur') one.bar('helmet', 'y', 0.145, 0.14, 0.11, { y: y + 0.085, z }, 9).both((s) => one.box('helmet', 0.04, 0.12, 0.09, { x: s * 0.13, y: y + 0.03, z }));
  if (hat === 'hood') one.ball('cloth', 0.15, { y: y + 0.02, z: z + 0.035 }).bar('white', 'y', 0.152, 0.152, 0.025, { y: y + 0.07, z: z + 0.03 }, 9);
  if (hat !== 'helmet') return;
  if (nation === 'rommel' || nation === 'mannerheim') one.dome('helmet', 0.15, { y: y + 0.01, z }).bar('helmet', 'y', 0.15, 0.175, 0.07, { y: y - 0.02, z: z + 0.02 }, 10);
  else one.dome('helmet', 0.155, { y: y + 0.015, z, sy: 1.02 }).bar('helmet', 'y', 0.155, 0.165, 0.03, { y: y + 0.01, z }, 10);
}

/** One soldier. Heads are large, as on toy soldiers, so that they can be made out on a phone. */
export function soldier(kit: Kit, nation: Nation, x: number, z: number, turn: number, { pose = 'stand', hat = NATION_HAT[nation], arms = 'rifle', pack = true, skis = false, coat = 'cloth' }: Man = {}): void {
  const one = new Kit();
  const armed = arms === 'rifle' || arms === 'long' || arms === 'smg';
  const barrel = arms === 'long' ? 0.5 : arms === 'smg' ? 0.14 : 0.3;
  if (pose === 'prone') {
    one.both((s) => one.bar(coat, 'z', 0.06, 0.05, 0.42, { x: s * 0.09, y: 0.07, z: 0.42, ry: s * 0.14 }, 6));
    one.bar(coat, 'z', 0.13, 0.12, 0.38, { y: 0.13, z: 0.08, sy: 0.8 }, 8).both((s) => one.bar(coat, 'z', 0.045, 0.05, 0.24, { x: s * 0.14, y: 0.11, z: -0.16, ry: s * 0.5 }, 6));
    head(one, 0.24, -0.2);
    hatOn(one, nation, hat, 0.24, -0.2);
    one.box('wood', 0.045, 0.06, 0.4, { x: 0.05, y: 0.17, z: -0.42 }).bar('steel', 'z', 0.017, 0.017, barrel, { x: 0.05, y: 0.19, z: -0.6 - barrel / 2 }, 5);
    kit.muzzle(x + 0.05 * cos(turn) - sin(turn) * (0.62 + barrel), 0.2, z - cos(turn) * (0.62 + barrel));
  } else {
    const up = pose === 'kneel' ? 0.12 : 0.34;
    if (pose === 'kneel') one.box(coat, 0.2, 0.12, 0.34, { y: 0.06, z: 0.03 });
    else if (pose === 'skirt') one.bar(coat, 'y', 0.11, 0.19, 0.34, { y: 0.2 }, 9).both((s) => one.box('dark', 0.08, 0.06, 0.14, { x: s * 0.06, y: 0.03 }));
    else one.both((s) => one.box(coat, 0.1, 0.3, 0.13, { x: s * 0.075, y: 0.19, z: s * 0.05, rx: s * 0.22 }).box('dark', 0.11, 0.08, 0.19, { x: s * 0.075, y: 0.04, z: s * 0.09 - 0.02 }));
    one.bar(coat, 'y', 0.15, 0.125, 0.32, { y: up + 0.15, sz: 0.78 }, 8).bar('dark', 'y', 0.135, 0.135, 0.045, { y: up + 0.03, sz: 0.8 }, 8);
    if (pack) one.box('trim', 0.2, 0.2, 0.1, { y: up + 0.19, z: 0.15 });
    if (arms === 'point') one.bar(coat, 'z', 0.04, 0.055, 0.36, { x: 0.17, y: up + 0.3, z: -0.18, rx: 0.3 }, 6).ball('skin', 0.05, { x: 0.17, y: up + 0.36, z: -0.38 }, 6).bar(coat, 'y', 0.055, 0.045, 0.24, { x: -0.18, y: up + 0.16, rz: -0.25 }, 6);
    else one.both((s) => one.bar(coat, 'z', 0.045, 0.055, 0.24, { x: s * 0.15, y: up + 0.2, z: -0.1, ry: s * 0.45, rx: 0.25 }, 6));
    head(one, up + 0.43);
    hatOn(one, nation, hat, up + 0.43);
    if (armed) {
      const stock = arms === 'smg' ? 0.24 : 0.34;
      one.box('wood', 0.045, 0.06, stock, { x: 0.05, y: up + 0.2, z: -0.17, rx: 0.12 }).bar('steel', 'z', 0.017, 0.017, barrel, { x: 0.05, y: up + 0.225, z: -0.17 - stock / 2 - barrel / 2 + 0.05, rx: 0.12 }, 5);
      if (arms === 'smg') one.bar('dark', 'y', 0.05, 0.05, 0.04, { x: 0.05, y: up + 0.15, z: -0.24 }, 8);
      kit.muzzle(x + 0.05 - sin(turn) * (0.25 + barrel), up + 0.28, z - cos(turn) * (0.25 + barrel));
    }
    if (skis) one.both((s) => one.box('wood', 0.06, 0.02, 0.98, { x: s * 0.09, y: 0.012 }).box('wood', 0.06, 0.02, 0.12, { x: s * 0.09, y: 0.04, z: -0.53, rx: 0.5 }).bar('wood', 'y', 0.012, 0.012, 0.6, { x: s * 0.27, y: 0.32, z: 0.1, rx: -0.35 }, 5));
  }
  for (const { geometry, stuff } of one.shapes) kit.add(stuff, geometry, { x, z, ry: turn });
}

/** Three or four side by side, each a little different. */
const squad = (spots: [x: number, z: number, turn: number][], man: Man = {}, more?: (kit: Kit, nation: Nation) => void): Maker => (nation) => {
  const kit = new Kit();
  for (const [x, z, turn] of spots) soldier(kit, nation, x, z, turn, man);
  more?.(kit, nation);
  return { kit, rest: 0.5, height: 0 };
};
const THREE: [number, number, number][] = [[0.02, -0.36, 0.06], [-0.44, 0.16, 0.18], [0.46, 0.2, -0.14]];
const FOUR: [number, number, number][] = [[-0.2, -0.42, 0.1], [0.36, -0.22, -0.1], [-0.5, 0.2, 0.2], [0.14, 0.36, 0]];

/** Things to stand beside. */
export const crate = (kit: Kit, x: number, y: number, z: number, size: number, turn = 0) => kit.box('wood', size, size * 0.8, size, { x, y: y + size * 0.4, z, ry: turn }).box('brass', size * 1.03, size * 0.1, size * 1.03, { x, y: y + size * 0.4, z, ry: turn });
export const drum = (kit: Kit, x: number, z: number, r = 0.11) => kit.bar('trim', 'y', r, r, r * 2.7, { x, y: r * 1.35, z }, 10).bar('dark', 'y', r * 1.04, r * 1.04, 0.025, { x, y: r * 1.35, z }, 10);
export const spruce = (kit: Kit, x: number, z: number, tall = 0.9) => { kit.bar('wood', 'y', 0.03, 0.045, 0.2, { x, y: 0.1, z }, 6); for (let i = 0; i < 3; i++) kit.bar('grass', 'y', 0.01, tall * (0.27 - i * 0.055), tall * 0.42, { x, y: 0.12 + tall * (0.2 + i * 0.23), z }, 7); };
/** A flag on its pole, with the nation's mark. */
export function flag(kit: Kit, nation: Nation, x: number, z: number, tall: number, stuff: Stuff = 'paint'): void {
  kit.bar('wood', 'y', 0.018, 0.022, tall, { x, y: tall / 2, z }, 6).ball('brass', 0.035, { x, y: tall, z }, 6);
  kit.box(stuff, 0.46, 0.28, 0.02, { x: x + 0.24, y: tall - 0.17, z });
  kit.both((s) => mark(kit, nation, 0.1, { x: x + 0.24, y: tall - 0.17, z: z + s * 0.012, rx: (s * PI) / 2 }));
}
const bagWall = (kit: Kit, r: number, from: number, to: number, layers = 2) => {
  for (let layer = 0; layer < layers; layer++) for (let i = 0; i < 7 - layer; i++) {
    const a = from + ((i + layer / 2) / 6) * (to - from);
    kit.ball('bags', 0.13, { x: sin(a) * r, y: 0.07 + layer * 0.11, z: -cos(a) * r, sx: 1.2, sy: 0.55, sz: 0.75, ry: -a }, 6);
  }
};

const engineers: Maker = (nation) => {
  const kit = new Kit();
  soldier(kit, nation, -0.4, -0.1, 0.1, { arms: 'none' });
  // One sweeps for mines, one carries the charge.
  kit.bar('steel', 'z', 0.018, 0.018, 0.72, { x: -0.36, y: 0.32, z: -0.5, rx: -0.5 }, 5).bar('dark', 'y', 0.15, 0.15, 0.04, { x: -0.36, y: 0.12, z: -0.82 }, 12);
  soldier(kit, nation, 0.36, 0.0, -0.15);
  crate(kit, 0.02, 0, 0.45, 0.24, 0.3);
  kit.both((s) => kit.bar('red', 'y', 0.035, 0.035, 0.2, { x: 0.02 + s * 0.05, y: 0.28, z: 0.45 }, 7));
  return { kit, rest: 0.5, height: 0 };
};

export const wheel = (kit: Kit, x: number, z: number, r: number, wide = 0.08) => kit.bar('dark', 'x', r, r, wide, { x, y: r, z }, 12).bar('trim', 'x', r * 0.55, r * 0.55, wide + 0.015, { x, y: r, z }, 9);

const motorcycle: Maker = (nation) => {
  const kit = new Kit();
  wheel(kit, -0.16, -0.56, 0.21);
  wheel(kit, -0.16, 0.5, 0.21);
  wheel(kit, 0.62, 0.2, 0.18);
  kit.box('paint', 0.14, 0.14, 0.62, { x: -0.16, y: 0.4, z: -0.06 }).box('dark', 0.2, 0.2, 0.28, { x: -0.16, y: 0.24, z: -0.02 }).box('dark', 0.2, 0.06, 0.34, { x: -0.16, y: 0.5, z: 0.22 });
  kit.bar('steel', 'y', 0.025, 0.025, 0.46, { x: -0.16, y: 0.42, z: -0.5, rx: 0.35 }, 6).bar('steel', 'x', 0.022, 0.022, 0.5, { x: -0.16, y: 0.62, z: -0.42 }, 6).ball('glass', 0.075, { x: -0.16, y: 0.52, z: -0.62 }, 7);
  // The sidecar, with a machine gun.
  kit.body('paint', [[-0.52, 0.03], [-0.36, 0.14], [0, 0.19], [0.34, 0.17], [0.4, 0.05]], { x: 0.36, y: 0.3 }, 9).box('steel', 0.4, 0.04, 0.05, { x: 0.1, y: 0.22, z: 0.18 });
  kit.bar('steel', 'z', 0.02, 0.024, 0.5, { x: 0.36, y: 0.58, z: -0.38 }, 6).muzzle(0.36, 0.58, -0.66);
  const riders = new Kit();
  soldier(riders, nation, -0.16, 0.2, 0, { pose: 'kneel', arms: 'none', pack: false });
  soldier(riders, nation, 0.36, 0.08, 0, { pose: 'kneel', arms: 'none', pack: false });
  for (const { geometry, stuff } of riders.shapes) kit.add(stuff, geometry, { y: 0.4 });
  return { kit, rest: 0.62, height: 0 };
};

const nest: Maker = (nation) => {
  const kit = new Kit();
  bagWall(kit, 0.62, -1.35, 1.35, 3);
  kit.both((s) => kit.bar('steel', 'y', 0.018, 0.02, 0.42, { x: s * 0.12, y: 0.24, z: -0.22, rz: s * 0.5 }, 5));
  kit.part('gun', 0, 0.46, -0.28, (g) => g.box('dark', 0.1, 0.12, 0.36, { z: 0.08 }).bar('steel', 'z', 0.045, 0.045, 0.42, { z: -0.28 }, 8).bar('steel', 'z', 0.022, 0.022, 0.16, { z: -0.55 }, 6).box('brass', 0.2, 0.03, 0.07, { x: 0.13, y: 0.02 }).muzzle(0, 0, -0.66));
  soldier(kit, nation, 0, 0.26, 0, { pose: 'kneel', arms: 'none' });
  soldier(kit, nation, 0.46, 0.2, 0.4, { pose: 'kneel', arms: 'none' });
  kit.box('trim', 0.16, 0.13, 0.24, { x: -0.38, y: 0.07, z: 0.24, ry: 0.3 });
  return { kit, rest: 0.5, height: 0, lift: 0 };
};

/** Somebody who is hurt, and somebody who helps. */
const medic: Maker = (nation) => {
  const kit = new Kit();
  kit.box('wood', 0.05, 0.04, 1.24, { x: -0.36, y: 0.1, z: 0 }).box('wood', 0.05, 0.04, 1.24, { x: 0.02, y: 0.1, z: 0 }).box('white', 0.34, 0.03, 0.98, { x: -0.17, y: 0.11, z: 0 });
  kit.bar('cloth', 'z', 0.12, 0.1, 0.42, { x: -0.17, y: 0.2, z: -0.05, sy: 0.75 }, 8).both((s) => kit.bar('cloth', 'z', 0.055, 0.05, 0.36, { x: -0.17 + s * 0.07, y: 0.17, z: 0.34 }, 6)).ball('skin', 0.11, { x: -0.17, y: 0.23, z: -0.34 }).bar('white', 'y', 0.114, 0.114, 0.06, { x: -0.17, y: 0.26, z: -0.34 }, 9);
  soldier(kit, nation, 0.36, 0.0, 1.35, { pose: 'kneel', arms: 'none' });
  kit.box('white', 0.24, 0.18, 0.12, { x: 0.42, y: 0.1, z: -0.44, ry: 0.3 }).box('trim', 0.25, 0.03, 0.13, { x: 0.42, y: 0.12, z: -0.44, ry: 0.3 });
  kit.muzzle(0.36, 0.4, -0.3);
  return { kit, rest: 0.5, height: 0 };
};

const quartermaster: Maker = (nation) => {
  const kit = new Kit();
  crate(kit, -0.42, 0, -0.2, 0.38, 0.1); crate(kit, -0.4, 0.31, -0.18, 0.28, 0.5); crate(kit, -0.36, 0, 0.32, 0.3, -0.2);
  drum(kit, 0.46, -0.42); drum(kit, 0.22, -0.52); drum(kit, 0.62, -0.16);
  soldier(kit, nation, 0.2, 0.2, 0.2, { hat: 'peaked', arms: 'none', pack: false });
  kit.box('white', 0.2, 0.02, 0.15, { x: 0.18, y: 0.52, z: -0.08, rx: 0.4, ry: 0.2 }).muzzle(0.2, 0.5, -0.2);
  return { kit, rest: 0.5, height: 0 };
};

const sharpshooter: Maker = (nation) => {
  const kit = new Kit();
  soldier(kit, nation, -0.08, 0.14, 0, { pose: 'prone', arms: 'long' });
  kit.bar('dark', 'z', 0.026, 0.026, 0.2, { x: -0.03, y: 0.26, z: -0.32 }, 7);
  kit.bar('wood', 'x', 0.11, 0.12, 0.9, { y: 0.09, z: -0.4, ry: 0.12 }, 9);
  kit.ball('grass', 0.19, { x: 0.52, y: 0.12, z: -0.3, sy: 0.8 }, 7).ball('grass', 0.15, { x: 0.62, y: 0.1, z: -0.06, sy: 0.8 }, 7).ball('grass', 0.17, { x: -0.6, y: 0.1, z: -0.26, sy: 0.8 }, 7);
  return { kit, rest: 0.5, height: 0 };
};

const trench: Maker = (nation) => {
  const kit = new Kit();
  kit.side('wood', [[-0.56, 0], [-0.4, 0.26], [-0.26, 0.26], [-0.2, 0]], 1.36);
  for (let i = -3; i <= 3; i++) kit.box('trim', 0.04, 0.3, 0.05, { x: i * 0.21, y: 0.14, z: -0.19 });
  for (let i = -2; i <= 2; i++) kit.ball('bags', 0.13, { x: i * 0.28, y: 0.3, z: -0.35, sx: 1.15, sy: 0.55, sz: 0.8 }, 6);
  for (const x of [-0.48, 0, 0.48]) soldier(kit, nation, x, 0.1, 0, { pose: 'kneel' });
  return { kit, rest: 0.4, height: 0 };
};

const officer: Maker = (nation) => {
  const kit = new Kit();
  flag(kit, nation, -0.62, -0.1, 1.24);
  soldier(kit, nation, -0.05, -0.24, 0.1, { hat: 'peaked', arms: 'point', pack: false });
  soldier(kit, nation, 0.46, 0.18, -0.1);
  kit.box('wood', 0.42, 0.03, 0.3, { x: -0.16, y: 0.26, z: 0.42, ry: 0.2 }).box('white', 0.36, 0.012, 0.24, { x: -0.16, y: 0.283, z: 0.42, ry: 0.2 }).both((s) => kit.box('wood', 0.03, 0.26, 0.24, { x: -0.16 + s * 0.16, y: 0.13, z: 0.42 }));
  return { kit, rest: 0.5, height: 0 };
};

/** Two older men at a road block. */
const homeGuard: Maker = (nation) => {
  const kit = new Kit();
  kit.both((s) => kit.box('wood', 0.09, 0.42, 0.09, { x: s * 0.6, y: 0.21, z: -0.42 }));
  for (let i = -3; i <= 3; i++) kit.box(i % 2 ? 'red' : 'white', 0.19, 0.1, 0.06, { x: i * 0.19, y: 0.38, z: -0.42 });
  soldier(kit, nation, -0.3, 0.12, 0.1, { hat: 'cap' });
  soldier(kit, nation, 0.34, 0.2, -0.1, { hat: 'brim', pack: false });
  return { kit, rest: 0.45, height: 0 };
};

const commandos: Maker = squad([[0.0, -0.4, 0.0], [-0.42, 0.06, 0.25], [0.44, 0.04, -0.25]], { hat: 'beret', arms: 'smg' }, (kit) => {
  // The boat they came in.
  kit.both((s) => kit.bar('dark', 'z', 0.09, 0.09, 0.62, { x: s * 0.24, y: 0.09, z: 0.56 }, 8)).bar('dark', 'x', 0.09, 0.09, 0.44, { y: 0.09, z: 0.25 }, 8).box('trim', 0.44, 0.03, 0.56, { y: 0.05, z: 0.56 }).bar('wood', 'z', 0.014, 0.014, 0.6, { x: 0.1, y: 0.2, z: 0.54, ry: 0.5 }, 5);
});

const halfTrack: Maker = (nation) => {
  const kit = new Kit();
  kit.both((s) => {
    kit.side('dark', [[-0.08, 0.04], [0.68, 0.04], [0.78, 0.2], [0.68, 0.32], [-0.06, 0.32], [-0.16, 0.2]], 0.18, { x: s * 0.36 });
    for (let i = 0; i < 4; i++) kit.bar('trim', 'x', 0.11, 0.11, 0.05, { x: s * 0.46, y: 0.15, z: 0.02 + i * 0.18 }, 9);
    wheel(kit, s * 0.36, -0.58, 0.19, 0.12);
  });
  kit.side('paint', [[-0.86, 0.3], [-0.84, 0.48], [-0.34, 0.6], [-0.26, 0.74], [0.76, 0.74], [0.86, 0.5], [0.72, 0.26], [-0.8, 0.22]], 0.62);
  kit.box('dark', 0.46, 0.02, 0.76, { y: 0.745, z: 0.3 }).box('dark', 0.5, 0.05, 0.02, { y: 0.67, z: -0.31, rx: -0.5 });
  kit.box('trim', 0.2, 0.16, 0.03, { y: 0.86, z: -0.1 }).bar('steel', 'z', 0.022, 0.026, 0.46, { y: 0.88, z: -0.34 }, 6).muzzle(0, 0.88, -0.6);
  const riders = new Kit();
  for (const [x, z] of [[-0.13, 0.14], [0.14, 0.32], [-0.12, 0.52]]) soldier(riders, nation, x, z, 0, { pose: 'kneel', arms: 'none', pack: false });
  for (const { geometry, stuff } of riders.shapes) kit.add(stuff, geometry, { y: 0.5, sx: 0.9, sy: 0.9, sz: 0.9 });
  kit.both((s) => mark(kit, nation, 0.12, { x: s * 0.315, y: 0.5, z: 0.32, rz: (-s * PI) / 2 }));
  return { kit, rest: 0.62, height: 0 };
};

const palm = (kit: Kit, x: number, z: number) => {
  for (let i = 0; i < 4; i++) kit.bar('wood', 'y', 0.035, 0.045, 0.24, { x: x + i * 0.03, y: 0.12 + i * 0.22, z, rz: -0.13 }, 6);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; kit.plate('grass', [[0, 0], [0.09, -0.16], [0.03, -0.44], [-0.05, -0.18]], 0.015, { x: x + 0.1, y: 0.93, z, ry: a, rx: -0.45 }); }
};
const afrikaKorps: Maker = squad(THREE, { hat: 'cap' }, (kit) => palm(kit, -0.55, -0.46));

/** They land where they are needed, so one chute is still settling. */
const airborne: Maker = squad([[-0.08, -0.42, 0.06], [-0.5, 0.04, 0.2], [0.3, 0.02, -0.2]], { arms: 'smg' }, (kit) => {
  kit.dome('white', 0.36, { x: 0.36, y: 0.02, z: 0.54, sy: 0.5, sz: 0.8 }, 10);
  for (let i = -1; i <= 1; i++) kit.bar('wood', 'z', 0.008, 0.008, 0.5, { x: 0.3 + i * 0.12, y: 0.16, z: 0.28, ry: i * 0.25, rx: 0.3 }, 4);
});

const marines: Maker = (nation) => {
  const kit = new Kit();
  kit.dome('land', 0.42, { x: -0.1, z: 0.3, sy: 0.4 }, 10);
  flag(kit, nation, -0.1, 0.26, 1.42, 'white');
  soldier(kit, nation, 0.06, -0.44, 0.05);
  soldier(kit, nation, -0.52, 0.0, 0.2);
  soldier(kit, nation, 0.5, 0.06, -0.2);
  return { kit, rest: 0.45, height: 0 };
};

const partisans: Maker = (nation) => {
  const kit = new Kit();
  soldier(kit, nation, 0.0, -0.36, 0.05, { hat: 'fur', arms: 'smg', pack: false });
  soldier(kit, nation, -0.4, 0.16, 0.2, { hat: 'cap', pack: false, coat: 'trim' });
  soldier(kit, nation, 0.42, 0.2, -0.15, { hat: 'fur' });
  spruce(kit, -0.62, -0.34, 1.0); spruce(kit, 0.62, -0.3, 0.8); spruce(kit, 0.06, 0.62, 0.7);
  return { kit, rest: 0.5, height: 0 };
};

const shockArmy: Maker = (nation) => {
  const kit = new Kit();
  for (const [x, z, turn] of FOUR) soldier(kit, nation, x, z, turn, { arms: 'smg' });
  flag(kit, nation, 0.5, 0.24, 1.3, 'red');
  return { kit, rest: 0.45, height: 0 };
};

/** What was left of four floors, with somebody at the windows. */
const house: Maker = (nation) => {
  const kit = new Kit();
  kit.box('bags', 0.96, 0.74, 0.62, { y: 0.37, z: 0.04 }).box('bags', 0.6, 0.36, 0.62, { x: -0.18, y: 0.9, z: 0.04 }).side('bags', [[-0.27, 0], [0.35, 0], [0.35, 0.18], [0.1, 0.32], [-0.27, 0.12]], 0.36, { x: 0.3, y: 0.74 });
  kit.box('trim', 1.02, 0.05, 0.68, { y: 0.42, z: 0.04 }).box('trim', 0.66, 0.05, 0.68, { x: -0.18, y: 0.77, z: 0.04 });
  for (const [x, y] of [[-0.33, 0.22], [0, 0.22], [0.33, 0.22], [-0.33, 0.6], [0, 0.6], [0.33, 0.6], [-0.33, 0.93], [-0.02, 0.93]]) for (const z of [-0.275, 0.355]) kit.box('dark', 0.15, 0.2, 0.02, { x, y, z });
  kit.both((s) => { for (const z of [-0.1, 0.2]) for (const y of [0.22, 0.6]) kit.box('dark', 0.02, 0.2, 0.13, { x: s * 0.485, y, z }); });
  for (const [x, z, r] of [[0.62, -0.2, 0.12], [0.66, 0.16, 0.09], [-0.64, 0.24, 0.12], [0.3, 0.5, 0.1], [-0.3, -0.5, 0.1]]) kit.box('bags', r * 1.6, r, r * 1.3, { x, y: r / 2, z, ry: x * 4 });
  soldier(kit, nation, 0.5, -0.5, 0.05, { pose: 'kneel' });
  kit.muzzle(-0.33, 0.62, -0.34).muzzle(0, 0.95, -0.34);
  flag(kit, nation, -0.38, 0.1, 1.44, 'red');
  return { kit, rest: 0.42, height: 0 };
};

const skiers = (spots: [number, number, number][], man: Man, trees: [number, number, number][] = []): Maker => squad(spots, { skis: true, ...man }, (kit) => trees.forEach(([x, z, tall]) => spruce(kit, x, z, tall)));

/** Two women of the auxiliary service, a stretcher and a pot of soup. */
const lottas: Maker = (nation) => {
  const kit = new Kit();
  soldier(kit, nation, -0.36, -0.06, 0.15, { pose: 'skirt', hat: 'cap', arms: 'none', pack: false });
  soldier(kit, nation, 0.42, 0.02, -0.2, { pose: 'skirt', hat: 'cap', arms: 'none', pack: false });
  kit.both((s) => kit.box('wood', 0.04, 0.04, 1.1, { x: 0.03 + s * 0.15, y: 0.3, z: -0.42, ry: PI / 2 - 0.1 })).box('white', 0.8, 0.03, 0.3, { x: 0.03, y: 0.3, z: -0.42, ry: -0.1 });
  kit.bar('dark', 'y', 0.2, 0.17, 0.24, { x: 0.02, y: 0.24, z: 0.44 }, 11).bar('steel', 'y', 0.21, 0.21, 0.03, { x: 0.02, y: 0.37, z: 0.44 }, 11).box('wood', 0.36, 0.08, 0.1, { x: 0.02, y: 0.05, z: 0.44, ry: 0.5 }).box('wood', 0.36, 0.08, 0.1, { x: 0.02, y: 0.05, z: 0.44, ry: -0.6 });
  kit.muzzle(0, 0.5, -0.4);
  return { kit, rest: 0.45, height: 0 };
};

/** A concrete bunker behind boulders set up against tanks. */
const bunker: Maker = (nation) => {
  const kit = new Kit();
  kit.side('plate', [[-0.34, 0], [-0.24, 0.42], [-0.1, 0.52], [0.46, 0.52], [0.62, 0.0]], 1.1).box('plate', 0.5, 0.14, 0.44, { y: 0.57, z: 0.16 }).box('dark', 0.74, 0.09, 0.06, { y: 0.3, z: -0.29, rx: 0.23 }).box('dark', 0.26, 0.06, 0.03, { y: 0.59, z: -0.07 });
  kit.both((s) => kit.bar('steel', 'z', 0.024, 0.026, 0.3, { x: s * 0.2, y: 0.3, z: -0.42 }, 6).muzzle(s * 0.2, 0.3, -0.58));
  for (const [x, z] of [[-0.6, -0.5], [-0.3, -0.7], [0.02, -0.62], [0.34, -0.72], [0.62, -0.5]]) kit.bar('plate', 'y', 0.05, 0.13, 0.24, { x, y: 0.12, z }, 4);
  kit.ball('cloud', 0.4, { x: 0.32, y: 0.38, z: 0.34, sy: 0.45 }, 8).ball('cloud', 0.34, { x: -0.36, y: 0.4, z: 0.3, sy: 0.4 }, 8);
  soldier(kit, nation, -0.66, 0.26, 0.2, { pose: 'kneel' });
  return { kit, rest: 0.42, height: 0 };
};

/** One man in white behind a bank of snow. He used no telescope. */
const hayha: Maker = (nation) => {
  const kit = new Kit();
  soldier(kit, nation, 0, 0.12, 0, { pose: 'prone', arms: 'long', hat: 'hood', coat: 'cloud' });
  kit.dome('cloud', 0.3, { x: -0.42, z: -0.42, sy: 0.75, sx: 1.3 }).dome('cloud', 0.24, { x: 0.02, z: -0.5, sy: 0.65, sx: 1.4 }).dome('cloud', 0.3, { x: 0.46, z: -0.38, sy: 0.75, sx: 1.2 }).dome('cloud', 0.26, { x: 0.5, z: 0.4, sy: 0.4 });
  spruce(kit, -0.58, 0.1, 1.05); spruce(kit, 0.6, 0.06, 0.8);
  return { kit, rest: 0.45, height: 0 };
};

/** Each card's own people. What is not here stands as a plain squad. */
export const SOLDIERS: Record<string, Maker> = {
  infantry: squad(THREE),
  'combat-engineers': engineers,
  'motorcycle-scout': motorcycle,
  'veteran-infantry': squad(FOUR),
  'machine-gun-nest': nest,
  'field-medic': medic,
  quartermaster,
  sharpshooter,
  'entrenched-infantry': trench,
  'field-officer': officer,
  'home-guard': homeGuard,
  commandos,
  panzergrenadiers: halfTrack,
  'afrika-korps': afrikaKorps,
  '101st-airborne': airborne,
  'us-marines': marines,
  'conscript-squad': squad([[-0.28, -0.16, 0.1], [0.3, 0.12, -0.1]], { hat: 'fur' }),
  conscript: squad([[0, -0.04, 0]], { hat: 'fur' }),
  partisans,
  'shock-army': shockArmy,
  'pavlovs-house': house,
  'ski-patrol': skiers([[-0.28, -0.14, 0.05], [0.32, 0.16, -0.05]], { hat: 'hood' }),
  'lotta-svard-medics': lottas,
  'mannerheim-line': bunker,
  'sissi-rangers': skiers([[0.02, -0.3, 0.0], [-0.42, 0.2, 0.08], [0.46, 0.22, -0.08]], { hat: 'hood', arms: 'smg' }, [[-0.6, -0.4, 0.9], [0.62, -0.42, 0.7]]),
  'simo-hayha': hayha,
  'gi-squad': squad([[-0.3, -0.32, 0.12], [0.3, -0.3, -0.12], [0, 0.3, 0]], { arms: 'smg' }),
};

