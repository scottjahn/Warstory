/** Everything that flies. */
import { Kit } from './kit';
import { mark, type Maker, type Model, type Nation } from './marks';

const { PI, sin, cos } = Math;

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
  airscrew(kit, -0.8, 0.34, 3);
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
  airscrew(kit, -0.9, 0.36, 3);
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
    airscrew(kit, -0.56, 0.24, 3, s * 0.42, -0.03);
  });
  return { kit, rest: 0.42, height: 0.62 };
}

type Point = [number, number];

interface Plane {
  /** The body from nose to tail: how wide it is at each place along it. */
  body: [z: number, radius: number][];
  /** One wing: front and back where it meets the body, front and back at the tip, and how long it is. */
  wing: { root: Point; tip: Point; span: number; up?: number; y?: number; round?: boolean };
  /** How wide the tailplane is, and how tall the fin. */
  tail: { span: number; fin: number; twin?: boolean };
  engines?: [x: number, z: number][];
  blades: number;
  canopy: { z: number; r: number; long: number };
  /** Wheels that do not fold away. */
  gear?: boolean;
  /** Where the guns are, or the nose for a bomber. */
  guns: number;
  size?: number;
  more?: (kit: Kit, nation: Nation) => void;
}

const planeOf = ({ body, wing: { root, tip, span, up = 0.06, y = -0.07, round }, tail, engines, blades, canopy, gear, guns, size = 1, more }: Plane): Maker => (nation) => {
  const kit = new Kit();
  const [nose, stern] = [Math.min(...body.map(([z]) => z)), Math.max(...body.map(([z]) => z))];
  kit.body('wing', body);
  kit.both((s) => {
    const edge: Point[] = round ? [[s * span * 0.9, tip[0] - 0.02], [s * span, (tip[0] + tip[1]) / 2], [s * span * 0.9, tip[1] + 0.02]] : [[s * span, tip[0]], [s * span, tip[1]]];
    kit.plate('wing', [[0, root[0]], ...edge, [0, root[1]]], 0.045, { y, rz: s * up });
    kit.plate('wing', [[0, stern - 0.3], [s * tail.span * 0.92, stern - 0.22], [s * tail.span, stern - 0.12], [s * tail.span * 0.92, stern - 0.06], [0, stern - 0.02]], 0.028, { y: 0.03 });
    mark(kit, nation, 0.12, { x: s * span * 0.68, y: y + 0.05 + span * 0.68 * up, z: (tip[0] + tip[1]) / 2, rz: s * up });
    const waist = body.reduce((near, ring) => (Math.abs(ring[0] - 0.36) < Math.abs(near[0] - 0.36) ? ring : near))[1];
    mark(kit, nation, 0.08, { x: s * (waist + 0.015), y: 0.02, z: 0.36, rz: (-s * PI) / 2 });
    if (tail.twin) kit.side('wing', [[stern - 0.26, -0.1], [stern - 0.2, tail.fin], [stern - 0.06, tail.fin], [stern, -0.1]], 0.03, { x: s * tail.span });
    if (guns > 0) kit.bar('dark', 'z', 0.014, 0.014, 0.16, { x: s * guns, y: y + 0.03, z: root[0] - 0.02 }, 5).muzzle(s * guns, y + 0.03, root[0] - 0.14);
    if (gear) kit.bar('wing', 'y', 0.045, 0.035, 0.22, { x: s * 0.3, y: y - 0.14, z: root[0] + 0.1 }, 7).ball('wing', 0.075, { x: s * 0.3, y: y - 0.25, z: root[0] + 0.1, sz: 1.7, sx: 0.7 }, 7).bar('dark', 'x', 0.06, 0.06, 0.05, { x: s * 0.3, y: y - 0.29, z: root[0] + 0.08 }, 9);
  });
  if (guns === 0) kit.muzzle(0, -0.1, 0);
  if (!tail.twin) kit.side('wing', [[stern - 0.36, 0.03], [stern - 0.18, tail.fin], [stern - 0.05, tail.fin], [stern, 0.02]], 0.03);
  kit.ball('glass', canopy.r, { y: body.reduce((near, ring) => (Math.abs(ring[0] - canopy.z) < Math.abs(near[0] - canopy.z) ? ring : near))[1] * 0.92, z: canopy.z, sz: canopy.long }, 9);
  if (engines) for (const [x, z] of engines) kit.both((s) => {
    kit.body('wing', [[z - 0.2, 0.075], [z - 0.12, 0.1], [z + 0.12, 0.085], [z + 0.34, 0.02]], { x: s * x, y: y + 0.02 + x * up }, 8);
    airscrew(kit, z - 0.23, 0.2, blades, s * x, y + 0.02 + x * up);
  });
  else {
    kit.body('trim', [[nose - 0.12, 0], [nose - 0.07, 0.05], [nose + 0.01, 0.075]], {}, 8);
    airscrew(kit, nose - 0.06, 0.34, blades);
  }
  more?.(kit, nation);
  if (size !== 1) shrink(kit, size);
  return { kit, rest: 0.42, height: 0.62 };
};

