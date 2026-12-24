/** Tanks, armoured cars and everything on a gun carriage. */
import { Kit } from './kit';
import { mark, type Maker, type Model, type Nation } from './marks';
import { soldier, wheel } from './soldiers';

const { PI, sin, cos } = Math;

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

interface Turret {
  /** `cast` is round and smooth, `drum` a plain cylinder, `slab` has flat sides, `wedge` comes to a point on both sides. */
  shape: 'cast' | 'drum' | 'slab' | 'wedge';
  z: number;
  r: number;
  h: number;
  gun: number;
  /** How thick the barrel is. */
  bore?: number;
  brake?: boolean;
  /** A box for stores at the back. */
  bin?: boolean;
  hatches?: 1 | 2;
}
interface Tank {
  tracks: Parameters<typeof tracks> extends [Kit, ...infer Rest] ? Rest : never;
  /** The hull from the side, as [z, y], and how wide it is. */
  hull: [number, number][];
  wide: number;
  /** How high the turret sits. */
  top: number;
  turret: Turret;
  more?: (kit: Kit, turret: Kit) => void;
}

const tankOf = ({ tracks: run, hull, wide, top, turret: { shape, z, r, h, gun, bore = 0.042, brake = false, bin = false, hatches = 1 }, more }: Tank): Maker => (nation) => {
  const kit = new Kit();
  tracks(kit, ...run);
  kit.side('paint', hull, wide);
  const [out, length, height, width] = run;
  kit.both((s) => kit.box('paint', width + 0.05, 0.035, length * 0.92, { x: s * out, y: height + 0.03 }));
  kit.box('dark', wide * 0.6, 0.03, length * 0.2, { y: Math.max(...hull.map(([, y]) => y)) + 0.012, z: length * 0.32 });
  kit.part('turret', 0, top, z, (t) => {
    const front = shape === 'wedge' ? r * 1.0 : r * 0.95;
    if (shape === 'cast') t.bar('paint', 'y', r * 0.92, r, h * 0.55, { y: h * 0.275, sz: 1.2 }, 12).dome('paint', r * 0.92, { y: h * 0.55, sy: (h * 0.5) / r, sz: 1.2 }, 12);
    if (shape === 'drum') t.bar('paint', 'y', r, r, h, { y: h / 2 }, 14).bar('trim', 'y', r * 1.02, r * 1.02, 0.03, { y: h }, 14);
    if (shape === 'slab') t.plate('paint', [[-r * 0.62, -r], [r * 0.62, -r], [r * 0.92, -r * 0.3], [r * 0.86, r], [-r * 0.86, r], [-r * 0.92, -r * 0.3]], h);
    if (shape === 'wedge') t.side('paint', [[-r, h * 0.42], [-r * 0.55, h], [r * 0.8, h], [r, h * 0.42], [r * 0.7, 0], [-r * 0.6, 0]], r * 1.05).both((s) => t.side('paint', [[-r * 0.5, h * 0.42], [-r * 0.3, h * 0.9], [r * 0.5, h * 0.9], [r * 0.7, h * 0.42], [r * 0.4, 0.02], [-r * 0.3, 0.02]], r * 0.36, { x: s * r * 0.66 }));
    t.box('paint', r * 0.85, h * 0.66, 0.13, { y: h * 0.5, z: -front - 0.02 }).bar('steel', 'z', bore, bore * 1.25, gun, { y: h * 0.52, z: -front - 0.05 - gun / 2 }, 8);
    if (brake) t.bar('steel', 'z', bore * 1.6, bore * 1.6, 0.1, { y: h * 0.52, z: -front - 0.02 - gun }, 8);
    if (bin) t.box('trim', r * 1.3, h * 0.62, 0.14, { y: h * 0.46, z: r + 0.07 });
    const tops = hatches === 2 ? [-0.42, 0.42] : [0.3];
    for (const x of tops) t.bar('trim', 'y', r * 0.3, r * 0.34, 0.07, { x: x * r, y: h + 0.025, z: r * 0.25 }, 9).bar('dark', 'y', r * 0.22, r * 0.22, 0.02, { x: x * r, y: h + 0.065, z: r * 0.25 }, 8);
    const side = shape === 'wedge' ? r * 0.85 : shape === 'slab' ? r * 0.93 : r * 1.0;
    t.both((s) => mark(t, nation, Math.min(0.12, h * 0.42), { x: s * side, y: h * 0.48, z: r * 0.24, rz: (-s * PI) / 2 }));
    t.muzzle(0, h * 0.52, -front - 0.12 - gun);
    more?.(kit, t);
  });
  return { kit, rest: 0.6, height: 0 };
};

