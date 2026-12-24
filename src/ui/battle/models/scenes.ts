/** What is seen when an operation is played or a Directive is used. What it does to anybody comes after it, as events. */
import { AdditiveBlending, MeshBasicMaterial, Vector3 } from 'three';
import type { TargetId } from '../../../engine';
import { SCENES, type SceneName } from '../../../game/staging';
import { travel } from './attacks';
import { clamp, max, min, over, spin, yawOf, type Piece, type World } from './world';

const { PI, abs, sin } = Math;

interface Scene {
  w: World;
  /** The side that plays the card is the one at the bottom of the screen. */
  mine: boolean;
  /** Who is reached, or an empty list, and the one chosen or first. */
  all: TargetId[];
  target: Vector3;
  piece: Piece | undefined;
  /** How long until it takes effect. */
  strike: number;
  size: number;
  /** The middle of the side that plays the card, and of the other one. */
  home: Vector3;
  foe: Vector3;
  /** -1 up the screen, 1 down: away from the side that plays the card. */
  ahead: 1 | -1;
}
type Show = (scene: Scene) => void;

const at = (v: Vector3, x: number, y: number, z: number) => v.clone().add(new Vector3(x, y, z));
/** The places of everybody reached. */
const placesOf = ({ w, all }: Scene): Vector3[] => all.flatMap((id) => w.targetAt(id) ?? []);

/** Drives in from the side along the edge of its own row, waits until the card takes effect and drives on. */
const delivery = (key: string, scale: number, kind: 'dust' | 'spray' = 'dust'): Show => ({ w, mine, strike, size, home, ahead }) => {
  const lane = at(home, 0, 0, -ahead * size * 0.35);
  const x = w.edge.x + 2 * size;
  let puffed = 0;
  travel(w, w.invite(key, mine, size * scale), [at(lane, -x, 0, 0), lane, lane, at(lane, x, 0, 0)], [0, strike * 0.88, strike * 1.12, strike * 1.9], {
    each: (ms, spot) => {
      if (ms - puffed < 90 || (ms > strike * 0.8 && ms < strike * 1.2)) return;
      puffed = ms;
      w.effects.puff(at(spot, 0, 3, 0), size * 0.45, kind, 5);
    },
  });
};

/** Unit after unit jumps up and the flags come out. */
const rally = ({ w, mine, strike, size }: Scene, flag: string): void => {
  w.units(mine).forEach((piece, i) => {
    const begin = strike * 0.15 + i * 60;
    w.move(piece, strike * 0.8, (ms) => { piece.body.position.y += abs(sin((ms / (strike * 0.8)) * PI * 2)) * 0.3; }, { delay: begin });
    const pole = w.invite(flag, mine, size * 1.35);
    pole.body.position.copy(at(piece.at, -0.55 * piece.size, 0, 0.62 * piece.size));
    pole.body.visible = false;
    w.move(null, strike * 1.5, (ms) => {
      pole.body.visible = true;
      pole.body.scale.setScalar(size * 1.35 * over(ms, 0, 160) * (1 - over(ms, strike * 1.3, strike * 1.5)) + 1e-3);
      pole.body.rotation.z = sin(ms / 110) * 0.16;
    }, { delay: begin, done: () => w.dismiss(pole) });
  });
};

/** A unit rushes forward and is back in its place when the card takes effect. */
const dash = (forward: number, sideways: number): Show => ({ w, piece, strike, ahead, size }) => {
  if (!piece) return;
  w.move(piece, strike * 1.2, (ms) => {
    const k = ms / (strike * 1.2);
    piece.body.position.add(new Vector3(sin(k * 2 * PI) * sideways, abs(sin(ms / 50)) * (piece.unit.type === 'infantry' ? 0.12 : 0.03), ahead * sin(k * PI) * forward));
    piece.body.rotation.x += 0.12 * sin(k * 2 * PI);
  });
  for (let i = 0; i < 6; i++) w.later((i * strike) / 6, () => w.effects.puff(at(piece.at, sin((i / 6) * 2 * PI) * sideways * size, 3, ahead * sin((i / 6) * PI) * forward * size - ahead * size * 0.5), size * 0.55, piece.unit.type === 'naval' ? 'spray' : 'dust', 7));
};

