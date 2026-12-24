/** The models: one for each type of unit, and a few famous ones of their own. */
import type { UnitType } from '../../../engine';
import { Kit, type Place, type Stuff } from './kit';

export type Nation = 'churchill' | 'rommel' | 'roosevelt' | 'zhukov' | 'yamamoto' | 'mannerheim';

export interface Model {
  kit: Kit;
  /** How it stands when nothing happens, turned from straight ahead. */
  rest: number;
  /** How far above its base it hangs. */
  height: number;
}

const { PI, sin, cos } = Math;

/** A star, a roundel, a cross or a disc, lying flat with its middle at the place given. These are the marks in `icons.tsx`. */
function mark(kit: Kit, nation: Nation, size: number, place: Place): void {
  const disc = (stuff: Stuff, r: number, lift: number) => kit.add(stuff, flat(16, r, lift), { ...place });
  const flat = (sides: number, r: number, lift: number) => {
    const disc = new Kit().bar('white', 'y', r, r, 0.012, { y: lift }, sides).shapes[0].geometry;
    return disc;
  };
  const shape = (stuff: Stuff, outline: [number, number][], lift: number) => kit.add(stuff, new Kit().plate('white', outline, 0.012, { y: lift - 0.006 }).shapes[0].geometry, { ...place });
  const star = (r: number): [number, number][] => Array.from({ length: 10 }, (_, i) => { const a = (i * PI) / 5; const q = i % 2 ? r * 0.42 : r; return [sin(a) * q, -cos(a) * q]; });
  const cross = (long: number, wide: number): [number, number][] => [[-wide, -long], [wide, -long], [wide, -wide], [long, -wide], [long, wide], [wide, wide], [wide, long], [-wide, long], [-wide, wide], [-long, wide], [-long, -wide], [-wide, -wide]];
  if (nation === 'churchill') [['blue', 1], ['white', 0.68], ['red', 0.36]].forEach(([stuff, r], i) => disc(stuff as Stuff, size * (r as number), i * 0.006));
  if (nation === 'rommel') { shape('white', cross(size, size * 0.42), 0); shape('black', cross(size * 0.96, size * 0.24), 0.006); }
  if (nation === 'roosevelt') { disc('blue', size, 0); shape('white', star(size * 0.95), 0.008); }
  if (nation === 'zhukov') { shape('white', star(size * 1.15), 0); shape('red', star(size * 0.92), 0.006); }
  if (nation === 'yamamoto') { disc('white', size, 0); disc('red', size * 0.82, 0.006); }
  if (nation === 'mannerheim') { shape('white', [[-size, -size * 0.72], [size, -size * 0.72], [size, size * 0.72], [-size, size * 0.72]], 0); shape('blue', [[-size * 0.42, -size * 0.74], [0, -size * 0.74], [0, -size * 0.2], [size, -size * 0.2], [size, size * 0.2], [0, size * 0.2], [0, size * 0.74], [-size * 0.42, size * 0.74], [-size * 0.42, size * 0.2], [-size, size * 0.2], [-size, -size * 0.2], [-size * 0.42, -size * 0.2]], 0.006); }
}

