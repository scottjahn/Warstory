/** Everything that floats, and the submarine. */
import { Kit } from './kit';
import { mark, type Maker, type Model, type Nation } from './marks';

const { PI } = Math;

/** A hull with a sharp bow, its deck, and its foam. */
export function hull(kit: Kit, length: number, beam: number, tall: number): void {
  const l = length / 2;
  const outline = (b: number, k = 1): [number, number][] => [[0, -l * k], [b * 0.32, -l * 0.72 * k], [b * 0.46, -l * 0.36], [b * 0.5, l * 0.25], [b * 0.42, l * 0.8 * k], [b * 0.22, l * k], [-b * 0.22, l * k], [-b * 0.42, l * 0.8 * k], [-b * 0.5, l * 0.25], [-b * 0.46, -l * 0.36], [-b * 0.32, -l * 0.72 * k]];
  kit.plate('foam', outline(beam * 1.5, 1.06), 0.012, { y: 0.002 });
  kit.plate('belly', outline(beam * 0.94, 0.98), 0.05);
  kit.plate('hull', outline(beam), tall - 0.05, { y: 0.05 });
  kit.plate('deck', outline(beam * 0.88, 0.97), 0.012, { y: tall });
}

/** Two or three guns in one turret, its barrels pointing towards the bow or the stern. */
function guns(kit: Kit, y: number, z: number, size: number, ahead: boolean, barrels = 2): void {
  kit.part('guns', 0, y, z, (t) => {
    const f = ahead ? -1 : 1;
    t.side('hull', [[-f * -0.5 * size, 0], [f * 0.5 * size, 0], [f * 0.42 * size, 0.42 * size], [-f * 0.5 * size, 0.5 * size]].map(([a, b]) => [a, b]) as [number, number][], size * 0.86);
    for (let i = 0; i < barrels; i++) t.bar('steel', 'z', size * 0.075, size * 0.09, size * 1.15, { x: (i - (barrels - 1) / 2) * size * 0.36, y: size * 0.28, z: f * size * 1.0, rx: f * 0.1 }, 6);
    t.muzzle(0, size * 0.32, f * size * 1.6);
  });
}

function destroyer(nation: Nation): Model {
  const kit = new Kit();
  hull(kit, 2.16, 0.46, 0.2);
  kit.box('hull', 0.36, 0.1, 0.56, { y: 0.25, z: -0.5 });
  guns(kit, 0.3, -0.62, 0.2, true);
  kit.box('hull', 0.3, 0.17, 0.26, { y: 0.38, z: -0.32 }).box('hull', 0.36, 0.09, 0.17, { y: 0.5, z: -0.35 }).box('glass', 0.3, 0.05, 0.02, { y: 0.505, z: -0.44 });
  kit.bar('steel', 'y', 0.014, 0.02, 0.62, { y: 0.74, z: -0.2 }, 5).box('steel', 0.26, 0.018, 0.018, { y: 0.86, z: -0.2 });
  for (const z of [0.02, 0.32]) kit.bar('hull', 'y', 0.07, 0.085, 0.3, { y: 0.35, z, rx: 0.16 }, 9).bar('dark', 'y', 0.074, 0.074, 0.06, { y: 0.5, z: z + 0.025, rx: 0.16 }, 9);
  kit.both((s) => kit.bar('dark', 'z', 0.03, 0.03, 0.26, { x: s * 0.07, y: 0.245, z: 0.17 }, 6).box('wood', 0.03, 0.05, 0.16, { x: s * 0.19, y: 0.25, z: -0.06 }));
  kit.box('hull', 0.22, 0.12, 0.2, { y: 0.27, z: 0.54 });
  guns(kit, 0.33, 0.55, 0.18, false);
  guns(kit, 0.21, 0.82, 0.18, false);
  mark(kit, nation, 0.09, { y: 0.222, z: -0.86 });
  return { kit, rest: 0.85, height: 0 };
}