const lightTank = tankOf({
  tracks: [0.37, 1.24, 0.3, 0.17, 4, 0.11],
  hull: [[-0.6, 0.26], [-0.4, 0.46], [0.54, 0.5], [0.62, 0.34], [0.56, 0.13], [-0.52, 0.13]], wide: 0.58, top: 0.49,
  turret: { shape: 'drum', z: -0.02, r: 0.25, h: 0.22, gun: 0.42, bore: 0.03 },
  more: (kit) => kit.bar('steel', 'y', 0.006, 0.01, 0.7, { x: -0.22, y: 0.82, z: 0.42 }, 4),
});

const heavyTank = tankOf({
  tracks: [0.52, 1.72, 0.42, 0.28, 7, 0.11],
  hull: [[-0.86, 0.3], [-0.7, 0.56], [-0.42, 0.68], [0.8, 0.68], [0.88, 0.46], [0.8, 0.16], [-0.72, 0.16]], wide: 0.84, top: 0.68,
  turret: { shape: 'cast', z: -0.08, r: 0.42, h: 0.34, gun: 0.92, bore: 0.055, brake: true, hatches: 2 },
  more: (kit) => kit.both((s) => kit.box('trim', 0.2, 0.14, 0.42, { x: s * 0.52, y: 0.53, z: 0.5 }).box('paint', 0.05, 0.24, 1.3, { x: s * 0.68, y: 0.36 })),
});

/** Low and fast, with a turret that comes to a point on both sides. */
const crusader = tankOf({
  tracks: [0.42, 1.56, 0.34, 0.2, 5, 0.15],
  hull: [[-0.74, 0.24], [-0.6, 0.4], [-0.3, 0.46], [0.68, 0.46], [0.76, 0.3], [0.66, 0.12], [-0.64, 0.12]], wide: 0.66, top: 0.47,
  turret: { shape: 'wedge', z: 0.02, r: 0.42, h: 0.3, gun: 0.56, bore: 0.034 },
  more: (kit, t) => {
    // Water and petrol for the desert, and a pennant.
    for (const z of [0.18, 0.34, 0.5]) kit.box('wood', 0.07, 0.18, 0.13, { x: 0.45, y: 0.47, z });
    kit.bar('bags', 'x', 0.08, 0.08, 0.5, { y: 0.52, z: 0.66 }, 8);
    t.bar('steel', 'y', 0.006, 0.008, 0.62, { x: -0.2, y: 0.56, z: 0.26 }, 4).box('red', 0.16, 0.07, 0.01, { x: -0.11, y: 0.82, z: 0.26 });
  },
});

/** Slow, and behind skirts so thick that hardly anything got through. */
const matilda: Maker = (nation) => {
  const model = tankOf({
    tracks: [0.44, 1.5, 0.34, 0.2, 5, 0.1],
    hull: [[-0.78, 0.28], [-0.62, 0.46], [-0.36, 0.56], [0.66, 0.56], [0.74, 0.36], [0.64, 0.14], [-0.66, 0.14]], wide: 0.68, top: 0.56,
    turret: { shape: 'cast', z: -0.02, r: 0.33, h: 0.33, gun: 0.38, bore: 0.032, hatches: 1 },
  })(nation);
  model.kit.both((s) => {
    model.kit.side('paint', [[-0.78, 0.2], [-0.66, 0.46], [0.62, 0.46], [0.76, 0.24], [0.66, 0.1], [-0.68, 0.1]], 0.06, { x: s * 0.57 });
    for (let i = 0; i < 5; i++) model.kit.box('dark', 0.02, 0.1, 0.16, { x: s * 0.605, y: 0.36, z: -0.44 + i * 0.23 });
  });
  return model;
};