/** One soldier with a rifle. Heads are large, as on toy soldiers, so that they can be made out on a phone. */
function soldier(kit: Kit, nation: Nation, x: number, z: number, turn: number, kneeling = false): void {
  const one = new Kit();
  const up = kneeling ? 0.12 : 0.34;
  if (kneeling) one.box('cloth', 0.2, 0.12, 0.34, { y: 0.06, z: 0.03 });
  else one.both((s) => one.box('cloth', 0.1, 0.3, 0.13, { x: s * 0.075, y: 0.19, z: s * 0.05, rx: s * 0.22 }).box('dark', 0.11, 0.08, 0.19, { x: s * 0.075, y: 0.04, z: s * 0.09 - 0.02 }));
  one.bar('cloth', 'y', 0.15, 0.125, 0.32, { y: up + 0.15, sz: 0.78 }, 8);
  one.bar('dark', 'y', 0.135, 0.135, 0.045, { y: up + 0.03, sz: 0.8 }, 8);
  one.box('trim', 0.2, 0.2, 0.1, { y: up + 0.19, z: 0.15 });
  one.both((s) => one.bar('cloth', 'z', 0.045, 0.055, 0.24, { x: s * 0.15, y: up + 0.2, z: -0.1, ry: s * 0.45, rx: 0.25 }, 6));
  const head = up + 0.43;
  one.ball('skin', 0.115, { y: head });
  if (nation === 'churchill') one.dome('helmet', 0.135, { y: head + 0.045, sy: 0.7 }).bar('helmet', 'y', 0.185, 0.2, 0.025, { y: head + 0.045 }, 12);
  else if (nation === 'rommel' || nation === 'mannerheim') one.dome('helmet', 0.15, { y: head + 0.01 }).bar('helmet', 'y', 0.15, 0.175, 0.07, { y: head - 0.02, z: 0.02 }, 10);
  else one.dome('helmet', 0.155, { y: head + 0.015, sy: 1.02 }).bar('helmet', 'y', 0.155, 0.165, 0.03, { y: head + 0.01 }, 10);
  one.box('wood', 0.045, 0.06, 0.34, { x: 0.05, y: up + 0.2, z: -0.17, rx: 0.12 }).bar('steel', 'z', 0.016, 0.016, 0.3, { x: 0.05, y: up + 0.25, z: -0.42, rx: 0.12 }, 5);
  for (const { geometry, stuff } of one.shapes) kit.add(stuff, geometry, { x, z, ry: turn });
  kit.muzzle(x + 0.05 - sin(turn) * 0.55, up + 0.28, z - cos(turn) * 0.55);
}

function infantry(nation: Nation): Model {
  const kit = new Kit();
  soldier(kit, nation, 0.02, -0.36, 0.06);
  soldier(kit, nation, -0.44, 0.16, 0.18);
  soldier(kit, nation, 0.46, 0.2, -0.14);
  return { kit, rest: 0.5, height: 0 };
}

/** Tracks with their wheels, on both sides. */
function tracks(kit: Kit, out: number, length: number, height: number, width: number, wheels: number, wheel: number): void {
  const [l, h] = [length / 2, height];
  const outline: [number, number][] = [[-l * 0.72, 0], [l * 0.72, 0], [l * 0.97, h * 0.36], [l, h * 0.68], [l * 0.86, h], [-l * 0.86, h], [-l, h * 0.68], [-l * 0.97, h * 0.36]];
  kit.both((s) => {
    kit.side('dark', outline, width, { x: s * out });
    for (let i = 0; i < wheels; i++) kit.bar('trim', 'x', wheel, wheel, 0.05, { x: s * (out + width / 2), y: wheel + 0.035, z: (i / (wheels - 1) - 0.5) * length * 0.72 }, 10);
    for (const end of [-1, 1]) kit.bar('trim', 'x', wheel * 0.75, wheel * 0.75, 0.05, { x: s * (out + width / 2), y: h * 0.62, z: end * l * 0.8 }, 8);
  });
}

function tank(nation: Nation): Model {
  const kit = new Kit();
  tracks(kit, 0.43, 1.52, 0.36, 0.22, 5, 0.12);
  kit.side('paint', [[-0.74, 0.3], [-0.46, 0.58], [0.62, 0.58], [0.76, 0.4], [0.7, 0.14], [-0.62, 0.14]], 0.68);
  kit.both((s) => kit.box('paint', 0.27, 0.04, 1.36, { x: s * 0.43, y: 0.39 }).box('trim', 0.14, 0.1, 0.3, { x: s * 0.45, y: 0.46, z: 0.42 }));
  kit.box('dark', 0.44, 0.03, 0.34, { y: 0.595, z: 0.44 }).ball('trim', 0.06, { x: 0.18, y: 0.5, z: -0.58 }, 6);
  kit.part('turret', 0, 0.58, -0.06, (t) => {
    t.bar('paint', 'y', 0.29, 0.38, 0.27, { y: 0.135, sz: 1.18 }, 9);
    t.box('paint', 0.3, 0.19, 0.18, { y: 0.14, z: -0.42 });
    t.bar('trim', 'y', 0.12, 0.13, 0.09, { x: 0.12, y: 0.31, z: 0.1 }, 8).bar('dark', 'y', 0.09, 0.09, 0.02, { x: 0.12, y: 0.36, z: 0.1 }, 8);
    t.bar('steel', 'z', 0.044, 0.056, 0.72, { y: 0.15, z: -0.84 }, 8).bar('steel', 'z', 0.062, 0.062, 0.1, { y: 0.15, z: -1.15 }, 8);
    t.both((s) => mark(t, nation, 0.12, { x: s * 0.335, y: 0.14, z: 0.1, rz: -s * 1.24 }));
    t.muzzle(0, 0.15, -1.24);
  });
  return { kit, rest: 0.6, height: 0 };
}