/** Four pairs of heavy guns, a tower like a block of flats, one thick funnel and a mast on three legs. */
function warspite(nation: Nation): Model {
  const kit = new Kit();
  hull(kit, 2.42, 0.66, 0.24);
  kit.both((s) => kit.plate('hull', [[0, -0.62], [s * 0.08, -0.5], [s * 0.08, 0.52], [0, 0.64]], 0.1, { x: s * 0.31, y: 0.02 }));
  guns(kit, 0.25, -0.8, 0.27, true);
  kit.bar('hull', 'y', 0.13, 0.13, 0.14, { y: 0.31, z: -0.5 }, 10);
  guns(kit, 0.38, -0.5, 0.27, true);
  kit.box('hull', 0.44, 0.12, 0.92, { y: 0.31, z: 0.02 });
  kit.box('hull', 0.36, 0.36, 0.24, { y: 0.53, z: -0.2 }).box('hull', 0.42, 0.06, 0.28, { y: 0.66, z: -0.22 }).box('glass', 0.34, 0.05, 0.02, { y: 0.615, z: -0.33 }).box('hull', 0.24, 0.12, 0.18, { y: 0.77, z: -0.18 }).bar('steel', 'x', 0.05, 0.05, 0.36, { y: 0.86, z: -0.18 }, 8);
  kit.bar('hull', 'y', 0.13, 0.15, 0.46, { y: 0.58, z: 0.12, sz: 1.25 }, 11).bar('dark', 'y', 0.135, 0.135, 0.07, { y: 0.82, z: 0.12, sz: 1.25 }, 11);
  kit.bar('steel', 'y', 0.014, 0.022, 0.86, { y: 0.8, z: 0.42 }, 5).both((s) => kit.bar('steel', 'y', 0.012, 0.018, 0.62, { x: s * 0.075, y: 0.64, z: 0.48, rz: s * 0.24, rx: -0.16 }, 5)).box('steel', 0.3, 0.018, 0.018, { y: 1.02, z: 0.42 });
  kit.both((s) => { for (const z of [-0.06, 0.12, 0.3]) kit.box('steel', 0.07, 0.07, 0.12, { x: s * 0.25, y: 0.4, z }); kit.box('wood', 0.05, 0.06, 0.2, { x: s * 0.13, y: 0.4, z: 0.36 }); });
  kit.bar('hull', 'y', 0.13, 0.13, 0.14, { y: 0.31, z: 0.62 }, 10);
  guns(kit, 0.38, 0.62, 0.27, false);
  guns(kit, 0.25, 0.92, 0.27, false);
  mark(kit, nation, 0.1, { y: 0.262, z: -1.0 });
  return { kit, rest: 0.85, height: 0 };
}

/** A funnel with a black top. It may lean back. */
const funnel = (kit: Kit, y: number, z: number, r: number, tall: number, lean = 0) => kit.bar('hull', 'y', r, r * 1.15, tall, { y: y + tall / 2, z, rx: lean, sz: 1.25 }, 10).bar('dark', 'y', r * 1.04, r * 1.04, tall * 0.18, { y: y + tall * 0.94, z: z + lean * tall * 0.45, rx: lean, sz: 1.25 }, 10);
const mast = (kit: Kit, y: number, z: number, tall: number) => kit.bar('steel', 'y', 0.012, 0.02, tall, { y: y + tall / 2, z }, 5).box('steel', 0.26, 0.018, 0.018, { y: y + tall * 0.78, z });

const cruiser: Maker = (nation) => {
  const kit = new Kit();
  hull(kit, 2.32, 0.54, 0.22);
  guns(kit, 0.23, -0.76, 0.22, true, 3);
  guns(kit, 0.31, -0.5, 0.22, true, 3);
  kit.box('hull', 0.36, 0.1, 1.1, { y: 0.27, z: 0.04 }).box('hull', 0.3, 0.26, 0.22, { y: 0.44, z: -0.24 }).box('hull', 0.38, 0.05, 0.2, { y: 0.56, z: -0.26 }).box('glass', 0.3, 0.045, 0.02, { y: 0.5, z: -0.36 });
  mast(kit, 0.56, -0.14, 0.46); mast(kit, 0.3, 0.42, 0.52);
  funnel(kit, 0.32, 0.04, 0.085, 0.36, 0.14); funnel(kit, 0.32, 0.28, 0.085, 0.32, 0.14);
  kit.both((s) => { for (const z of [0.0, 0.2, 0.4]) kit.box('steel', 0.06, 0.07, 0.1, { x: s * 0.21, y: 0.35, z }); kit.box('wood', 0.04, 0.05, 0.18, { x: s * 0.2, y: 0.34, z: -0.12 }); });
  guns(kit, 0.23, 0.74, 0.22, false, 3);
  mark(kit, nation, 0.09, { y: 0.242, z: -1.0 });
  return { kit, rest: 0.85, height: 0 };
};