const panzerIII = tankOf({
  tracks: [0.42, 1.44, 0.33, 0.19, 6, 0.095],
  hull: [[-0.7, 0.24], [-0.62, 0.4], [-0.38, 0.42], [-0.36, 0.56], [0.62, 0.56], [0.7, 0.36], [0.6, 0.12], [-0.6, 0.12]], wide: 0.68, top: 0.56,
  turret: { shape: 'slab', z: 0.0, r: 0.34, h: 0.25, gun: 0.5, bore: 0.034, bin: true },
  more: (kit, t) => {
    t.bar('trim', 'y', 0.11, 0.12, 0.13, { x: 0, y: 0.31, z: 0.22 }, 9);
    kit.both((s) => { for (const z of [-0.2, 0.02]) kit.bar('dark', 'x', 0.085, 0.085, 0.05, { x: s * 0.42, y: 0.44, z }, 9); });
    kit.box('dark', 0.24, 0.07, 0.03, { x: -0.14, y: 0.5, z: -0.38 });
  },
});

/** High, with a round nose and a smooth round turret. */
const sherman = tankOf({
  tracks: [0.43, 1.46, 0.36, 0.22, 6, 0.105],
  hull: [[-0.74, 0.26], [-0.7, 0.4], [-0.42, 0.66], [0.66, 0.66], [0.74, 0.44], [0.68, 0.14], [-0.6, 0.14]], wide: 0.76, top: 0.66,
  turret: { shape: 'cast', z: -0.06, r: 0.34, h: 0.34, gun: 0.56, bore: 0.042, hatches: 2 },
  more: (kit, t) => {
    kit.box('wood', 0.5, 0.05, 0.1, { y: 0.7, z: 0.6 }).box('bags', 0.56, 0.12, 0.14, { y: 0.74, z: 0.46 });
    t.bar('steel', 'z', 0.018, 0.02, 0.34, { x: 0.12, y: 0.46, z: 0.06 }, 6).box('dark', 0.05, 0.06, 0.14, { x: 0.12, y: 0.45, z: 0.24 });
  },
});

/** Every side slopes, and the turret sits far forward. */
const t34: Maker = (nation) => {
  const model = tankOf({
    tracks: [0.45, 1.6, 0.38, 0.23, 5, 0.155],
    hull: [[-0.84, 0.32], [-0.4, 0.62], [0.52, 0.62], [0.86, 0.36], [0.72, 0.14], [-0.68, 0.14]], wide: 0.66, top: 0.61,
    turret: { shape: 'slab', z: -0.2, r: 0.36, h: 0.27, gun: 0.74, bore: 0.044 },
  })(nation);
  model.kit.both((s) => {
    model.kit.box('paint', 0.3, 0.035, 1.2, { x: s * 0.44, y: 0.5, z: 0.08, rz: -s * 0.85 });
    model.kit.bar('trim', 'z', 0.085, 0.085, 0.34, { x: s * 0.5, y: 0.57, z: 0.42 }, 9);
  });
  return model;
};

const t26 = tankOf({
  tracks: [0.37, 1.3, 0.28, 0.17, 8, 0.07],
  hull: [[-0.6, 0.24], [-0.46, 0.34], [-0.24, 0.36], [-0.2, 0.54], [0.42, 0.54], [0.5, 0.4], [0.64, 0.36], [0.6, 0.12], [-0.52, 0.12]], wide: 0.56, top: 0.54,
  turret: { shape: 'drum', z: 0.06, r: 0.28, h: 0.25, gun: 0.44, bore: 0.03, hatches: 2 },
  // The new owners painted it over with lime.
  more: (kit, t) => { kit.box('cloud', 0.3, 0.02, 0.4, { x: 0.1, y: 0.55, z: -0.02 }); t.box('trim', 0.3, 0.16, 0.12, { y: 0.14, z: 0.32 }); },
});

