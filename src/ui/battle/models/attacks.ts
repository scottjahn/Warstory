/** How each unit attacks: what it does, and what flies from it to its targets. The hits themselves are events of their own. */
import { CatmullRomCurve3, Vector3 } from 'three';
import { HITS_AFTER, type Attack } from '../../../game/staging';
import { clamp, ease, max, min, over, spin, turnTo, yawOf, type Figure, type Piece, type World } from './world';

const { PI, abs, sin, exp } = Math;
const UP = new Vector3(0, 1, 0);
/** Infantry on wheels, tracks or skis. */
export const GLIDES = new Set(['motorcycle-scout', 'panzergrenadiers', 'ski-patrol', 'sissi-rangers']);
/** What is built into the ground does not turn round. */
export const FIXED = new Set(['pavlovs-house', 'mannerheim-line', 'entrenched-infantry', 'machine-gun-nest']);

export interface Target {
  at: Vector3;
  /** A ship, so that what misses it lands in the sea. */
  wet: boolean;
}

/** Follows a line of points and is over the one with number `goal` at `hit`. */
function flight(points: Vector3[], goal: number, hit: number, home: number) {
  const path = new CatmullRomCurve3(points);
  const split = goal / (points.length - 1);
  const along = (ms: number) => clamp(ms < hit ? split * (ms / hit) ** 1.35 : split + (1 - split) * ease(((ms - hit) / home) * 0.92 + 0.08 * ((ms - hit) / home)));
  const heading = (u: number) => { const t = path.getTangent(clamp(u)); return { yaw: yawOf(t), pitch: Math.asin(max(-1, min(1, t.y))) }; };
  return {
    spot: (ms: number) => path.getPoint(along(ms)),
    pose(ms: number) {
      const u = along(ms);
      return { ...heading(u), roll: max(-1.1, min(1.1, turnTo(heading(u - 0.02).yaw, heading(u + 0.02).yaw) * 5)) };
    },
  };
}

/** The way from a unit to what it attacks. */
function towards(piece: Piece, target: Vector3) {
  const way = target.clone().sub(piece.at).setY(0);
  const ahead = way.lengthSq() > 1 ? way.clone().normalize() : new Vector3(0, 0, piece.unit.mine ? -1 : 1);
  return { way, ahead, facing: piece.rest + turnTo(piece.rest, yawOf(ahead)) };
}
type Way = ReturnType<typeof towards>;
type Act = (w: World, piece: Piece, targets: Target[], hit: number, way: Way) => void;

const charge: Act = (w, piece, [target], hit, { way, ahead, facing }) => {
  // They run up to the target, firing, stop in front of it and come back.
  const { size, body, rest, model } = piece;
  const reach = max(way.length() * 0.35, way.length() - 2.1 * size);
  const bob = GLIDES.has(model) ? 0.03 : 0.14;
  w.move(piece, hit + 720, (ms) => {
    const k = ms < hit + 180 ? over(ms, 0, hit) : 1 - over(ms, hit + 180, hit + 720);
    const running = k > 0.01 && k < 0.99 ? 1 : 0;
    body.position.addScaledVector(ahead, (reach * k) / size).setY(body.position.y + running * abs(sin(ms / 55)) * bob);
    body.rotation.y = rest + (facing - rest) * clamp(k * 5);
    body.rotation.z = running * sin(ms / 55) * bob * 0.36;
  });
  if (GLIDES.has(model)) for (let i = 0; i < 4; i++) w.later(hit * (0.15 + i * 0.2), () => w.effects.puff(piece.at.clone().addScaledVector(ahead, reach * over(hit * (0.15 + i * 0.2), 0, hit)).setY(3), size * 0.5, model.startsWith('s') ? 'snow' : 'dust', 6));
  for (let i = 0; i < 6; i++) w.later(hit * (0.45 + i * 0.1), () => {
    const from = w.muzzleAt(piece, i, facing).addScaledVector(ahead, reach * over(hit * (0.45 + i * 0.1), 0, hit));
    w.effects.flash(from, ahead, size, 0.45);
    w.effects.tracer(from, target.at, size, 90);
  });
};