const battleship: Maker = (nation) => {
  const kit = new Kit();
  hull(kit, 2.46, 0.68, 0.25);
  guns(kit, 0.26, -0.82, 0.28, true);
  kit.bar('hull', 'y', 0.13, 0.13, 0.12, { y: 0.31, z: -0.5 }, 10);
  guns(kit, 0.37, -0.5, 0.28, true);
  kit.box('hull', 0.46, 0.12, 0.94, { y: 0.32, z: 0.04 }).box('hull', 0.32, 0.5, 0.22, { y: 0.6, z: -0.2 }).box('hull', 0.4, 0.05, 0.26, { y: 0.62, z: -0.22 }).box('hull', 0.36, 0.05, 0.24, { y: 0.84, z: -0.21 }).box('glass', 0.3, 0.045, 0.02, { y: 0.69, z: -0.32 }).bar('steel', 'x', 0.045, 0.045, 0.34, { y: 0.92, z: -0.2 }, 8);
  mast(kit, 0.9, -0.14, 0.36);
  funnel(kit, 0.38, 0.1, 0.12, 0.42); funnel(kit, 0.38, 0.36, 0.12, 0.38);
  kit.both((s) => { for (const z of [-0.1, 0.1, 0.3]) kit.box('steel', 0.09, 0.08, 0.13, { x: s * 0.27, y: 0.4, z }).bar('steel', 'x', 0.014, 0.014, 0.12, { x: s * 0.36, y: 0.42, z }, 5); });
  kit.bar('hull', 'y', 0.13, 0.13, 0.12, { y: 0.31, z: 0.62 }, 10);
  guns(kit, 0.37, 0.62, 0.28, false);
  guns(kit, 0.26, 0.93, 0.28, false);
  mark(kit, nation, 0.1, { y: 0.272, z: -1.06 });
  return { kit, rest: 0.85, height: 0 };
};

/** The largest of them all: three triple turrets, a tower like a pagoda and a funnel that leans back. */
const yamato: Maker = (nation) => {
  const kit = new Kit();
  hull(kit, 2.62, 0.78, 0.26);
  guns(kit, 0.27, -0.84, 0.33, true, 3);
  kit.bar('hull', 'y', 0.16, 0.16, 0.13, { y: 0.32, z: -0.46 }, 10);
  guns(kit, 0.39, -0.46, 0.33, true, 3);
  kit.box('hull', 0.5, 0.13, 0.9, { y: 0.33, z: 0.14 });
  // Storey upon storey.
  for (const [y, w] of [[0.46, 0.3], [0.6, 0.27], [0.73, 0.25], [0.86, 0.23], [0.99, 0.2]]) kit.box('hull', w, 0.1, w * 0.9, { y, z: -0.1 }).box('hull', w * 1.28, 0.025, w * 1.15, { y: y + 0.055, z: -0.1 });
  kit.bar('steel', 'x', 0.045, 0.045, 0.42, { y: 1.08, z: -0.1 }, 8).box('glass', 0.2, 0.05, 0.02, { y: 0.86, z: -0.21 });
  funnel(kit, 0.4, 0.22, 0.13, 0.46, 0.36);
  kit.bar('steel', 'y', 0.014, 0.02, 0.62, { y: 0.74, z: 0.54, rx: 0.3 }, 5).box('steel', 0.3, 0.018, 0.018, { y: 0.92, z: 0.6 });
  kit.both((s) => { for (const z of [-0.12, 0.06, 0.24, 0.42]) kit.box('steel', 0.1, 0.1, 0.12, { x: s * 0.3, y: 0.42, z }).both((t) => kit.bar('steel', 'x', 0.01, 0.01, 0.11, { x: s * 0.38, y: 0.46, z: z + t * 0.03, rz: s * 0.5 }, 4)); });
  guns(kit, 0.27, 0.86, 0.33, false, 3);
  // The emperor's flower on the bow was gold; the ship's flag is the plain one here.
  kit.ball('brass', 0.05, { y: 0.24, z: -1.29 }, 6);
  mark(kit, nation, 0.11, { y: 0.284, z: -1.1 });
  return { kit, rest: 0.85, height: 0 };
};