const armoredCar: Maker = (nation) => {
  const kit = new Kit();
  kit.both((s) => { for (const z of [-0.5, 0.48]) wheel(kit, s * 0.36, z, 0.2, 0.14); kit.box('paint', 0.17, 0.05, 0.42, { x: s * 0.37, y: 0.43, z: -0.5 }).box('paint', 0.17, 0.05, 0.42, { x: s * 0.37, y: 0.43, z: 0.48 }); });
  kit.side('paint', [[-0.84, 0.26], [-0.8, 0.4], [-0.3, 0.6], [0.3, 0.62], [0.8, 0.42], [0.82, 0.26], [0.6, 0.18], [-0.64, 0.18]], 0.52);
  kit.box('dark', 0.3, 0.05, 0.02, { y: 0.54, z: -0.49, rx: -1.0 }).bar('dark', 'z', 0.15, 0.15, 0.09, { y: 0.46, z: 0.8 }, 11);
  kit.part('turret', 0, 0.6, -0.02, (t) => {
    t.bar('paint', 'y', 0.17, 0.26, 0.2, { y: 0.1 }, 7).box('dark', 0.24, 0.02, 0.2, { y: 0.205 });
    t.bar('steel', 'z', 0.022, 0.026, 0.5, { x: 0.04, y: 0.13, z: -0.42 }, 7).bar('steel', 'z', 0.014, 0.014, 0.28, { x: -0.07, y: 0.13, z: -0.32 }, 5);
    t.both((s) => mark(t, nation, 0.075, { x: s * 0.225, y: 0.1, z: 0, rz: -s * 1.2 })).muzzle(0.04, 0.13, -0.7);
  });
  // The aerial looks like a bedstead.
  kit.both((s) => kit.bar('steel', 'y', 0.01, 0.01, 0.34, { x: s * 0.2, y: 0.76, z: 0.42 }, 4)).box('steel', 0.42, 0.018, 0.018, { y: 0.93, z: 0.42 }).box('steel', 0.42, 0.018, 0.018, { y: 0.93, z: 0.56 });
  return { kit, rest: 0.62, height: 0 };
};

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
  soldier(kit, nation, -0.68, 0.34, -0.5, { pose: 'kneel', arms: 'none' });
  soldier(kit, nation, 0.7, 0.4, 0.5, { pose: 'kneel', arms: 'none' });
  kit.muzzles.length = 0;
  kit.box('wood', 0.24, 0.13, 0.16, { x: 0.08, y: 0.065, z: 0.72, ry: 0.4 });
  for (const x of [0, 0.07, 0.14]) kit.bar('brass', 'y', 0.012, 0.03, 0.17, { x, y: 0.2, z: 0.72 }, 6);
  return { kit, rest: 0.55, height: 0 };
}

/** Three shells beside a gun. */
const shells = (kit: Kit, x: number, z: number): Kit => {
  kit.box('wood', 0.24, 0.13, 0.16, { x, y: 0.065, z });
  for (const i of [-1, 0, 1]) kit.bar('brass', 'y', 0.012, 0.03, 0.17, { x: x + i * 0.07, y: 0.2, z }, 6);
  return kit;
};
/** People who serve a gun do not fire themselves. */
const crew = (kit: Kit, nation: Nation, spots: [x: number, z: number, turn: number][]): void => {
  const own = [...kit.muzzles];
  for (const [x, z, turn] of spots) soldier(kit, nation, x, z, turn, { pose: 'kneel', arms: 'none' });
  kit.muzzles.splice(0, Infinity, ...own);
};

