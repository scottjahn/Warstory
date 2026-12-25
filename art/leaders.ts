/**
 * The leaders as busts, built with the same kit as the soldiers. Each is known by a few plain things: a hat, glasses, a
 * moustache. Uniforms carry no party badges.
 */
import { Kit, type Stuff } from '../src/ui/battle/models/kit';

const { PI } = Math;
export interface Bust {
  build: (kit: Kit) => void;
  /** Clothes and hair. `cloth` is the coat, `trim` its collar, `helmet` the hat, `wing` the hair and `hull` the shirt. */
  colours: Partial<Record<Stuff, number>>;
  /** Behind the head: the colour of the leader's side. */
  ground: string;
}

interface Face {
  wide?: number;
  long?: number;
  /** How far down the brows come, and how the mouth is set. */
  brow?: Stuff;
  mouth?: number;
  jaw?: number;
}
/** A head around (0, 1, 0), looking ahead, on a neck. */
function face(kit: Kit, { wide = 1, long = 1, brow = 'wing', mouth = 0.15, jaw = 1 }: Face = {}): void {
  kit.bar('skin', 'y', 0.19, 0.22, 0.3, { y: 0.56 }, 12);
  kit.ball('skin', 0.4, { y: 1.02, sx: 0.92 * wide, sy: 1.08 * long, sz: 0.95 }, 16);
  kit.ball('skin', 0.29, { y: 0.8, z: -0.09, sx: 1.05 * jaw, sy: 0.8, sz: 0.95 }, 14);
  kit.both((s) => {
    kit.ball('skin', 0.09, { x: s * 0.385 * wide, y: 0.99, z: 0.02, sx: 0.5, sy: 1.15 }, 8);
    kit.box('black', 0.055, 0.075, 0.03, { x: s * 0.135, y: 1.03, z: -0.373 });
    kit.box(brow, 0.16, 0.035, 0.05, { x: s * 0.14, y: 1.125, z: -0.37, rz: s * -0.08 });
  });
  kit.side('skin', [[-0.36, 1.06], [-0.48, 0.9], [-0.34, 0.87]], 0.095);
  kit.box('belly', mouth, 0.026, 0.03, { y: 0.765, z: -0.365 });
}
/** Shoulders and chest. The coat is open in a V, `deep` down. */
function coat(kit: Kit, { wide = 1, deep = 0.42, shirt = 'hull', collar = 'trim' }: { wide?: number; deep?: number; shirt?: Stuff; collar?: Stuff } = {}): void {
  kit.ball('cloth', 0.5, { y: 0.06, sx: 1.32 * wide, sy: 0.92, sz: 0.72 }, 16);
  kit.bar('cloth', 'y', 0.52, 0.56, 0.7, { y: -0.3, sx: 1.12 * wide, sz: 0.68 }, 16);
  if (deep > 0) {
    kit.plate(shirt, [[-0.17, 0], [0.17, 0], [0, deep]], 0.03, { y: 0.44, z: -0.27, rx: -PI / 2 + 0.3 });
    kit.both((s) => kit.box(collar, 0.13, deep * 1.12, 0.05, { x: s * 0.125, y: 0.24, z: -0.375, rz: s * -0.38, rx: 0.3 }));
  }
}
/** A cap with a peak: the band, the crown and what is on the front. */
function cap(kit: Kit, { band, badge = 'brass', crown = 0.5, high = 0.2 }: { band: Stuff; badge?: Stuff; crown?: number; high?: number }): void {
  kit.bar(band, 'y', 0.4, 0.395, 0.15, { y: 1.28, z: 0.01 }, 20);
  kit.bar('helmet', 'y', crown, 0.4, high, { y: 1.34 + high / 2, z: 0.02, rx: 0.06 }, 20).ball('helmet', crown * 0.98, { y: 1.34 + high, z: 0.02, sy: 0.14, rx: 0.06 }, 18);
  kit.plate('black', [[-0.31, 0], [0.31, 0], [0.25, -0.14], [0.12, -0.2], [-0.12, -0.2], [-0.25, -0.14]], 0.035, { y: 1.2, z: -0.27, rx: -0.42 });
  kit.ball(badge, 0.055, { y: 1.32, z: -0.4, sz: 0.5 }, 10).bar('brass', 'x', 0.014, 0.014, 0.6, { y: 1.225, z: -0.385 }, 5);
}
/** Ribbons in rows, of no order in particular. */
function ribbons(kit: Kit, rows: Stuff[][]): void {
  rows.forEach((row, r) => row.forEach((stuff, i) => kit.box(stuff, 0.085, 0.055, 0.03, { x: 0.2 + i * 0.095, y: 0.12 - r * 0.07, z: -0.36 + i * 0.03, ry: -0.3 })));
}
const boards = (kit: Kit, wide = 1) => kit.both((s) => kit.box('brass', 0.34, 0.06, 0.17, { x: s * 0.42 * wide, y: 0.4, z: 0, rz: s * -0.42 }));