/** The ship that was in every battle and came home from all of them. */
const yukikaze: Maker = (nation) => {
  const kit = new Kit();
  hull(kit, 2.26, 0.46, 0.2);
  kit.plate('hull', [[0, -1.12], [0.14, -0.8], [0.2, -0.4], [-0.2, -0.4], [-0.14, -0.8]], 0.07, { y: 0.2 });
  guns(kit, 0.28, -0.66, 0.2, true);
  kit.box('hull', 0.27, 0.22, 0.24, { y: 0.36, z: -0.34 }).box('hull', 0.33, 0.06, 0.2, { y: 0.49, z: -0.36 }).box('glass', 0.27, 0.05, 0.02, { y: 0.44, z: -0.47 });
  mast(kit, 0.48, -0.24, 0.42);
  funnel(kit, 0.2, -0.04, 0.075, 0.34, 0.3); funnel(kit, 0.2, 0.3, 0.075, 0.3, 0.3);
  // Four torpedo tubes, twice.
  for (const z of [0.13, 0.46]) { kit.box('hull', 0.26, 0.05, 0.1, { y: 0.24, z }); for (let i = 0; i < 4; i++) kit.bar('dark', 'z', 0.022, 0.022, 0.26, { x: (i - 1.5) * 0.055, y: 0.28, z }, 6); }
  guns(kit, 0.28, 0.66, 0.19, false);
  kit.bar('hull', 'y', 0.09, 0.09, 0.09, { y: 0.24, z: 0.66 }, 9);
  guns(kit, 0.21, 0.9, 0.19, false);
  mark(kit, nation, 0.08, { y: 0.275, z: -0.88 });
  return { kit, rest: 0.85, height: 0 };
};

/** Its bow is out of the water, and it goes too fast for its size. */
const torpedoBoat: Maker = (nation) => {
  const kit = new Kit();
  hull(kit, 1.7, 0.56, 0.24);
  kit.box('hull', 0.34, 0.16, 0.42, { y: 0.31, z: -0.12 }).box('glass', 0.3, 0.07, 0.02, { y: 0.34, z: -0.335, rx: 0.3 }).box('hull', 0.28, 0.12, 0.16, { y: 0.44, z: -0.02 });
  mast(kit, 0.4, 0.06, 0.42);
  kit.both((s) => kit.bar('steel', 'z', 0.055, 0.06, 0.74, { x: s * 0.21, y: 0.31, z: -0.12, ry: -s * 0.08 }, 8).muzzle(s * 0.2, 0.2, -0.6));
  guns(kit, 0.25, 0.46, 0.14, false);
  kit.both((s) => { for (let i = 0; i < 3; i++) kit.ball('foam', 0.13 - i * 0.02, { x: s * (0.14 + i * 0.1), y: 0.03, z: 0.84 + i * 0.12, sy: 0.4 }, 6); });
  mark(kit, nation, 0.09, { y: 0.262, z: -0.52 });
  return { kit, rest: 0.75, height: 0.02 };
};