/** Aircraft in a line over a place. They are above it when the card takes effect. */
function flyOver({ w, mine, strike, size, ahead }: Scene, key: string, over: Vector3, { scale = 1.4, high = 2.4, lean = 0.34, late = 0, offset = 0, lead = 0 } = {}) {
  const way = new Vector3(over.x < 0 ? -lean : lean, 0, ahead).normalize();
  const far = max(w.edge.z * 1.5, 8 * size) + 2 * size;
  const plane = w.invite(key, mine, size * scale);
  const above = at(over, offset, high * size, 0).setY(high * size);
  const speed = far / strike;
  const spot = (ms: number) => above.clone().addScaledVector(way, (ms - strike - late + lead) * speed);
  plane.body.rotation.y = yawOf(way);
  plane.body.position.copy(spot(0));
  w.move(null, strike * 1.95 + late, (ms) => {
    plane.body.position.copy(spot(ms));
    plane.body.position.y += ms > strike ? ((ms - strike) / strike) ** 2 * size * 2 : 0;
    plane.body.rotation.z = 0.05 * sin((ms + late) / 160);
    spin(plane, ms);
  }, { done: () => w.dismiss(plane) });
  return { spot, way };
}

const dropBombs = (scene: Scene, over: Vector3, spot: (ms: number) => Vector3, high: number, count = 3): void => {
  const { w, strike, size } = scene;
  for (let i = 0; i < count; i++) {
    const early = 330 - i * 40;
    const side = i - (count - 1) / 2;
    w.later(strike - early, () => {
      const to = at(over, side * 0.35 * size, 0, -side * 0.3 * size).setY(2);
      w.effects.bomb(spot(strike - early).setY((high - 0.3) * size), to, size, early + 20 * i);
      if (side !== 0) w.effects.boom(to, size, 0.9, false, early + 40 * i);
    });
  }
};

/** Shells from behind the side that fires them. */
const barrage = ({ w, strike, size, home, ahead }: Scene, places: Vector3[], fly: number, { from = home, side = ahead, arc = 3.4, big = 1.2 } = {}): void => places.forEach((place, i) => {
  const gun = at(from, place.x * 0.4 + sin(i * 2.3) * size, 0, -side * 3 * size);
  w.effects.shell(gun, place, size, fly, { arc, size: big, delay: strike - fly });
});