/** Tall flat plates, wide tracks with overlapping wheels, a round-backed turret and the long 88. */
function tiger(nation: Nation): Model {
  const kit = new Kit();
  tracks(kit, 0.5, 1.62, 0.38, 0.27, 6, 0.145);
  kit.side('paint', [[-0.8, 0.26], [-0.72, 0.46], [-0.5, 0.48], [-0.5, 0.64], [0.78, 0.64], [0.8, 0.2], [0.68, 0.14], [-0.68, 0.14]], 0.82);
  kit.both((s) => {
    kit.box('paint', 0.24, 0.16, 1.24, { x: s * 0.5, y: 0.56, z: 0.14 }).box('paint', 0.3, 0.035, 1.6, { x: s * 0.5, y: 0.415 });
    kit.bar('dark', 'y', 0.06, 0.06, 0.3, { x: s * 0.2, y: 0.6, z: 0.84 }, 8).bar('trim', 'y', 0.035, 0.035, 0.1, { x: s * 0.32, y: 0.68, z: -0.4 }, 6);
    kit.box('dark', 0.24, 0.02, 0.3, { x: s * 0.25, y: 0.655, z: 0.56 });
  });
  kit.box('dark', 0.36, 0.1, 0.03, { x: -0.18, y: 0.56, z: -0.515 }).ball('trim', 0.07, { x: 0.22, y: 0.56, z: -0.5 }, 6);
  kit.part('turret', 0, 0.65, 0.02, (t) => {
    const back: [number, number][] = Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * PI; return [cos(a) * 0.4, 0.06 + sin(a) * 0.42]; });
    t.plate('paint', [...back, [-0.33, -0.4], [0.33, -0.4]], 0.27);
    t.box('paint', 0.56, 0.22, 0.12, { y: 0.14, z: -0.45 }).bar('paint', 'z', 0.075, 0.1, 0.26, { y: 0.14, z: -0.6 }, 9);
    t.box('trim', 0.46, 0.16, 0.12, { y: 0.14, z: 0.52 });
    t.bar('trim', 'y', 0.125, 0.135, 0.12, { x: -0.18, y: 0.32, z: 0.12 }, 10).bar('dark', 'y', 0.09, 0.09, 0.02, { x: -0.18, y: 0.385, z: 0.12 }, 8).bar('trim', 'y', 0.1, 0.1, 0.03, { x: 0.18, y: 0.285, z: 0.05 }, 8);
    t.bar('steel', 'z', 0.042, 0.058, 0.86, { y: 0.14, z: -1.08 }, 8).bar('steel', 'z', 0.075, 0.075, 0.08, { y: 0.14, z: -1.48 }, 8).bar('steel', 'z', 0.066, 0.066, 0.06, { y: 0.14, z: -1.59 }, 8);
    t.both((s) => mark(t, nation, 0.13, { x: s * 0.405, y: 0.135, z: 0.02, rz: (-s * PI) / 2 }));
    t.muzzle(0, 0.14, -1.64);
  });
  return { kit, rest: 0.62, height: 0 };
}