/** Built by the thousand, with everything stacked on deck. */
const liberty: Maker = (nation) => {
  const kit = new Kit();
  hull(kit, 2.2, 0.68, 0.28);
  kit.box('white', 0.5, 0.2, 0.36, { y: 0.39, z: 0.02 }).box('white', 0.4, 0.13, 0.26, { y: 0.55, z: 0.0 }).box('white', 0.52, 0.03, 0.22, { y: 0.63, z: -0.04 }).box('glass', 0.34, 0.05, 0.02, { y: 0.56, z: -0.14 });
  funnel(kit, 0.6, 0.08, 0.085, 0.24);
  for (const z of [-0.56, 0.52]) {
    mast(kit, 0.28, z, 0.62);
    kit.both((s) => kit.bar('brass', 'y', 0.012, 0.016, 0.46, { x: s * 0.1, y: 0.48, z: z - 0.14, rx: -0.6, rz: -s * 0.3 }, 5));
  }
  for (const [x, z, w, d, stuff] of [[-0.12, -0.76, 0.18, 0.2, 'wood'], [0.12, -0.74, 0.18, 0.18, 'paint'], [-0.12, -0.34, 0.18, 0.2, 'paint'], [0.13, -0.36, 0.17, 0.2, 'wood'], [-0.13, 0.36, 0.17, 0.18, 'wood'], [0.12, 0.72, 0.2, 0.22, 'paint'], [-0.12, 0.72, 0.17, 0.2, 'wood']] as const) kit.box(stuff, w, 0.13, d, { x, y: 0.35, z });
  guns(kit, 0.29, 0.96, 0.13, false, 1);
  mark(kit, nation, 0.1, { y: 0.302, z: -0.98 });
  return { kit, rest: 0.85, height: 0 };
};

/** A small aircraft with folded-down details, for flight decks and for flying off them. */
export function smallPlane(kit: Kit, nation: Nation, x: number, y: number, z: number, size: number, turn = 0): void {
  const one = new Kit();
  one.body('wing', [[-0.7, 0.12], [-0.6, 0.16], [0, 0.14], [0.8, 0.03]], {}, 6).box('wing', 1.7, 0.05, 0.36, { z: -0.12 }).box('wing', 0.6, 0.04, 0.18, { y: 0.03, z: 0.68 }).box('wing', 0.04, 0.24, 0.18, { y: 0.14, z: 0.7 }).ball('glass', 0.1, { y: 0.13, sz: 1.8 }, 6);
  one.both((s) => mark(one, nation, 0.15, { x: s * 0.58, y: 0.035, z: -0.12 }));
  for (const { geometry, stuff } of one.shapes) kit.add(stuff, geometry, { x, y, z, ry: turn, sx: size, sy: size, sz: size });
}

const carrierOf = (island: 1 | -1, more: (kit: Kit, nation: Nation, deck: number) => void): Maker => (nation) => {
  const kit = new Kit();
  hull(kit, 2.44, 0.56, 0.24);
  const deck = 0.44;
  kit.box('hull', 0.5, 0.18, 1.72, { y: 0.33, z: 0.06 });
  kit.both((s) => { for (let i = 0; i < 6; i++) kit.box('dark', 0.02, 0.09, 0.16, { x: s * 0.255, y: 0.33, z: -0.6 + i * 0.26 }); for (const z of [-0.98, 0.98]) kit.bar('steel', 'y', 0.018, 0.018, 0.2, { x: s * 0.16, y: 0.33, z }, 5); });
  kit.plate('hull', [[-0.27, -1.16], [0.27, -1.16], [0.38, -0.86], [0.38, 1.02], [0.28, 1.16], [-0.28, 1.16], [-0.38, 1.02], [-0.38, -0.86]], 0.035, { y: deck - 0.035 });
  kit.plate('deck', [[-0.25, -1.14], [0.25, -1.14], [0.36, -0.85], [0.36, 1.01], [0.26, 1.14], [-0.26, 1.14], [-0.36, 1.01], [-0.36, -0.85]], 0.012, { y: deck });
  for (let i = 0; i < 6; i++) kit.box('white', 0.022, 0.006, 0.18, { y: deck + 0.016, z: -0.92 + i * 0.34 });
  kit.box('hull', 0.11, 0.24, 0.3, { x: island * 0.33, y: deck + 0.12, z: -0.06 }).box('hull', 0.15, 0.05, 0.2, { x: island * 0.33, y: deck + 0.25, z: -0.1 }).box('glass', 0.12, 0.04, 0.02, { x: island * 0.33, y: deck + 0.2, z: -0.215 }).bar('steel', 'y', 0.012, 0.018, 0.34, { x: island * 0.33, y: deck + 0.42, z: -0.06 }, 5);
  more(kit, nation, deck);
  kit.muzzle(0, deck + 0.1, -1.0);
  return { kit, rest: 0.85, height: 0 };
};
const enterprise = carrierOf(1, (kit, nation, deck) => {
  kit.box('hull', 0.12, 0.24, 0.3, { x: 0.33, y: deck + 0.13, z: 0.26 }).box('dark', 0.125, 0.04, 0.3, { x: 0.33, y: deck + 0.25, z: 0.26 });
  for (const [x, z] of [[-0.18, 0.4], [0.1, 0.56], [-0.18, 0.74], [0.1, 0.92]]) smallPlane(kit, nation, x, deck + 0.06, z, 0.19, 0.12);
  smallPlane(kit, nation, 0, deck + 0.07, -0.62, 0.2);
});
/** Its funnel bends down over the side, and the bridge is on the left. */
const akagi = carrierOf(-1, (kit, nation, deck) => {
  kit.bar('hull', 'x', 0.1, 0.1, 0.22, { x: 0.42, y: deck - 0.05, z: 0.08, rz: -0.7, sz: 1.5 }, 9).bar('dark', 'x', 0.085, 0.085, 0.04, { x: 0.5, y: deck - 0.13, z: 0.08, rz: -0.7, sz: 1.5 }, 9);
  mark(kit, nation, 0.17, { y: deck + 0.02, z: -0.86 });
  for (const [x, z] of [[-0.14, 0.34], [0.14, 0.48], [-0.14, 0.66], [0.14, 0.82]]) smallPlane(kit, nation, x, deck + 0.06, z, 0.19, -0.1);
  smallPlane(kit, nation, 0.06, deck + 0.07, -0.42, 0.2);
});