const mortar: Maker = (nation) => {
  const kit = new Kit();
  kit.bar('dark', 'y', 0.24, 0.26, 0.04, { y: 0.02, z: 0.12 }, 10);
  kit.part('gun', 0, 0.08, 0.12, (g) => g.bar('steel', 'z', 0.07, 0.075, 0.86, { z: -0.42 }, 10).bar('trim', 'z', 0.09, 0.09, 0.05, { z: -0.52 }, 10).ball('dark', 0.09, { z: 0.02 }, 7).muzzle(0, 0, -0.9));
  kit.both((s) => kit.bar('steel', 'y', 0.018, 0.022, 0.52, { x: s * 0.13, y: 0.25, z: -0.24, rz: s * 0.48 }, 5));
  crew(kit, nation, [[-0.46, 0.2, -0.9], [0.5, 0.06, 0.9]]);
  for (let i = 0; i < 4; i++) kit.body('trim', [[-0.13, 0.01], [-0.04, 0.05], [0.04, 0.045], [0.14, 0.02]], { x: 0.3 + (i % 2) * 0.13, y: 0.06, z: 0.52 + Math.floor(i / 2) * 0.13, ry: 0.4 }, 7);
  return { kit, rest: 0.5, height: 0, lift: 1.05 };
};

/** Two long barrels that point at the sky. */
const flak: Maker = (nation) => {
  const kit = new Kit();
  for (const turn of [0.78, -0.78]) kit.box('paint', 0.13, 0.08, 1.5, { y: 0.06, z: 0, ry: turn });
  kit.bar('paint', 'y', 0.2, 0.32, 0.22, { y: 0.2 }, 10);
  kit.part('gun', 0, 0.46, 0.05, (g) => {
    g.box('trim', 0.42, 0.22, 0.34, { z: 0.06 }).both((s) => g.bar('steel', 'z', 0.03, 0.042, 0.94, { x: s * 0.12, z: -0.56 }, 8).bar('steel', 'z', 0.05, 0.036, 0.1, { x: s * 0.12, z: -1.04 }, 8).box('brass', 0.07, 0.17, 0.1, { x: s * 0.12, y: 0.17, z: 0.04 }).muzzle(s * 0.12, 0, -1.12));
  });
  kit.both((s) => kit.plate('paint', [[s * 0.1, -0.2], [s * 0.4, -0.16], [s * 0.42, 0.2], [s * 0.1, 0.22]], 0.03, { y: 0.44, z: -0.18, rx: -1.35 }));
  crew(kit, nation, [[-0.56, 0.42, 0.2], [0.58, 0.36, -0.2]]);
  return { kit, rest: 0.5, height: 0, lift: 0.75 };
};

/** Low behind its shield, with a long thin barrel. */
const antiTank: Maker = (nation) => {
  const kit = new Kit();
  kit.both((s) => { wheel(kit, s * 0.38, -0.02, 0.21, 0.1); kit.box('paint', 0.07, 0.07, 0.98, { x: s * 0.26, y: 0.13, z: 0.48, ry: s * 0.36, rx: 0.1 }).box('dark', 0.15, 0.13, 0.04, { x: s * 0.43, y: 0.07, z: 0.92, ry: s * 0.36 }); });
  kit.side('paint', [[-0.02, 0.1], [0.12, 0.52], [0.15, 0.52], [0.02, 0.1]], 0.9, { z: -0.26 }).box('paint', 0.5, 0.08, 0.12, { y: 0.22, z: -0.02 });
  kit.part('gun', 0, 0.35, -0.06, (g) => g.bar('steel', 'z', 0.03, 0.05, 1.1, { z: -0.6 }, 8).bar('steel', 'z', 0.055, 0.055, 0.09, { z: -1.14 }, 8).box('trim', 0.15, 0.15, 0.24, { z: 0.08 }).muzzle(0, 0, -1.22));
  crew(kit, nation, [[-0.2, 0.44, 0.0], [0.6, 0.5, 0.35]]);
  shells(kit, -0.6, 0.42);
  return { kit, rest: 0.55, height: 0, lift: 0.04 };
};