/** Turns to the target and back again. Returns where it looks while it fires. */
function face(w: World, piece: Piece, hit: number, { facing, ahead }: Way, more?: (ms: number, k: number) => void, stay = 260): number {
  const { rest, body, model } = piece;
  const yaw = FIXED.has(model) ? rest : facing;
  w.move(piece, hit + stay + 380, (ms) => {
    const k = over(ms, 0, hit * 0.45) * (1 - over(ms, hit + stay, hit + stay + 380));
    body.rotation.y = rest + (yaw - rest) * k;
    more?.(ms, k);
  });
  return yaw;
}

const burst: Act = (w, piece, targets, hit, way) => {
  const shots = 10;
  const yaw = face(w, piece, hit, way, (ms) => {
    const firing = ms > hit * 0.4 && ms < hit + 60 ? 1 : 0;
    if (!FIXED.has(piece.model)) piece.body.position.addScaledVector(way.ahead, -firing * abs(sin(ms / 20)) * 0.05);
    for (const gun of piece.parts.get('gun') ?? []) gun.rotation.x = piece.lift + (piece.lift > 0.5 ? -0.45 : 0) * over(ms, 0, hit * 0.4) * (1 - over(ms, hit + 260, hit + 640));
  }, 120);
  for (let i = 0; i < shots; i++) w.later(hit * 0.42 + (i * hit * 0.56) / shots, () => {
    const from = w.muzzleAt(piece, i, yaw);
    const { at } = targets[i % targets.length];
    w.effects.flash(from, way.ahead, piece.size, 0.4);
    w.effects.tracer(from, at.clone().add(new Vector3(sin(i * 2.1) * 0.3, 0, sin(i * 3.7) * 0.2).multiplyScalar(piece.size)), piece.size, 90);
  });
};

const snipe: Act = (w, piece, targets, hit, way) => {
  const fire = hit - 90;
  const yaw = face(w, piece, hit, way, (ms) => { if (ms > fire) piece.body.position.addScaledVector(way.ahead, -0.1 * exp(-(ms - fire) / 90)); });
  // A glint of the telescope, and then one shot.
  w.later(fire * 0.55, () => w.effects.puff(w.muzzleAt(piece, 0, yaw), piece.size * 0.35, 'signal', 5));
  w.later(fire, () => targets.forEach(({ at }) => {
    const from = w.muzzleAt(piece, 0, yaw);
    w.effects.flash(from, way.ahead, piece.size, 0.6);
    w.effects.tracer(from, at, piece.size * 1.5, 90);
  }));
};

const toss: Act = (w, piece, targets, hit, way) => {
  const fly = hit * 0.62;
  const from = hit - fly;
  face(w, piece, hit, way, (ms) => { piece.body.position.addScaledVector(way.ahead, 0.45 * over(ms, 0, from) * (1 - over(ms, hit, hit + 400))).setY(piece.body.position.y + 0.16 * sin(PI * clamp(ms / from))); });
  w.later(from, () => targets.forEach(({ at }) => w.effects.thrown(piece.at.clone().addScaledVector(way.ahead, 0.4 * piece.size).setY(0.9 * piece.size), at, piece.size, fly, { arc: 1.7, size: 0.15 })));
};

/** Straight at the target, or in an arc. */
const gunfire = (fly: number, arc: number, raise: number): Act => (w, piece, targets, hit, way) => {
  const { body, parts, size, at, lift, unit } = piece;
  const fire = hit - fly;
  const kickBack = unit.type === 'tank' ? 0.17 : 0.12;
  face(w, piece, hit, way, (ms, k) => {
    const kick = ms > fire ? exp(-(ms - fire) / 110) : 0;
    body.position.addScaledVector(way.ahead, -kick * kickBack);
    body.rotation.x += kick * 0.095;
    for (const gun of parts.get('gun') ?? []) gun.rotation.x = lift + (raise - lift) * k;
  });
  w.later(fire, () => {
    const from = w.muzzleAt(piece, 0, way.facing);
    const out = way.ahead.clone().setY(arc * 0.4).normalize();
    w.effects.flash(from, out, size, 1.25);
    for (const target of targets) w.effects.shell(from, target.at, size, fly, { arc, size: 1.2 });
    w.effects.puff(at.clone().setY(3), size * 0.8, 'dust', 7);
  });
};