/** Half under water. */
const submarine: Maker = (nation) => {
  const kit = new Kit();
  kit.plate('foam', [[0, -1.18], [0.2, -0.8], [0.27, 0.2], [0.16, 1.0], [0, 1.2], [-0.16, 1.0], [-0.27, 0.2], [-0.2, -0.8]], 0.012, { y: 0.002 });
  kit.body('hull', [[-1.12, 0.02], [-0.9, 0.12], [-0.4, 0.2], [0.4, 0.2], [0.9, 0.1], [1.14, 0.02]], { y: 0.06, sy: 0.75 }, 12);
  kit.plate('deck', [[0, -1.04], [0.07, -0.8], [0.09, 0.5], [0.03, 0.94], [-0.03, 0.94], [-0.09, 0.5], [-0.07, -0.8]], 0.03, { y: 0.16 });
  kit.side('hull', [[-0.26, 0.16], [-0.2, 0.44], [0.2, 0.44], [0.32, 0.16]], 0.17).box('dark', 0.13, 0.02, 0.26, { y: 0.45, z: 0 }).box('glass', 0.12, 0.04, 0.02, { y: 0.38, z: -0.225 });
  kit.bar('steel', 'y', 0.014, 0.014, 0.34, { y: 0.6, z: 0.02 }, 5).bar('steel', 'y', 0.012, 0.012, 0.24, { y: 0.55, z: 0.1 }, 5).box('steel', 0.05, 0.03, 0.05, { y: 0.77, z: 0.01 });
  // A little hangar in front of the tower held a seaplane.
  kit.bar('hull', 'z', 0.075, 0.075, 0.36, { y: 0.24, z: -0.42 }, 9).bar('steel', 'z', 0.018, 0.022, 0.3, { y: 0.24, z: 0.62 }, 6).box('steel', 0.07, 0.07, 0.1, { y: 0.22, z: 0.48 });
  kit.side('hull', [[0.98, 0.02], [1.02, 0.24], [1.14, 0.24], [1.18, 0.02]], 0.02);
  kit.both((s) => { kit.muzzle(s * 0.05, 0.06, -1.1); mark(kit, nation, 0.075, { x: s * 0.092, y: 0.32, z: 0.06, rz: (-s * PI) / 2 }); });
  return { kit, rest: 0.85, height: 0 };
};

export const SHIPS: Record<string, Maker> = {
  naval: destroyer,
  'torpedo-boat': torpedoBoat,
  cruiser,
  battleship,
  'hms-warspite': warspite,
  'liberty-ship': liberty,
  'uss-enterprise': enterprise,
  'submarine-i-19': submarine,
  yukikaze,
  'carrier-akagi': akagi,
  yamato,
};