function artillery(nation: Nation): Model {
  const kit = new Kit();
  kit.both((s) => {
    kit.bar('dark', 'x', 0.27, 0.27, 0.1, { x: s * 0.36, y: 0.27, z: -0.1 }, 14).bar('trim', 'x', 0.17, 0.17, 0.115, { x: s * 0.36, y: 0.27, z: -0.1 }, 10);
    kit.box('paint', 0.075, 0.075, 1.04, { x: s * 0.27, y: 0.15, z: 0.44, ry: s * 0.34, rx: 0.16 }).box('dark', 0.16, 0.12, 0.05, { x: s * 0.44, y: 0.07, z: 0.92, ry: s * 0.34 });
  });
  kit.box('paint', 0.62, 0.1, 0.13, { y: 0.27, z: -0.1 });
  kit.plate('paint', [[-0.42, -0.22], [0.42, -0.22], [0.42, 0.14], [0.28, 0.28], [-0.28, 0.28], [-0.42, 0.14]], 0.04, { y: 0.45, z: -0.26, rx: -1.25 });
  kit.part('gun', 0, 0.4, -0.08, (g) => {
    g.bar('steel', 'z', 0.045, 0.065, 1.02, { z: -0.56 }, 9).bar('steel', 'z', 0.07, 0.07, 0.11, { z: -1.08 }, 9).bar('paint', 'z', 0.075, 0.075, 0.5, { y: -0.085, z: -0.24 }, 8).box('trim', 0.17, 0.18, 0.24, { z: 0.1 });
    g.muzzle(0, 0, -1.16);
  });
  soldier(kit, nation, -0.68, 0.34, -0.5, true);
  soldier(kit, nation, 0.7, 0.4, 0.5, true);
  kit.muzzles.length = 0;
  kit.box('wood', 0.24, 0.13, 0.16, { x: 0.08, y: 0.065, z: 0.72, ry: 0.4 });
  for (const x of [0, 0.07, 0.14]) kit.bar('brass', 'y', 0.012, 0.03, 0.17, { x, y: 0.2, z: 0.72 }, 6);
  return { kit, rest: 0.55, height: 0 };
}

function propeller(kit: Kit, z: number, radius: number, x = 0, y = 0): void {
  kit.part('propeller', x, y, z, (p) => {
    for (let i = 0; i < 3; i++) p.box('dark', 0.055, radius, 0.02, { y: (cos((i * 2 * PI) / 3) * radius) / 2, x: (-sin((i * 2 * PI) / 3) * radius) / 2, rz: (i * 2 * PI) / 3 });
  });
}

/** A fighter with a round nose and straight wings. */
function fighter(nation: Nation): Model {
  const kit = new Kit();
  kit.body('wing', [[-0.72, 0.13], [-0.66, 0.175], [-0.3, 0.185], [0.1, 0.165], [0.55, 0.09], [0.86, 0.03]]);
  kit.body('trim', [[-0.84, 0.0], [-0.8, 0.06], [-0.71, 0.09]]);
  kit.both((s) => {
    kit.plate('wing', [[0, -0.34], [s * 0.86, -0.22], [s * 0.96, -0.1], [s * 0.9, 0.02], [0, 0.14]].map(([x, z]) => [x, z]) as [number, number][], 0.05, { y: -0.09, rz: s * 0.06 });
    kit.plate('wing', [[0, 0.62], [s * 0.34, 0.68], [s * 0.36, 0.8], [0, 0.86]], 0.03, { y: 0.03 });
    mark(kit, nation, 0.12, { x: s * 0.64, y: 0.0, z: -0.1, rz: s * 0.06 });
    mark(kit, nation, 0.085, { x: s * 0.13, y: 0.02, z: 0.36, rz: (-s * PI) / 2, ry: 0 });
    kit.bar('dark', 'z', 0.014, 0.014, 0.12, { x: s * 0.36, y: -0.04, z: -0.33 }, 5);
    kit.muzzle(s * 0.36, -0.04, -0.4);
  });
  kit.side('wing', [[0.56, 0.05], [0.72, 0.32], [0.84, 0.32], [0.88, 0.03]], 0.035);
  kit.ball('glass', 0.11, { y: 0.15, z: -0.12, sz: 1.9 });
  propeller(kit, -0.8, 0.34);
  return { kit, rest: 0.42, height: 0.62 };
}