const SHOWS: Record<SceneName, Show> = {
  'air-strike': (scene) => {
    const { spot } = flyOver(scene, 'medium-bomber', scene.target, { scale: 1.75, high: 2.7, lead: 130 });
    dropBombs(scene, scene.target, spot, 2.7);
  },
  'strafing-run': (scene) => {
    const { w, strike, size, target } = scene;
    const { spot, way } = flyOver(scene, 'air', target, { scale: 1.3, high: 1.7, lead: 90 });
    for (let i = 0; i < 12; i++) w.later(strike * 0.58 + i * strike * 0.034, () => {
      // The shots walk along the ground up to the target.
      const place = target.clone().setY(2).addScaledVector(way, -(11 - i) * 0.24 * size).add(new Vector3((i % 2 ? 0.14 : -0.14) * size, 0, 0));
      w.effects.tracer(spot(strike * 0.58 + i * strike * 0.034).add(new Vector3((i % 2 ? 0.4 : -0.4) * size, 0, 0)), place, size * 1.2, 90);
      w.later(90, () => w.effects.puff(place, size * 0.3, 'dust', 5));
    });
  },
  'dawn-raid': (scene) => {
    const { w, mine, size, target } = scene;
    const leader = w.targetAt(scene.all.find((id) => id.startsWith('leader')) ?? (`leader${mine ? 1 : 0}` as TargetId));
    const planes = [flyOver(scene, 'a6m-zero', target, { scale: 1.1, lead: 130 }), flyOver(scene, 'a6m-zero', target, { scale: 1.1, offset: -1.7 * size, late: 90, lead: 130 })];
    dropBombs(scene, target, planes[0].spot, 2.4, 1);
    if (leader) dropBombs(scene, leader, flyOver(scene, 'a6m-zero', leader, { scale: 1.1, lean: 0.1, lead: 130 }).spot, 2.4, 1);
    w.veil(0xff9a4a, 0.5);
    w.move(null, scene.strike * 1.5, (ms) => w.veil(0xff9a4a, 0.5 * (1 - over(ms, scene.strike, scene.strike * 1.5))));
  },
  yamamoto: (scene) => {
    const { w, mine, strike, size, target, home, ahead } = scene;
    const carrier = w.units(mine).find((p) => p.model === 'carrier-akagi' || p.model === 'uss-enterprise');
    const from = carrier ? w.muzzleAt(carrier, 0, carrier.rest) : at(home, 0, size, -ahead * 4 * size);
    const above = target.clone().setY(1.7 * size);
    const way = above.clone().sub(from).setY(0);
    travel(w, w.invite('deck-plane', mine, size * 0.62), [from, above, above.clone().add(way.normalize().multiplyScalar(7 * size)).setY(4 * size)], [0, strike * 0.86, strike * 1.7], { smooth: false });
    w.effects.bomb(above, target.clone().setY(2), size * 0.8, strike * 0.16, strike * 0.84);
  },
  'their-finest-hour': (scene) => {
    const { w, size, home, strike } = scene;
    const middle = { ...scene, strike: strike * 0.8 };
    for (const [offset, late] of [[0, 0], [-1.9 * size, 130], [1.9 * size, 130]]) flyOver(middle, 'spitfire-squadron', home, { scale: 1.25, high: 2, lean: 0.12, offset, late });
    w.units(scene.mine).forEach((p, i) => w.effects.ring(at(p.at, 0, 3, 0), p.size, 'signal', 1.4, 420, strike * 0.72 + i * 30));
  },
  'artillery-barrage': (scene) => {
    const { w, strike, size, foe } = scene;
    barrage(scene, placesOf(scene), 520);
    for (let i = 0; i < 9; i++) {
      const place = at(foe, (sin(i * 2.4) * 0.9) * w.edge.x, 2, sin(i * 5.1) * 0.8 * size);
      const land = strike * (0.55 + 0.05 * i);
      w.effects.shell(at(place, 0, 3.4 * size, -scene.ahead * 2 * size), place, size, 170, { size: 0.9, delay: land - 170 });
      w.effects.boom(place, size, 0.35, false, land);
    }
  },
  'direct-hit': (scene) => {
    const { w, strike, size, target, piece } = scene;
    // Found, ranged and hit.
    for (const [i, wide] of [1.7, 1.2, 0.8].entries()) w.effects.ring(target.clone().setY(4), size, 'signal', wide, 260, i * strike * 0.2);
    barrage(scene, [target], strike * 0.5, { arc: 5, big: 2.6 });
    w.effects.boom(target, size, 3, piece?.unit.type === 'naval', strike);
    w.effects.ring(target.clone().setY(4), size, 'fire', 2.4, 420, strike);
  },
  'decisive-battle': (scene) => {
    const { w, strike, size, home, foe, ahead } = scene;
    const places = placesOf(scene);
    barrage(scene, places.filter((p) => abs(p.z - foe.z) < abs(p.z - home.z)), 480, { arc: 2.6, big: 1.4 });
    barrage(scene, places.filter((p) => abs(p.z - foe.z) >= abs(p.z - home.z)), 480, { from: foe, side: -ahead as 1 | -1, arc: 2.6, big: 1.4 });
    // Ranging shots go into the sea between the lines.
    for (let i = 0; i < 7; i++) w.effects.boom(new Vector3(sin(i * 2.7) * 0.8 * w.edge.x, 2, (home.z + foe.z) / 2 + sin(i * 4.3) * size), size, 0.7, true, strike * (0.1 + i * 0.09));
  },
  'long-lance-torpedo': ({ w, strike, size, target, home, ahead }) => {
    const from = at(home, target.x * 0.3 - home.x * 0.3, 0, -ahead * 2.6 * size);
    for (const side of [-1, 1]) w.effects.torpedo(at(from, side * 0.4 * size, 0, 0), at(target, side * 0.12 * size, 0, 0), size * 1.3, strike * (side > 0 ? 0.8 : 0.9), strike * (side > 0 ? 0.2 : 0.08));
    w.effects.boom(target, size, 1.8, true, strike);
  },
  'molotov-cocktail': ({ w, strike, size, target, home, ahead }) => {
    const from = at(home, (target.x - home.x) * 0.4, 0.8 * size, -ahead * size);
    w.effects.thrown(from, target, size, strike, { arc: 1.9, size: 0.12 });
    w.effects.thrown(from, target, size, strike, { arc: 2.0, size: 0.07, kind: 'fire', delay: 24 });
    w.effects.cloud(target.clone().setY(2), size, 'fire', 900, { count: 22, wide: 1.1, high: 0.8, delay: strike });
    w.effects.cloud(target, size, 'smoke', 1000, { count: 7, wide: 0.6, high: 1.6, delay: strike + 200 });
  },
  'devils-gardens': ({ w, mine, strike, size, target }) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 2 * PI + 0.3;
      const place = at(target, Math.cos(a) * 1.2 * size, 0, sin(a) * 1.05 * size).setY(0.12 * size);
      const bomb = w.invite('mine', mine, size * 1.5);
      bomb.body.position.copy(place);
      bomb.body.scale.setScalar(1e-3);
      const goes = strike + (i - 3) * 45;
      w.move(null, goes - i * 40, (ms) => bomb.body.scale.setScalar(size * 1.5 * over(ms, 0, 130) * (1 + 0.15 * sin(ms / 60)) + 1e-3), { delay: i * 40, done: () => w.dismiss(bomb) });
      w.effects.boom(place, size, 0.55, false, goes);
    }
  },
  'smoke-screen': (scene) => {
    const { w, strike, size, home } = scene;
    for (const place of placesOf(scene)) for (let i = 0; i < 2; i++) {
      const to = at(place, (i - 0.5) * size, 0, 0.3 * size).setY(3);
      w.effects.thrown(at(home, place.x * 0.4, 0.6 * size, 0), to, size, strike * 0.6, { arc: 1.8, size: 0.09, delay: i * 60 });
      w.effects.cloud(to, size * 1.25, 'haze', 1500, { count: 15, wide: 1.1, high: 0.9, delay: strike * 0.62 });
    }
  },
  'deep-winter': ({ w, strike, size, foe }) => {
    w.effects.shower(foe, size, 'snow', strike * 1.2, { count: 130, wide: w.edge.x / size, high: 3.6, size: 0.075, slant: 1.6 });
    w.effects.cloud(foe.clone().setY(3), size, 'snow', 1200, { count: 22, wide: (1.6 * w.edge.x) / size, high: 0.4, delay: strike * 0.5 });
    w.move(null, strike * 1.8, (ms) => w.veil(0xffffff, 0.7 * over(ms, 0, strike * 0.6) * (1 - over(ms, strike * 1.1, strike * 1.8))));
  },
  mannerheim: ({ w, strike, size, target }) => {
    w.effects.shower(target.clone().setY(0), size, 'snow', strike * 1.3, { count: 44, wide: 1.2, high: 3, size: 0.07, slant: 0.9 });
    w.effects.cloud(target.clone().setY(3), size, 'snow', 900, { count: 14, wide: 1.2, high: 0.6, delay: strike * 0.5 });
  },
  'motti-tactics': ({ w, mine, strike, size, target }) => {
    for (const side of [-1, 1]) {
      const near = at(target, side * 1.75 * size, 0, 0.1 * size).setY(0);
      const far = at(target, side * (w.edge.x + 2 * size), 0, 0.8 * size).setY(0);
      travel(w, w.invite('ski-patrol', mine, size * 0.85), [far, near, near, far], [0, strike * 0.62, strike * 1.05, strike * 1.9]);
      for (let i = 0; i < 6; i++) w.later(strike * (0.62 + i * 0.06), () => {
        const from = at(near, side * -0.3 * size, 0.5 * size, 0);
        w.effects.flash(from, new Vector3(-side, 0, 0), size, 0.45);
        w.effects.tracer(from, target, size, 90);
      });
    }
    w.effects.shower(target.clone().setY(0), size, 'snow', strike, { count: 26, wide: 1.8, high: 2.8, slant: 0.6 });
  },
  'night-action': ({ w, strike, size, target, piece }) => {
    w.move(null, strike * 2, (ms) => w.veil(0x0a1430, over(ms, 0, strike * 0.35) * (1 - over(ms, strike * 1.3, strike * 2))));
    // A star shell hangs over the enemy while the unit slips away in the dark.
    w.effects.thrown(at(target, 0, 0.5 * size, 0), at(target, 1.4 * size, 2.6 * size, 0), size, strike * 0.5, { arc: 0.4, size: 0.12, kind: 'signal', delay: strike * 0.2 });
    w.effects.shower(at(target, 1.4 * size, 0, 0), size, 'sparks', strike, { count: 14, wide: 0.4, high: 3, size: 0.04, delay: strike * 0.7 });
    if (piece) w.effects.cloud(piece.at.clone().setY(3), size, 'smoke', 800, { count: 12, delay: strike * 0.6 });
  },
  'operation-bagration': (scene) => {
    const { w, strike, size, home, foe } = scene;
    for (let wave = 0; wave < 3; wave++) for (let i = 0; i < 5; i++) {
      const place = new Vector3(((i - 2) / 2.4) * w.edge.x + sin(i * 7 + wave) * 0.4 * size, 2, home.z + (foe.z - home.z) * (0.42 + wave * 0.24));
      w.effects.boom(place, size, 0.5, false, strike * (0.1 + wave * 0.24) + i * 22);
    }
    rally(scene, 'flag');
  },
  ura: (scene) => rally(scene, 'flag'),
  'forced-march': dash(0.9, 0),
  'relentless-advance': dash(1.5, 0),
  rommel: dash(0.9, 0.9),
  fortify: ({ w, strike, size, target, piece, ahead, mine }) => {
    const front = piece?.at ?? target;
    for (let i = 0; i < 14; i++) {
      const a = ((i % 7) / 6 - 0.5) * 1.9;
      const to = at(front, sin(a) * 1.05 * size, (i > 6 ? 0.3 : 0.14) * size, ahead * Math.cos(a) * 1.05 * size);
      w.effects.thrown(at(front, (i % 2 ? 2.6 : -2.6) * size, 0.2 * size, -ahead * size), to, size, strike * 0.42, { arc: 1.3, size: 0.12, kind: 'dust', delay: i * strike * 0.038 });
    }
    w.later(strike * 0.96, () => w.effects.puff(at(front, 0, 4, (mine ? -1 : 1) * 0.8 * size), size, 'dust', 14));
  },
  churchill: ({ w, mine, strike, size, target, home }) => {
    for (const side of [-1, 1]) {
      const beam = w.invite('beam', mine, size);
      const light = new MeshBasicMaterial({ color: 0xfff6cf, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
      for (const mesh of beam.meshes) Object.assign(mesh, { material: light, castShadow: false, receiveShadow: false });
      for (const line of beam.lines) line.visible = false;
      const foot = at(home, side * w.edge.x * 0.92, 0, (mine ? 1 : -1) * size);
      const spread = Math.atan2(target.x - foot.x, 3 * size);
      beam.body.position.copy(foot);
      w.move(null, strike * 2, (ms) => {
        const k = over(ms, 0, strike * 0.9);
        beam.body.rotation.z = -spread * k + (1 - k) * side * 0.7 + 0.05 * sin(ms / 170);
        light.opacity = 0.42 * over(ms, 0, 140) * (1 - over(ms, strike * 1.5, strike * 2));
      }, { done: () => { w.dismiss(beam); light.dispose(); } });
    }
    w.move(null, strike * 2, (ms) => w.veil(0x0a1430, 0.45 * over(ms, 0, strike * 0.4) * (1 - over(ms, strike * 1.4, strike * 2))));
    w.effects.ring(target.clone().setY(4), size, 'signal', 1.3, 380, strike * 0.85);
  },
  'field-repairs': ({ w, strike, size, target, piece }) => {
    for (let i = 0; i < 5; i++) {
      const place = at(target, sin(i * 2.2) * 0.4 * size, 0.1 * size, 0.35 * size);
      w.effects.flash(place, new Vector3(0, 1, 0), size, 0.6, i * strike * 0.19);
      w.effects.shower(place.setY(0.2 * size), size, 'sparks', 380, { count: 9, wide: 0.45, high: 1.1, size: 0.05, delay: i * strike * 0.19 });
    }
    if (piece) w.move(piece, strike, (ms) => { piece.body.rotation.z += sin(ms / 26) * 0.03; });
  },
  'reserve-crate': ({ w, mine, strike, size, target }) => {
    const crate = w.invite('chute', mine, size * 1.05);
    const to = at(target, 0.55 * size, 0, 0.5 * size).setY(0.12 * size);
    w.move(null, strike * 1.35, (ms) => {
      const k = clamp(ms / (strike * 0.94));
      crate.body.position.copy(at(to, sin(ms / 260) * 0.3 * size * (1 - k), (1 - k) * 5 * size, 0));
      crate.body.rotation.z = sin(ms / 260 + 1) * 0.16 * (1 - k);
      crate.body.scale.setScalar(size * 1.05 * (1 - over(ms, strike * 1.1, strike * 1.35)) + 1e-3);
    }, { done: () => w.dismiss(crate) });
    w.later(strike * 0.94, () => w.effects.puff(at(to, 0, 3, 0), size * 0.7, 'dust', 9));
  },
  requisition: delivery('lorry-crates', 1.05),
  roosevelt: delivery('liberty-ship', 1.05, 'spray'),
  zhukov: delivery('lorry-men', 1.05),
  'captured-fuel': ({ w, mine, strike, size, home, foe, ahead }) => {
    // It was theirs a moment ago.
    const x = -0.5 * w.edge.x;
    travel(w, w.invite('lorry-drums', mine, size * 1.05), [at(foe, x - size, 0, ahead * 2 * size), at(home, 0, 0, 0.3 * ahead * size), at(home, 0.8 * size, 0, -ahead * 5 * size)], [0, strike * 0.95, strike * 1.8]);
    for (let i = 0; i < 6; i++) w.effects.tracer(at(foe, i * size * 0.5 - size, 0.4 * size, 0), at(foe, x * 0.6, 4, -ahead * (1 + i * 0.3) * size), size, 120, strike * 0.15 + i * 70);
  },
  'war-bonds': ({ w, strike, size, home }) => {
    w.effects.shower(home, size, 'coins', strike * 1.1, { count: 60, wide: 2.4, high: 3.6, size: 0.09 });
    w.effects.ring(home.clone().setY(4), size, 'coins', 2.6, 500, strike * 0.8);
  },
  'production-line': ({ w, mine, strike, size, home, ahead }) => {
    const x = w.edge.x + 2 * size;
    const lane = at(home, 0, 0, -ahead * 0.35 * size);
    for (let i = 0; i < 4; i++) {
      travel(w, w.invite('m4-sherman', mine, size * 0.8), [at(lane, -x - i * 1.9 * size, 0, 0), at(lane, x - i * 1.9 * size + 5.7 * size, 0, 0)], [0, strike * 1.7], { smooth: false });
      w.effects.shower(at(lane, (i - 1.5) * 1.6 * size, 0, 0), size, 'sparks', 420, { count: 6, wide: 0.4, high: 1, size: 0.035, delay: i * strike * 0.2 });
    }
  },
  'siberian-reserves': ({ w, mine, strike, size, home, ahead }) => {
    const lane = at(home, 0, 0, -ahead * 0.5 * size);
    const x = w.edge.x + 2 * size;
    ['locomotive', 'wagon', 'wagon', 'wagon'].forEach((key, i) => {
      const back = i * 1.42 * size;
      const stop = 1.9 * size - back;
      let puffed = 0;
      travel(w, w.invite(key, mine, size), [at(lane, -x - back, 0, 0), at(lane, stop, 0, 0), at(lane, stop, 0, 0), at(lane, x + 6 * size - back, 0, 0)], [0, strike * 0.9, strike * 1.15, strike * 2.1], {
        each: (ms, spot) => {
          if (i > 0 || ms - puffed < 110) return;
          puffed = ms;
          w.effects.cloud(at(spot, 0.5 * size, 0.9 * size, 0), size * 0.7, 'smoke', 700, { count: 2, wide: 0.2, high: 1.2 });
        },
      });
    });
    w.effects.shower(home, size, 'snow', strike, { count: 40, wide: w.edge.x / size, high: 3, size: 0.05, slant: -0.8 });
  },
  'operation-overlord': ({ w, mine, strike, size, home, ahead }) => {
    for (const i of [-1, 0, 1]) {
      const beach = at(home, i * 2.5 * size, 0, 0);
      const sea = at(beach, i * size, 0, -ahead * 6 * size);
      let puffed = 0;
      travel(w, w.invite('landing-craft', mine, size), [sea, beach, beach, sea], [0, strike * 0.9, strike * 1.1, strike * 2], {
        delay: abs(i) * 60,
        each: (ms, spot) => {
          if (ms - puffed < 80 || ms > strike) return;
          puffed = ms;
          w.effects.puff(at(spot, 0, 3, ahead * 0.8 * size), size * 0.5, 'spray', 6);
        },
      });
    }
    // The guns of the fleet over their heads.
    for (let i = 0; i < 5; i++) w.effects.shell(at(home, (i - 2) * 1.6 * size, size, -ahead * 5 * size), at(home, (i - 2) * 1.9 * size, 2, ahead * 9 * size), size, 420, { arc: 2, size: 0.9, delay: 60 + i * 100 });
  },
  'operation-dynamo': ({ w, mine, strike, size, target, ahead }) => {
    for (const i of [-1, 0, 1]) {
      const near = at(target, i * 1.15 * size, 0, -ahead * (i === 0 ? 1.1 : 0.4) * size).setY(0);
      const sea = at(near, i * 1.6 * size, 0, -ahead * 6 * size);
      travel(w, w.invite('little-ship', mine, size * 0.72), [sea, near, near, sea], [0, strike * 0.85, strike * 1.05, strike * 1.9], { delay: abs(i) * 70, each: (ms, spot) => { if (Math.floor(ms / 90) % 2 && Math.random() < 0.25) w.effects.puff(at(spot, 0, 3, 0), size * 0.35, 'spray', 5); } });
    }
  },
  'bletchley-park': ({ w, strike, size, home, foe }) => {
    // What the enemy sends goes to somebody else as well.
    for (let i = 0; i < 9; i++) w.effects.thrown(at(foe, sin(i * 2.9) * 0.7 * w.edge.x, size * 0.5, 0), at(home, 0, 0.6 * size, 0), size, strike * 0.6, { arc: 0.8, size: 0.07, kind: 'signal', delay: i * strike * 0.045 });
    for (let i = 0; i < 3; i++) w.effects.ring(at(home, 0, 0.3 * size, 0), size, 'signal', 1 + i * 0.7, 520, strike * (0.55 + i * 0.13));
  },
};

/** Shows a scene that takes effect after `strike`, however long the scene itself is. */
export function play(w: World, name: SceneName, mine: boolean, chosen: TargetId | null, all: TargetId[], strike: number): void {
  const [home, foe] = [w.row(mine), w.row(!mine)];
  const id = chosen ?? all[0];
  const [target, piece] = [id ? w.targetAt(id) : null, id ? w.piece(id) : undefined];
  const usual = SCENES[name];
  w.later(strike - usual, () => SHOWS[name]({ w, mine, all, target: target ?? foe, piece, strike: usual, size: min(piece?.size ?? w.size, w.size * 1.2), home, foe, ahead: mine ? -1 : 1 }));
}