const mortar: Act = (w, piece, targets, hit, way) => {
  const fire = hit * 0.24;
  face(w, piece, hit, way, (ms) => { if (ms > fire) piece.body.position.y -= 0.08 * exp(-(ms - fire) / 90); });
  w.later(fire, () => {
    const from = w.muzzleAt(piece, 0, way.facing);
    w.effects.flash(from, UP, piece.size, 1);
    for (const target of targets) w.effects.shell(from, target.at, piece.size, hit - fire, { arc: 4.2, size: 1 });
  });
};

const rockets: Act = (w, piece, targets, hit, way) => {
  const [fly, first] = [420, hit * 0.24];
  const count = max(10, targets.length * 2);
  const gap = (hit - fly - first) / count;
  face(w, piece, hit, way, (ms) => { if (ms > first && ms < hit - fly + 60) piece.body.position.y += abs(sin(ms / 16)) * 0.05; });
  for (let i = 0; i < count; i++) w.later(first + i * gap, () => {
    const from = w.muzzleAt(piece, i, way.facing);
    const { at, wet } = targets[i % targets.length];
    const to = at.clone().add(new Vector3(sin(i * 2.4) * 0.6, 0, sin(i * 4.1) * 0.45).multiplyScalar(piece.size));
    w.effects.flash(from, way.ahead.clone().negate().setY(0.3), piece.size, 0.7);
    w.effects.shell(from, to, piece.size, fly, { arc: 2, size: 0.85 });
    if (i >= targets.length) w.effects.boom(to, piece.size, 0.25, wet, fly);
  });
};

const broadside: Act = (w, piece, targets, hit, way) => {
  // Side on to the target, and all guns one after another.
  const { at, size, body, rest, parts, height } = piece;
  const { ahead } = way;
  const [right, left] = [new Vector3(ahead.z, 0, -ahead.x), new Vector3(-ahead.z, 0, ahead.x)].map((nose) => rest + turnTo(rest, yawOf(nose)));
  const starboard = abs(right - rest) <= abs(left - rest);
  const yaw = starboard ? right : left;
  const fly = 330;
  const fire = hit - fly;
  const turrets = parts.get('guns') ?? [];
  const roll = starboard ? 1 : -1;
  w.move(piece, hit + 800, (ms) => {
    const k = over(ms, 0, fire * 0.85) * (1 - over(ms, hit + 340, hit + 800));
    body.rotation.y = rest + (yaw - rest) * k;
    body.rotation.z = ms > fire ? roll * 0.16 * sin((ms - fire) / 90) * exp(-(ms - fire) / 260) : 0;
    for (const turret of turrets) turret.rotation.y = (turret.position.z < 0.2 ? -1 : 1) * roll * (PI / 2) * k;
  });
  turrets.forEach((turret, i) => w.later(fire + i * 45, () => {
    const from = turret.position.clone().add(new Vector3(roll * 0.36, 0.1, 0)).applyAxisAngle(UP, yaw).add(new Vector3(0, height, 0)).multiplyScalar(size).add(at);
    const target = targets[i % targets.length];
    w.effects.flash(from, ahead, size, 0.9);
    w.effects.shell(from, target.at.clone().add(new Vector3((i - 1.5) * 0.22 * size, 0, 0)), size, fly, { arc: 1.1 });
    if (i > 0) w.effects.boom(target.at.clone().add(new Vector3((i - 1.5) * 0.3 * size, 0, 0)), size, 0.4, target.wet, fly);
  }));
};

const torpedoes: Act = (w, piece, targets, hit, way) => {
  // Torpedoes need water in front of them. Against anything else a ship has its guns.
  if (!targets.every((t) => t.wet)) return (piece.parts.has('guns') ? broadside : gunfire(200, 0.4, 0.3))(w, piece, targets, hit, way);
  const run = hit * 0.62;
  const yaw = face(w, piece, hit, way, (ms, k) => { piece.body.position.addScaledVector(way.ahead, 0.35 * k); piece.body.rotation.z = sin(ms / 120) * 0.05 * k; });
  w.later(hit - run, () => targets.forEach(({ at }) => {
    const from = w.muzzleAt(piece, 0, yaw);
    w.effects.puff(from.clone().setY(2), piece.size * 0.5, 'spray', 8);
    for (const side of [-1, 1]) w.effects.torpedo(from.clone().add(new Vector3(side * 0.16 * piece.size, 0, 0)), at.clone().add(new Vector3(side * 0.22 * piece.size, 0, 0)), piece.size, run, side > 0 ? 70 : 0);
    w.effects.boom(at, piece.size, 1.6, true, run);
  }));
};