/** A long thin nose and round, pointed wings. */
function spitfire(nation: Nation): Model {
  const kit = new Kit();
  kit.body('wing', [[-0.8, 0.09], [-0.7, 0.125], [-0.3, 0.15], [0.05, 0.145], [0.5, 0.08], [0.9, 0.025]], { sy: 1.12 });
  kit.body('trim', [[-0.98, 0.0], [-0.92, 0.055], [-0.79, 0.092]]);
  // Two half ellipses that share the line a third of the way back
  const wing = (s: number): [number, number][] => {
    const edge = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * PI; return [s * sin(a) * 1.02, -0.12 - cos(a) * (cos(a) > 0 ? 0.17 : 0.33)] as [number, number]; });
    return edge;
  };
  kit.both((s) => {
    kit.plate('wing', wing(s), 0.042, { y: -0.08, rz: s * 0.09 });
    kit.plate('wing', Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * PI; return [s * sin(a) * 0.38, 0.75 - cos(a) * 0.11] as [number, number]; }), 0.026, { y: 0.03 });
    mark(kit, nation, 0.125, { x: s * 0.66, y: 0.028, z: -0.07, rz: s * 0.09 });
    mark(kit, nation, 0.08, { x: s * 0.112, y: 0.02, z: 0.36, rz: (-s * PI) / 2 });
    kit.bar('dark', 'z', 0.013, 0.013, 0.2, { x: s * 0.4, y: -0.02, z: -0.34 }, 5);
    kit.muzzle(s * 0.4, -0.02, -0.46);
  });
  kit.side('wing', [[0.6, 0.04], [0.7, 0.24], [0.79, 0.3], [0.88, 0.25], [0.92, 0.02]], 0.03);
  kit.ball('glass', 0.095, { y: 0.14, z: 0.0, sz: 1.8 }).side('wing', [[0.05, 0.1], [0.08, 0.2], [0.42, 0.09]], 0.08);
  propeller(kit, -0.9, 0.36);
  return { kit, rest: 0.42, height: 0.62 };
}

/** Two engines, a glass nose and a wide wing. It also flies in for an Air Strike. */
function bomber(nation: Nation): Model {
  const kit = new Kit();
  kit.body('wing', [[-0.7, 0.13], [-0.5, 0.17], [0.0, 0.17], [0.5, 0.1], [0.9, 0.05]], { sy: 1.1 });
  kit.muzzle(0, 0, -0.9);
  kit.ball('glass', 0.135, { z: -0.72, sz: 1.25 }).ball('glass', 0.09, { y: 0.17, z: -0.42, sz: 1.7 }).ball('glass', 0.08, { y: 0.18, z: 0.12 });
  kit.both((s) => {
    kit.plate('wing', [[0, -0.34], [s * 0.5, -0.28], [s * 1.12, -0.12], [s * 1.12, 0.0], [0, 0.16]], 0.05, { y: -0.03, rz: s * 0.05 });
    kit.body('wing', [[-0.52, 0.09], [-0.4, 0.12], [-0.05, 0.1], [0.2, 0.03]], { x: s * 0.42, y: -0.03 }, 8);
    kit.plate('wing', [[0, 0.66], [s * 0.42, 0.7], [s * 0.42, 0.84], [0, 0.86]], 0.03, { y: 0.04 });
    kit.side('wing', [[0.64, -0.06], [0.72, 0.24], [0.86, 0.24], [0.9, -0.06]], 0.035, { x: s * 0.42 });
    mark(kit, nation, 0.12, { x: s * 0.82, y: 0.07, z: -0.09, rz: s * 0.05 });
    propeller(kit, -0.56, 0.24, s * 0.42, -0.03);
  });
  return { kit, rest: 0.42, height: 0.62 };
}

/** A hull with a sharp bow, its deck, and its foam. */
function hull(kit: Kit, length: number, beam: number, tall: number): void {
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

const BY_TYPE: Record<UnitType, (nation: Nation) => Model> = { infantry, tank, artillery, air: fighter, naval: destroyer };
const OWN: Partial<Record<string, (nation: Nation) => Model>> = { 'tiger-i': tiger, 'spitfire-squadron': spitfire, 'hms-warspite': warspite, 'medium-bomber': bomber };

/** Which model stands for a card: its own, or the one for its type. */
export const modelKey = (card: string, type: UnitType): string => (OWN[card] ? card : type);
export const makeModel = (key: string, nation: Nation): Model => (OWN[key] ?? BY_TYPE[key as UnitType])(nation);
export const MODELS = [...Object.keys(BY_TYPE), ...Object.keys(OWN)];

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