function airscrew(kit: Kit, z: number, radius: number, blades: number, x = 0, y = 0): void {
  kit.part('propeller', x, y, z, (p) => {
    for (let i = 0; i < blades; i++) { const a = (i * 2 * PI) / blades; p.box('dark', 0.055, radius, 0.02, { y: (cos(a) * radius) / 2, x: (-sin(a) * radius) / 2, rz: a }); }
  });
}
/** Large aircraft are built at the scale of the small ones, and then have to fit the same base. */
function shrink(kit: Kit, size: number): void {
  for (const { geometry } of kit.shapes) geometry.scale(size, size, size);
  for (const muzzle of kit.muzzles) muzzle.multiplyScalar(size);
  for (const part of kit.moving) { part.pivot.multiplyScalar(size); shrink(part.kit, size); }
}

/** Four engines and two fins. */
const lancaster = planeOf({
  body: [[-1.02, 0.09], [-0.92, 0.14], [-0.5, 0.155], [0.2, 0.15], [0.8, 0.09], [1.14, 0.06]],
  wing: { root: [-0.42, 0.06], tip: [-0.2, -0.04], span: 1.42, up: 0.07, y: -0.02 },
  tail: { span: 0.44, fin: 0.2, twin: true }, engines: [[0.42, -0.42], [0.82, -0.36]], blades: 3, canopy: { z: -0.6, r: 0.1, long: 1.9 }, guns: 0, size: 0.94,
  more: (kit) => kit.ball('glass', 0.11, { z: -1.02 }).ball('glass', 0.075, { z: 1.14 }).ball('glass', 0.075, { y: 0.15, z: 0.22 }).bar('dark', 'z', 0.012, 0.012, 0.16, { z: 1.24 }, 4),
});

const fortress = planeOf({
  body: [[-0.98, 0.07], [-0.86, 0.13], [-0.4, 0.16], [0.2, 0.14], [0.7, 0.09], [1.12, 0.05]],
  wing: { root: [-0.42, 0.1], tip: [-0.12, 0.02], span: 1.44, up: 0.06, y: -0.05 },
  tail: { span: 0.5, fin: 0.5 }, engines: [[0.44, -0.42], [0.84, -0.33]], blades: 3, canopy: { z: -0.5, r: 0.1, long: 1.8 }, guns: 0, size: 0.94,
  // A fin that begins halfway along the body, and guns wherever there was room.
  more: (kit) => kit.side('wing', [[0.24, 0.1], [0.66, 0.2], [0.84, 0.46], [1.0, 0.04]], 0.03).ball('glass', 0.095, { z: -0.98 }).ball('steel', 0.085, { y: 0.16, z: -0.26 }).ball('steel', 0.09, { y: -0.17, z: 0.12 }).both((s) => kit.bar('dark', 'z', 0.012, 0.012, 0.22, { x: s * 0.035, y: 0.2, z: -0.38 }, 4)),
});

