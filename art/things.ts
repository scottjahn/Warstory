/** Things that are only on pictures and never on the board. They are built with the same kit as the models. */
import { Kit } from '../src/ui/battle/models/kit';
import { mark, type Maker } from '../src/ui/battle/models/marks';
import { crate, drum, soldier, spruce } from '../src/ui/battle/models/soldiers';
import { makePlates, makeSandbags } from '../src/ui/battle/models/units';

const { PI, sin, cos } = Math;
const still = (kit: Kit) => ({ kit, rest: 0, height: 0 });
const made = (build: (kit: Kit, nation: Parameters<Maker>[0]) => void): Maker => (nation) => {
  const kit = new Kit();
  build(kit, nation);
  return still(kit);
};

export const THINGS: Partial<Record<string, Maker>> = {
  sandbags: () => still(makeSandbags()),
  plates: () => still(makePlates()),
  mechanic: made((kit, nation) => soldier(kit, nation, 0, 0, 0, { pose: 'kneel', hat: 'cap', arms: 'none', pack: false })),
  toolbox: made((kit) => {
    kit.box('red', 0.42, 0.16, 0.22, { y: 0.1 }).box('dark', 0.44, 0.03, 0.24, { y: 0.19 }).bar('steel', 'x', 0.018, 0.018, 0.28, { y: 0.3 }, 6).both((s) => kit.box('steel', 0.02, 0.12, 0.02, { x: s * 0.13, y: 0.25 }));
    kit.box('steel', 0.06, 0.03, 0.42, { x: 0.36, y: 0.03, ry: 0.5 }).bar('steel', 'y', 0.07, 0.07, 0.03, { x: 0.46, y: 0.03, z: 0.18 }, 6);
  }),
  spruce: made((kit) => spruce(kit, 0, 0, 1)),
  // Rows of granite against tanks.
  teeth: made((kit) => {
    for (let r = 0; r < 2; r++) for (let i = -3; i <= 3; i++) { const [x, z] = [i * 0.42 + (r % 2) * 0.21, r * 0.4]; kit.bar('plate', 'y', 0.05, 0.17, 0.34, { x, y: 0.15, z, ry: i }, 5).ball('cloud', 0.075, { x, y: 0.32, z, sy: 0.6 }, 7); }
  }),
  bomb: made((kit) => {
    kit.body('dark', [[-0.24, 0.02], [-0.16, 0.08], [0, 0.1], [0.14, 0.07], [0.22, 0.03]], {}, 10).box('dark', 0.18, 0.015, 0.09, { z: 0.24 }).box('dark', 0.015, 0.18, 0.09, { z: 0.24 }).bar('brass', 'z', 0.085, 0.09, 0.03, { z: -0.11 }, 10);
  }),
  drums: made((kit) => {
    drum(kit, 0, 0, 0.2);
    drum(kit, 0.44, 0.06, 0.2);
    drum(kit, 0.2, 0.42, 0.2);
    kit.bar('trim', 'x', 0.2, 0.2, 0.54, { x: -0.34, y: 0.2, z: 0.44, ry: 0.4 }, 12);
  }),
  warning: made((kit) => {
    kit.bar('wood', 'y', 0.035, 0.04, 1.1, { y: 0.55 }, 7).box('white', 0.78, 0.42, 0.04, { y: 0.92, z: -0.04 });
    // A death's head: everybody understood it, whatever their language.
    kit.ball('dark', 0.105, { y: 0.96, z: -0.06, sz: 0.25 }, 10).box('dark', 0.11, 0.08, 0.03, { y: 0.86, z: -0.065 });
    kit.both((s) => kit.ball('white', 0.03, { x: s * 0.042, y: 0.96, z: -0.09, sz: 0.4 }, 7).box('dark', 0.3, 0.03, 0.02, { x: 0, y: 0.82, z: -0.062, rz: s * 0.4 }));
    for (const x of [-0.95, 0.95]) kit.bar('wood', 'y', 0.025, 0.03, 0.6, { x, y: 0.3 }, 6);
    for (const y of [0.24, 0.42]) kit.bar('steel', 'x', 0.009, 0.009, 1.9, { y }, 4);
    for (let i = -8; i <= 8; i++) for (const y of [0.24, 0.42]) kit.box('steel', 0.05, 0.05, 0.012, { x: i * 0.11, y, rz: i });
  }),
  // A cipher machine with its lamps, keys and rotors, and the strips of paper that were read from it.
  cipher: made((kit) => {
    kit.box('wood', 1.5, 0.3, 1.3, { y: 0.15 }).box('dark', 1.36, 0.05, 1.16, { y: 0.32 }).box('wood', 1.5, 0.8, 0.07, { y: 0.66, z: 0.66, rx: 0.12 });
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9 - (r % 2); i++) {
      const x = (i - (8 - (r % 2)) / 2) * 0.145;
      kit.bar('steel', 'y', 0.052, 0.052, 0.05, { x, y: 0.38 - r * 0.0, z: -0.28 - r * 0.13 }, 10).bar('white', 'y', 0.036, 0.036, 0.02, { x, y: 0.41, z: -0.28 - r * 0.13 }, 10);
      const lit = r === 1 && i === 5;
      kit.bar(lit ? 'brass' : 'steel', 'y', 0.05, 0.05, 0.02, { x, y: 0.35, z: 0.1 - r * 0.115 }, 10);
      if (lit) kit.ball('white', 0.05, { x, y: 0.36, z: 0.1 - r * 0.115, sy: 0.5 }, 8);
    }
    for (const x of [-0.3, 0, 0.3]) kit.bar('steel', 'x', 0.15, 0.15, 0.1, { x, y: 0.4, z: 0.4 }, 16).bar('brass', 'x', 0.1, 0.1, 0.13, { x, y: 0.4, z: 0.4 }, 12);
    kit.box('white', 0.7, 0.012, 0.13, { x: -0.85, y: 0.01, z: -0.75, ry: 0.35 }).box('white', 0.7, 0.012, 0.13, { x: 0.7, y: 0.01, z: -0.92, ry: -0.25 });
    for (let i = 0; i < 5; i++) kit.box('dark', 0.05, 0.014, 0.05, { x: 0.5 + i * 0.1, y: 0.014, z: -0.97 + i * 0.026, ry: -0.25 });
    kit.bar('red', 'x', 0.022, 0.022, 0.5, { x: -0.95, y: 0.03, z: -0.4, ry: 0.9 }, 6);
  }),
  // Bonds in a bundle, and the coins that went into them.
  bonds: made((kit, nation) => {
    for (let i = 0; i < 4; i++) kit.box('white', 0.95, 0.03, 0.62, { x: -0.25, y: 0.02 + i * 0.035, z: 0.1, ry: 0.1 + i * 0.06 });
    kit.box('trim', 0.86, 0.01, 0.53, { x: -0.25, y: 0.143, z: 0.1, ry: 0.28 }).box('white', 0.8, 0.012, 0.47, { x: -0.25, y: 0.146, z: 0.1, ry: 0.28 });
    mark(kit, nation, 0.15, { x: -0.25, y: 0.158, z: 0.1, ry: 0.28 + PI });
    for (const [x, z, n] of [[0.55, 0.25, 9], [0.82, -0.1, 6], [0.42, -0.2, 4], [0.7, -0.45, 2]]) for (let i = 0; i < n; i++) kit.bar('brass', 'y', 0.15, 0.15, 0.045, { x: x + sin(i * 3) * 0.012, y: 0.025 + i * 0.05, z: z + cos(i * 5) * 0.012 }, 16);
    kit.bar('brass', 'y', 0.15, 0.15, 0.045, { x: 0.1, y: 0.03, z: -0.55 }, 16);
    kit.bar('wood', 'y', 0.02, 0.024, 1.3, { x: -0.72, y: 0.65, z: 0.62 }, 7).ball('brass', 0.045, { x: -0.72, y: 1.3, z: 0.62 }, 7);
    kit.box('blue', 0.74, 0.44, 0.02, { x: -1.1, y: 1.03, z: 0.62 }).box('white', 0.74, 0.05, 0.03, { x: -1.1, y: 0.92, z: 0.62 });
    mark(kit, nation, 0.13, { x: -1.1, y: 1.1, z: 0.6, rx: -PI / 2 });
  }),
  torpedo: made((kit) => {
    kit.body('steel', [[-1, 0.02], [-0.93, 0.11], [-0.75, 0.16], [0.5, 0.16], [0.85, 0.07], [0.95, 0.03]], { y: 0.05 }, 14).body('brass', [[-1.005, 0.02], [-0.93, 0.115], [-0.76, 0.163], [-0.5, 0.163]], { y: 0.05 }, 14);
    kit.box('dark', 0.44, 0.02, 0.14, { y: 0.05, z: 0.8 }).box('dark', 0.02, 0.44, 0.14, { y: 0.05, z: 0.8 });
  }),
  bottle: made((kit) => {
    kit.bar('glass', 'y', 0.2, 0.2, 0.55, { y: 0.28 }, 14).bar('glass', 'y', 0.07, 0.2, 0.2, { y: 0.65 }, 14).bar('glass', 'y', 0.07, 0.07, 0.24, { y: 0.86 }, 12).bar('white', 'y', 0.205, 0.205, 0.24, { y: 0.27 }, 14).bar('red', 'y', 0.208, 0.208, 0.05, { y: 0.3 }, 14);
    kit.box('white', 0.09, 0.2, 0.05, { x: 0.03, y: 1.04, rz: -0.3 }).ball('brass', 0.12, { x: 0.08, y: 1.2, sy: 1.5 }, 9).ball('red', 0.09, { x: 0.12, y: 1.32, sy: 1.7 }, 8).ball('white', 0.06, { x: 0.07, y: 1.17, sy: 1.4 }, 7);
  }),
  searchlight: made((kit) => {
    kit.bar('steel', 'z', 0.07, 0.06, 0.1, {}, 10);
  }),
  crates: made((kit) => {
    crate(kit, 0, 0, 0, 0.5, 0.2);
    crate(kit, 0.5, 0, 0.1, 0.4, -0.2);
  }),
};