const launch: Act = (w, piece, targets, hit, { way, ahead }) => {
  const { size, unit } = piece;
  const side = new Vector3(-ahead.z, 0, ahead.x);
  const deck = w.muzzleAt(piece, 0, piece.rest);
  const planes = targets.length === 1 ? [-1, 0, 1].map((i) => ({ i, to: targets[0].at })) : targets.map((t, i) => ({ i: i - (targets.length - 1) / 2, to: t.at }));
  planes.forEach(({ i, to }, n) => {
    const plane = w.invite('deck-plane', unit.mine, size * 0.24);
    const late = n * 90;
    const off = side.clone().multiplyScalar(i * 0.55 * size);
    const above = to.clone().setY(1.5 * size).add(off);
    const { spot, pose } = flight([deck.clone().addScaledVector(ahead, -0.8 * size), deck.clone().setY(deck.y + 0.5 * size).addScaledVector(way, 0.3).add(off), above, above.clone().addScaledVector(ahead, 3 * size).setY(3 * size), above.clone().addScaledVector(ahead, 7 * size).addScaledVector(side, i * 2 * size).setY(5 * size)], 2, hit - 180, 620);
    plane.body.visible = false;
    w.move(null, hit + 440, (ms) => {
      const { yaw, pitch, roll } = pose(ms);
      plane.body.visible = true;
      plane.body.position.copy(spot(ms));
      plane.body.rotation.set(pitch * 0.7, yaw, roll * 0.5);
      plane.body.scale.setScalar(size * (0.24 + 0.16 * over(ms, 0, hit * 0.6)) * (1 - over(ms, hit + 200, hit + 440)) + 1e-3);
      spin(plane, ms);
    }, { delay: late, done: () => w.dismiss(plane) });
    w.later(hit - 210, () => w.effects.bomb(spot(hit - 210 - late), to.clone().add(off.clone().multiplyScalar(0.5)), size * 0.7, 210));
    if (i !== 0) w.effects.boom(to.clone().add(off.clone().multiplyScalar(0.6)), size, 0.4, false, hit);
  });
};

/** Which way an aircraft flies, how it falls on its target and what it lets go. */
const airborne = (kind: 'dive' | 'bombs' | 'diveBomb' | 'airTorpedo'): Act => (w, piece, targets, hit, { way, ahead }) => {
  const { at, size, body, rest, height, unit } = piece;
  const [{ at: target, wet }] = targets;
  const start = at.clone().setY(at.y + height * size);
  const side = new Vector3(-ahead.z, 0, ahead.x).multiplyScalar(ahead.x > 0 === unit.mine ? 1 : -1);
  const to = (forward: number, high: number, sideways = 0) => start.clone().addScaledVector(way, forward).addScaledVector(side, sideways * size).setY(high * size);
  const past = (more: number, high: number, sideways = 0) => target.clone().addScaledVector(ahead, more * size).addScaledVector(side, sideways * size).setY(high * size);
  const back = at.clone().addScaledVector(ahead, -size * 1.4).addScaledVector(side, 3.2 * size).setY(2.4 * size);
  const home = 980;
  const [points, goal, steep]: [Vector3[], number, number] = {
    dive: [[start, to(0.35, 1.5), past(0, 1), past(2.6, 2.6, 1.6), back, start], 2, 0.8] as [Vector3[], number, number],
    bombs: [[start, to(0.3, 2.1), past(0, 2.2), past(2.6, 2.4, 1.6), back, start], 2, 0.5] as [Vector3[], number, number],
    diveBomb: [[start, to(0.25, 2.6), to(0.62, 3.6), past(0, 1.1), past(2.2, 2.6, 1.4), back, start], 3, 1] as [Vector3[], number, number],
    airTorpedo: [[start, to(0.25, 0.8), to(0.5, 0.6), past(0, 1.4), past(2.6, 2.6, 1.6), back, start], 3, 0.7] as [Vector3[], number, number],
  }[kind];
  const { spot, pose } = flight(points, goal, hit, home);
  w.move(piece, hit + home, (ms) => {
    const { yaw, pitch, roll } = pose(ms);
    const blend = max(1 - over(ms, 0, 160), over(ms, hit + home - 260, hit + home));
    body.position.copy(spot(ms)).sub(at).divideScalar(size);
    body.rotation.y = yaw + turnTo(yaw, rest) * blend;
    body.rotation.x = pitch * steep * (1 - blend);
    body.rotation.z = roll * (1 - blend);
    spin(piece, ms);
  });
  if (kind === 'dive') for (let i = 0; i < 7; i++) w.later(hit - 330 + i * 40, () => {
    const from = spot(hit - 330 + i * 40).addScaledVector(side, (i % 2 ? 0.4 : -0.4) * size);
    w.effects.tracer(from, targets[i % targets.length].at.clone().addScaledVector(side, (i - 3) * 0.1 * size), size * 1.2, 110);
  });
  if (kind === 'bombs') {
    const drops = targets.length > 1 ? targets : [-1, 0, 1].map((i) => ({ at: target.clone().addScaledVector(ahead, i * 0.45 * size).addScaledVector(side, i * 0.2 * size), wet }));
    drops.forEach((drop, i) => {
      const early = 330 - (i * 100) / drops.length;
      w.later(hit - early, () => w.effects.bomb(spot(hit - early).setY(1.95 * size), drop.at.clone().setY(2), size, early));
      if (targets.length === 1 && i !== 1) w.effects.boom(drop.at, size, 0.7, wet, hit + i * 30);
    });
  }
  if (kind === 'diveBomb') w.later(hit - 170, () => w.effects.bomb(spot(hit - 170), target.clone().setY(2), size * 1.3, 170));
  if (kind === 'airTorpedo') {
    const drop = hit * 0.62;
    w.later(drop, () => {
      if (wet) w.effects.torpedo(spot(drop), target, size, hit - drop);
      else w.effects.bomb(spot(drop), target, size * 1.2, hit - drop);
      w.effects.puff(spot(drop).setY(2), size * 0.5, wet ? 'spray' : 'dust', 8);
    });
  }
};