/** Bent wings, wheels in spats, and a bomb under the middle. */
const stuka: Maker = (nation) => {
  const kit = new Kit();
  kit.body('wing', [[-0.8, 0.1], [-0.7, 0.14], [-0.3, 0.15], [0.1, 0.13], [0.5, 0.08], [0.9, 0.03]]).body('trim', [[-0.92, 0], [-0.86, 0.05], [-0.79, 0.09]], {}, 8);
  kit.both((s) => {
    // Down to the wheels, then up again.
    kit.plate('wing', [[0, -0.3], [s * 0.36, -0.28], [s * 0.36, 0.12], [0, 0.14]], 0.05, { y: -0.04, rz: -s * 0.42 });
    kit.plate('wing', [[0, -0.28], [s * 0.7, -0.2], [s * 0.74, 0.0], [0, 0.12]], 0.045, { x: s * 0.33, y: -0.19, rz: s * 0.2 });
    mark(kit, nation, 0.12, { x: s * 0.76, y: -0.045, z: -0.08, rz: s * 0.2 });
    mark(kit, nation, 0.08, { x: s * 0.125, y: 0.02, z: 0.34, rz: (-s * PI) / 2 });
    kit.bar('wing', 'y', 0.05, 0.045, 0.2, { x: s * 0.34, y: -0.27, z: -0.12 }, 7).ball('wing', 0.085, { x: s * 0.34, y: -0.37, z: -0.12, sz: 1.7, sx: 0.75 }, 7).bar('dark', 'x', 0.06, 0.06, 0.05, { x: s * 0.34, y: -0.42, z: -0.14 }, 9);
    kit.plate('wing', [[0, 0.62], [s * 0.36, 0.64], [s * 0.36, 0.8], [0, 0.84]], 0.03, { y: 0.03 }).bar('dark', 'z', 0.013, 0.013, 0.14, { x: s * 0.6, y: -0.1, z: -0.3 }, 5).muzzle(s * 0.6, -0.1, -0.4);
  });
  kit.side('wing', [[0.6, 0.04], [0.7, 0.3], [0.84, 0.3], [0.9, 0.02]], 0.035).ball('glass', 0.1, { y: 0.13, z: 0.02, sz: 3.0 });
  kit.body('dark', [[-0.42, 0.01], [-0.32, 0.065], [-0.12, 0.065], [0.04, 0.02]], { y: -0.22 }, 8);
  airscrew(kit, -0.85, 0.34, 3);
  return { kit, rest: 0.42, height: 0.66 };
};

/** Square wing tips, a scoop under the belly and a clear view all round. */
const mustang = planeOf({
  body: [[-0.86, 0.085], [-0.74, 0.12], [-0.3, 0.14], [0.1, 0.135], [0.5, 0.085], [0.92, 0.03]],
  wing: { root: [-0.34, 0.14], tip: [-0.2, 0.02], span: 1.02 },
  tail: { span: 0.38, fin: 0.3 }, blades: 4, canopy: { z: 0.0, r: 0.105, long: 1.7 }, guns: 0.42,
  more: (kit) => kit.body('wing', [[-0.02, 0.05], [0.12, 0.09], [0.4, 0.06], [0.52, 0.01]], { y: -0.13 }, 8).both((s) => { for (const i of [0, 1, 2]) kit.box(i % 2 ? 'black' : 'white', 0.05, 0.01, 0.4, { x: s * (0.22 + i * 0.05), y: -0.012, z: -0.1 }); }),
});