/** Made against aircraft, feared by tanks: a very long barrel on a cross. */
const eightyEight: Maker = (nation) => {
  const kit = new Kit();
  kit.box('paint', 0.17, 0.1, 1.86, { y: 0.07 }).box('paint', 1.36, 0.09, 0.15, { y: 0.07, z: 0.08 });
  kit.both((s) => kit.bar('dark', 'y', 0.09, 0.11, 0.05, { x: s * 0.66, y: 0.03, z: 0.08 }, 9)).bar('paint', 'y', 0.17, 0.27, 0.32, { y: 0.26, z: 0.08 }, 9);
  kit.plate('paint', [[-0.46, -0.28], [0.46, -0.28], [0.5, 0.1], [0.34, 0.34], [-0.34, 0.34], [-0.5, 0.1]], 0.04, { y: 0.6, z: -0.2, rx: -1.3 });
  kit.part('gun', 0, 0.56, 0.06, (g) => g.bar('steel', 'z', 0.044, 0.07, 1.36, { z: -0.74 }, 9).bar('steel', 'z', 0.066, 0.066, 0.05, { z: -1.4 }, 9).bar('paint', 'z', 0.07, 0.07, 0.62, { y: 0.12, z: -0.24 }, 8).box('trim', 0.2, 0.22, 0.34, { z: 0.14 }).muzzle(0, 0, -1.46));
  crew(kit, nation, [[0.46, 0.44, -0.3], [-0.5, 0.5, 0.4]]);
  shells(kit, 0.12, 0.76);
  return { kit, rest: 0.55, height: 0, lift: 0.12 };
};

/** Rails for sixteen rockets on the back of a lorry. */
const katyusha: Maker = (nation) => {
  const kit = new Kit();
  kit.both((s) => { for (const z of [-0.56, 0.24, 0.6]) wheel(kit, s * 0.33, z, 0.17, 0.12); kit.box('trim', 0.18, 0.04, 0.44, { x: s * 0.34, y: 0.38, z: -0.56 }); });
  kit.box('dark', 0.36, 0.08, 1.6, { y: 0.26 }).box('paint', 0.42, 0.24, 0.36, { y: 0.4, z: -0.68 }).box('paint', 0.62, 0.46, 0.38, { y: 0.56, z: -0.32 }).box('glass', 0.5, 0.17, 0.02, { y: 0.66, z: -0.52 }).box('dark', 0.34, 0.16, 0.02, { y: 0.4, z: -0.87 });
  kit.box('wood', 0.62, 0.05, 0.94, { y: 0.35, z: 0.4 });
  kit.part('gun', 0, 0.5, 0.72, (g) => {
    for (let i = 0; i < 5; i++) g.box('steel', 0.03, 0.05, 1.3, { x: (i - 2) * 0.14, z: -0.55 }).body('trim', [[-0.32, 0.005], [-0.2, 0.05], [0.2, 0.045], [0.26, 0.03]], { x: (i - 2) * 0.14, y: 0.07, z: -0.72 }, 7).muzzle((i - 2) * 0.14, 0.07, -1.2);
    g.box('steel', 0.62, 0.03, 0.05, { y: -0.03, z: -0.2 }).box('steel', 0.62, 0.03, 0.05, { y: -0.03, z: -0.9 });
  });
  kit.both((s) => mark(kit, nation, 0.09, { x: s * 0.315, y: 0.52, z: -0.32, rz: (-s * PI) / 2 }));
  return { kit, rest: 0.62, height: 0, lift: 0.42 };
};

export const VEHICLES: Record<string, Maker> = {
  tank,
  'light-tank': lightTank,
  'heavy-tank': heavyTank,
  'desert-rats': crusader,
  'matilda-ii': matilda,
  'armored-car': armoredCar,
  'panzer-iii': panzerIII,
  'tiger-i': tiger,
  'm4-sherman': sherman,
  't-34': t34,
  'captured-t-26': t26,
  artillery,
  'mortar-team': mortar,
  'flak-battery': flak,
  'anti-tank-gun': antiTank,
  '88-mm-gun': eightyEight,
  'katyusha-battery': katyusha,
};