const ACTS: Record<Attack, Act> = {
  charge, burst, snipe, throw: toss, mortar, rockets, broadside, torpedoes, launch,
  cannon: gunfire(120, 0, 0.05),
  howitzer: gunfire(380, 1.7, 0.6),
  dive: airborne('dive'),
  bombs: airborne('bombs'),
  diveBomb: airborne('diveBomb'),
  airTorpedo: airborne('airTorpedo'),
};
export function attack(w: World, piece: Piece, style: Attack, targets: Target[]): void {
  if (targets.length === 0) return;
  ACTS[style](w, piece, targets, HITS_AFTER[style], towards(piece, targets[0].at));
}

/** From cover, before the attacker has fired. */
export function ambush(w: World, piece: Piece, target: Vector3): void {
  const { ahead, facing } = towards(piece, target);
  const heavy = piece.unit.type !== 'infantry' && piece.unit.type !== 'air';
  for (let i = 0; i < (heavy ? 1 : 3); i++) w.later(i * 60, () => {
    const from = w.muzzleAt(piece, i, facing);
    w.effects.flash(from, ahead, piece.size, 0.9);
    if (heavy) w.effects.shell(from, target, piece.size, 150);
    else w.effects.tracer(from, target, piece.size, 120);
  });
}

/** Where somebody comes from who is not on the board yet: along a line of points, there by `times`. */
export function travel(w: World, figure: Figure, points: Vector3[], times: number[], { smooth = true, delay = 0, hop = 0, pitch = 0, each }: { smooth?: boolean; delay?: number; hop?: number; pitch?: number; each?: (ms: number, at: Vector3) => void } = {}): void {
  const { body } = figure;
  body.visible = false;
  w.move(null, times[times.length - 1], (ms) => {
    const next = max(1, times.findIndex((t) => t >= ms));
    const k = (ms - times[next - 1]) / max(1, times[next] - times[next - 1]);
    const way = points[next].clone().sub(points[next - 1]);
    body.visible = true;
    body.position.copy(points[next - 1]).addScaledVector(way, smooth ? ease(k) : clamp(k));
    body.position.y += hop * abs(sin(ms / 55));
    if (way.lengthSq() > 1) body.rotation.set(pitch, yawOf(way), 0);
    spin(figure, ms);
    each?.(ms, body.position);
  }, { delay, done: () => w.dismiss(figure) });
}