const zero = planeOf({
  body: [[-0.74, 0.13], [-0.66, 0.165], [-0.3, 0.165], [0.1, 0.135], [0.5, 0.075], [0.96, 0.015]],
  wing: { root: [-0.34, 0.12], tip: [-0.2, -0.02], span: 1.08, round: true },
  tail: { span: 0.38, fin: 0.28 }, blades: 3, canopy: { z: 0.0, r: 0.1, long: 2.6 }, guns: 0.36,
  more: (kit) => kit.body('dark', [[-0.76, 0.1], [-0.62, 0.17], [-0.52, 0.168]], {}, 10).body('wing', [[-0.32, 0.01], [-0.2, 0.06], [0.1, 0.06], [0.24, 0.01]], { y: -0.2 }, 8),
});

/** Three men under one long canopy, and a torpedo. */
const kate = planeOf({
  body: [[-0.74, 0.12], [-0.66, 0.15], [-0.3, 0.15], [0.2, 0.13], [0.6, 0.08], [1.02, 0.025]],
  wing: { root: [-0.36, 0.16], tip: [-0.18, 0.0], span: 1.24, round: true },
  tail: { span: 0.44, fin: 0.28 }, blades: 3, canopy: { z: 0.02, r: 0.1, long: 3.6 }, guns: 0, size: 0.94,
  more: (kit) => kit.body('dark', [[-0.76, 0.1], [-0.62, 0.155], [-0.54, 0.153]], {}, 10).body('steel', [[-0.6, 0.02], [-0.54, 0.06], [0.3, 0.06], [0.44, 0.02]], { y: -0.22 }, 8).box('dark', 0.14, 0.02, 0.05, { y: -0.22, z: 0.42 }),
});

/** Short and round as a barrel. */
const brewster = planeOf({
  body: [[-0.66, 0.16], [-0.56, 0.21], [-0.2, 0.215], [0.16, 0.18], [0.5, 0.1], [0.74, 0.04]],
  wing: { root: [-0.32, 0.12], tip: [-0.2, 0.0], span: 0.94, y: -0.03, round: true },
  tail: { span: 0.36, fin: 0.32 }, blades: 3, canopy: { z: 0.04, r: 0.12, long: 2.2 }, guns: 0.34,
  more: (kit) => kit.body('dark', [[-0.68, 0.12], [-0.56, 0.216], [-0.48, 0.214]], {}, 10),
});

/** Two wings of wood and cloth, held together by wires. */
const biplane = planeOf({
  body: [[-0.6, 0.06], [-0.5, 0.11], [-0.1, 0.12], [0.3, 0.09], [0.86, 0.03]],
  wing: { root: [-0.36, 0.0], tip: [-0.34, -0.04], span: 0.98, y: -0.12, up: 0.03, round: true },
  tail: { span: 0.36, fin: 0.24 }, blades: 2, canopy: { z: 0.02, r: 0.05, long: 1.2 }, gear: true, guns: 0,
  more: (kit) => {
    kit.both((s) => {
      kit.plate('wing', [[0, -0.46], [s * 0.94, -0.44], [s * 1.02, -0.28], [s * 0.94, -0.12], [0, -0.1]], 0.04, { y: 0.26, rz: s * 0.02 });
      for (const z of [-0.36, -0.14]) kit.bar('wood', 'y', 0.012, 0.012, 0.36, { x: s * 0.66, y: 0.1, z }, 5).bar('wood', 'y', 0.012, 0.012, 0.2, { x: s * 0.12, y: 0.17, z }, 5);
    });
    for (const z of [0.0, 0.26]) kit.ball('skin', 0.06, { y: 0.15, z }, 7).dome('wood', 0.065, { y: 0.16, z }, 7);
  },
});

export const AIRCRAFT: Record<string, Maker> = {
  air: fighter,
  'spitfire-squadron': spitfire,
  'medium-bomber': bomber,
  'lancaster-bomber': lancaster,
  stuka,
  'p-51-mustang': mustang,
  'b-17-flying-fortress': fortress,
  'night-witches': biplane,
  'a6m-zero': zero,
  'kate-torpedo-bomber': kate,
  'brewster-squadron': brewster,
};