export const BUSTS: Partial<Record<string, Bust>> = {
  churchill: {
    ground: '#2b5078',
    colours: { cloth: 0x34373d, trim: 0x23252a, helmet: 0x26282d, wing: 0xb9aa92, hull: 0xf3ead2, blue: 0x24407a, belly: 0x9a5548 },
    build(kit) {
      coat(kit, { wide: 1.1, deep: 0.44 });
      face(kit, { wide: 1.1, jaw: 1.24, long: 0.98, mouth: 0.2 });
      kit.ball('skin', 0.2, { y: 0.63, z: -0.16, sx: 1.25, sy: 0.6 }, 12);
      // A bow tie with dots, a hat with a rolled brim, and a cigar.
      kit.both((s) => kit.plate('blue', [[0, -0.02], [s * 0.17, -0.085], [s * 0.17, 0.085], [0, 0.02]].map(([x, z]) => [x, z] as [number, number]), 0.05, { y: 0.45, z: -0.38, rx: -PI / 2 }).ball('white', 0.016, { x: s * 0.09, y: 0.47, z: -0.435 }, 6).ball('white', 0.016, { x: s * 0.13, y: 0.43, z: -0.435 }, 6));
      kit.box('blue', 0.06, 0.07, 0.07, { y: 0.45, z: -0.41 });
      kit.bar('helmet', 'y', 0.58, 0.58, 0.05, { y: 1.26, sz: 1.08 }, 22).bar('trim', 'y', 0.41, 0.42, 0.11, { y: 1.33 }, 20).bar('helmet', 'y', 0.36, 0.41, 0.28, { y: 1.5 }, 20).ball('helmet', 0.36, { y: 1.63, sy: 0.25 }, 16);
      kit.bar('wood', 'z', 0.036, 0.03, 0.34, { x: 0.23, y: 0.755, z: -0.42, ry: -1.05 }, 8).bar('white', 'z', 0.037, 0.037, 0.05, { x: 0.4, y: 0.755, z: -0.52, ry: -1.05 }, 8);
      kit.bar('brass', 'x', 0.012, 0.012, 0.36, { x: 0.02, y: -0.24, z: -0.4 }, 5);
    },
  },
  rommel: {
    ground: '#8a6a2c',
    colours: { cloth: 0x9c8f5e, trim: 0x6d6440, helmet: 0x6f7257, wing: 0x7a5b3a, hull: 0x8d8255, dark: 0x3f4236, belly: 0xa0584a },
    build(kit) {
      coat(kit, { deep: 0.34 });
      face(kit, { jaw: 0.98 });
      cap(kit, { band: 'dark', crown: 0.5, high: 0.17, badge: 'white' });
      // Goggles on the cap, taken from the British, and field glasses.
      kit.both((s) => kit.ball('dark', 0.135, { x: s * 0.145, y: 1.37, z: -0.4, sz: 0.55, sy: 0.75 }, 12).ball('glass', 0.105, { x: s * 0.145, y: 1.37, z: -0.445, sz: 0.5, sy: 0.72 }, 12)).bar('black', 'y', 0.445, 0.445, 0.05, { y: 1.375, z: 0.01 }, 20);
      kit.both((s) => kit.bar('black', 'y', 0.075, 0.095, 0.24, { x: s * 0.1, y: -0.08, z: -0.46 }, 12).bar('black', 'y', 0.02, 0.02, 0.42, { x: s * 0.2, y: 0.24, z: -0.39, rz: s * -0.42, rx: 0.25 }, 5)).box('black', 0.08, 0.06, 0.06, { y: -0.03, z: -0.46 });
      boards(kit);
    },
  },
  roosevelt: {
    ground: '#55642b',
    colours: { cloth: 0x4a5560, trim: 0x39424c, wing: 0xa9a59b, hull: 0xf3ead2, blue: 0x8f302c, sky: 0x33332f, belly: 0xa0584a },
    build(kit) {
      coat(kit, { deep: 0.44, wide: 1.06 });
      face(kit, { long: 1.06, jaw: 1.12, mouth: 0.23 });
      // Grey hair combed back from a high forehead, glasses without arms, and a long tie.
      kit.ball('wing', 0.415, { y: 1.15, z: 0.055, sx: 0.96, sy: 0.96 }, 16).both((s) => kit.box('wing', 0.06, 0.2, 0.18, { x: s * 0.345, y: 1.08, z: -0.03 }));
      kit.both((s) => kit.add('sky', ring(0.098, 0.009), { x: s * 0.14, y: 1.025, z: -0.42 })).box('sky', 0.09, 0.018, 0.02, { y: 1.05, z: -0.43 });
      kit.plate('blue', [[-0.05, 0], [0.05, 0], [0.075, 0.36], [0, 0.44], [-0.075, 0.36]], 0.04, { y: 0.42, z: -0.35, rx: -PI / 2 + 0.3 }).box('blue', 0.11, 0.1, 0.08, { y: 0.42, z: -0.36 });
      kit.box('white', 0.17, 0.05, 0.03, { x: 0.33, y: 0.02, z: -0.345, ry: -0.35 });
    },
  },
  zhukov: {
    ground: '#7a2e22',
    colours: { cloth: 0x77734a, trim: 0x5c5938, helmet: 0x77734a, wing: 0x4c3a2a, hull: 0x77734a, belly: 0x9a5548 },
    build(kit) {
      coat(kit, { deep: 0, wide: 1.1 });
      face(kit, { wide: 1.06, jaw: 1.24 });
      kit.bar('trim', 'y', 0.25, 0.29, 0.14, { y: 0.47, z: -0.02 }, 16).both((s) => kit.box('red', 0.12, 0.08, 0.03, { x: s * 0.14, y: 0.46, z: -0.27, ry: s * 0.45 }));
      cap(kit, { band: 'red', crown: 0.55, high: 0.2 });
      for (let i = 0; i < 4; i++) kit.ball('brass', 0.026, { y: 0.32 - i * 0.16, z: -0.37 - i * 0.012 }, 7);
      boards(kit, 1.08);
      ribbons(kit, [['red', 'brass', 'blue'], ['white', 'red', 'brass'], ['blue', 'red', 'red']]);
      // The gold star of a Hero of the Soviet Union.
      kit.box('red', 0.08, 0.05, 0.03, { x: -0.27, y: 0.13, z: -0.345, ry: 0.35 }).ball('brass', 0.05, { x: -0.27, y: 0.06, z: -0.35, sz: 0.4 }, 5);
    },
  },
  yamamoto: {
    ground: '#5d3f70',
    colours: { cloth: 0xf1ecdc, trim: 0xd8d0ba, helmet: 0xf4f0e2, wing: 0x26241f, hull: 0xf1ecdc, belly: 0x9a5548, dark: 0x22252b },
    build(kit) {
      coat(kit, { deep: 0 });
      face(kit, { wide: 1.02, jaw: 1.04 });
      kit.ball('wing', 0.4, { y: 1.05, z: 0.05, sx: 0.95 }, 14);
      kit.bar('cloth', 'y', 0.24, 0.27, 0.15, { y: 0.47, z: -0.02 }, 16);
      cap(kit, { band: 'dark', crown: 0.53, high: 0.17 });
      for (let i = 0; i < 4; i++) kit.ball('brass', 0.03, { y: 0.3 - i * 0.16, z: -0.37 - i * 0.012 }, 8);
      boards(kit);
      ribbons(kit, [['blue', 'white', 'red'], ['brass', 'red', 'blue']]);
    },
  },
  mannerheim: {
    ground: '#456475',
    colours: { cloth: 0x8b9298, trim: 0x5f676d, helmet: 0x8b9298, wing: 0x4e4438, hull: 0x8b9298, belly: 0x9a5548, dark: 0x565e64 },
    build(kit) {
      coat(kit, { deep: 0 });
      face(kit, { long: 1.08, jaw: 0.94, wide: 0.96 });
      // A moustache, a stiff collar with gold on it, and one white cross at the neck.
      kit.both((s) => kit.box('wing', 0.145, 0.06, 0.06, { x: s * 0.062, y: 0.825, z: -0.385, rz: s * -0.22 }));
      kit.bar('trim', 'y', 0.24, 0.27, 0.17, { y: 0.48, z: -0.02 }, 16).both((s) => kit.box('brass', 0.13, 0.1, 0.03, { x: s * 0.13, y: 0.48, z: -0.262, ry: s * 0.45 }));
      cap(kit, { band: 'dark', crown: 0.5, high: 0.2 });
      kit.box('white', 0.15, 0.045, 0.03, { y: 0.27, z: -0.385 }).box('white', 0.045, 0.15, 0.03, { y: 0.27, z: -0.385 });
      for (let i = 1; i < 4; i++) kit.ball('brass', 0.028, { y: 0.26 - i * 0.15, z: -0.38 - i * 0.012 }, 8);
      boards(kit);
      ribbons(kit, [['blue', 'white', 'brass'], ['red', 'white', 'blue']]);
    },
  },
};

/** A thin ring, standing up. */
function ring(radius: number, thick: number) {
  const kit = new Kit();
  const n = 16;
  // The kit has no ring, so a hoop of short bars has to do.
  const outline = Array.from({ length: n * 2 + 2 }, (_, i): [number, number] => {
    const inner = i > n;
    const a = ((inner ? n * 2 + 1 - i : i) / n) * 2 * PI;
    const r = inner ? radius - thick : radius + thick;
    return [Math.sin(a) * r, Math.cos(a) * r];
  });
  return kit.plate('steel', outline, 0.02, { rx: -PI / 2 }).shapes[0].geometry;
}
