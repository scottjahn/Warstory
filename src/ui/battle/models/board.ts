/**
 * The models on the board. One canvas lies between the ground and the numbers of the battle screen. The page decides
 * where everything is: each model stands where its unit's picture would be, whatever the size of the screen.
 */
import { CatmullRomCurve3, Group, Mesh, MeshBasicMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, RingGeometry, Scene, ShadowMaterial, Vector3, WebGLRenderer, type BufferGeometry, type DirectionalLight } from 'three';
import type { GameEvent, TargetId, UnitType } from '../../../engine';
import type { Look } from '../../../game/board';
import { THEIR_CARD } from '../../../game/playback';
import { ACTED_OUT, HITS_AFTER } from '../../../game/staging';
import { newEffects } from './effects';
import { Kit } from './kit';
import { outlineOf, STYLES, type State } from './looks';
import { makeBase, makeModel, makePlates, makeSandbags, modelKey, type Nation } from './units';

/** What the board has to know about a unit. */
export interface BoardUnit {
  id: string;
  card: string;
  type: UnitType;
  mine: boolean;
  ring: 'usable' | 'selected' | 'aim' | null;
  state: State;
  guard: boolean;
  dugIn: boolean;
}

export interface ModelBoard {
  sync(units: BoardUnit[]): void;
  play(events: GameEvent[], seat: number): void;
  close(): void;
}

/** Looking down at the board from here, with little perspective, so units at both ends are the same size. */
const TILT = (52 * Math.PI) / 180;
const VIEW = (24 * Math.PI) / 180;
const RINGS = { usable: 0xffcf4d, selected: 0xffffff, aim: 0xe0482c };

interface Piece {
  unit: BoardUnit;
  /** On the ground, where its base stands. */
  at: Vector3;
  goal: Vector3;
  /** The radius of its base. */
  size: number;
  group: Group;
  /** The model without its base, which is what moves. */
  body: Group;
  parts: Map<string, Group[]>;
  meshes: Mesh[];
  /** The ink lines around it, in a look that has them. */
  lines: Mesh[];
  ring: Mesh<RingGeometry, MeshBasicMaterial>;
  /** Shown while the unit has Guard, or is Dug In. */
  plates: Group;
  bags: Group;
  rest: number;
  height: number;
  muzzles: Vector3[];
  model: string;
}

/** Something that goes on for a while. `run` gets the time since it began. */
interface Move {
  piece: Piece | null;
  age: number;
  length: number;
  run: (ms: number) => void;
  done?: () => void;
}

const { PI, sin, cos, min, max, atan2 } = Math;
const clamp = (x: number) => min(1, max(0, x));
const ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
/** 0 before `from`, 1 after `to`. */
const over = (ms: number, from: number, to: number) => ease((ms - from) / (to - from));
/** The shorter way round. */
const turnTo = (from: number, to: number) => atan2(sin(to - from), cos(to - from));

/** Puts a board into the page. Throws if the device cannot draw one. */
export function openBoard(battle: HTMLElement, holder: HTMLElement, look: Look, nations: { mine: string; theirs: string }): ModelBoard {
  const style = STYLES[look]();
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  holder.append(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera((VIEW * 180) / PI, 1, 1, 10);
  const lights = style.lights();
  scene.add(...lights);
  const sun = lights[0] as DirectionalLight;
  scene.add(sun.target);
  const floor = new Mesh(new PlaneGeometry(1, 1).rotateX(-PI / 2), new ShadowMaterial({ opacity: style.shadow }));
  floor.receiveShadow = true;
  scene.add(floor);
  const effects = newEffects(scene);

  const nationOf = (mine: boolean) => (mine ? nations.mine : nations.theirs) as Nation;
  let [width, height] = [1, 1];
  const pieces = new Map<string, Piece>();
  let moves: Move[] = [];

  // Shapes are made once for each model and nation, and shared.
  const shapes = new Map<string, { shape: BufferGeometry; line: BufferGeometry | null }>();
  function shapeOf(key: string, nation: Nation, kit: () => Kit): { shape: BufferGeometry; line: BufferGeometry | null } {
    const name = `${key} ${nation}`;
    if (!shapes.has(name)) {
      const made = kit();
      shapes.set(name, { shape: made.build(style.colours(nation)), line: style.outline && outlineOf(made) });
    }
    return shapes.get(name)!;
  }
  function meshOf(parent: Group, key: string, nation: Nation, kit: () => Kit, lines?: Mesh[]): Mesh {
    const { shape, line } = shapeOf(key, nation, kit);
    const mesh = new Mesh(shape, style.materials.plain);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    if (line) {
      const around = new Mesh(line, style.outline!);
      parent.add(around);
      lines?.push(around);
    }
    return mesh;
  }
  /** A model with its moving parts, not yet on a base. */
  function figure(key: string, nation: Nation) {
    const model = makeModel(key, nation);
    const body = new Group();
    body.rotation.order = 'YXZ';
    const lines: Mesh[] = [];
    const meshes = [meshOf(body, key, nation, () => model.kit, lines)];
    const parts = new Map<string, Group[]>();
    model.kit.moving.forEach(({ name, pivot, kit }, i) => {
      const part = new Group();
      part.position.copy(pivot);
      body.add(part);
      meshes.push(meshOf(part, `${key} ${i}`, nation, () => kit, lines));
      parts.set(name, [...(parts.get(name) ?? []), part]);
    });
    const muzzles = [...model.kit.muzzles, ...model.kit.moving.flatMap(({ pivot, kit }) => kit.muzzles.map((m) => m.clone().add(pivot)))];
    return { ...model, body, meshes, lines, parts, muzzles };
  }

  const ringShape = new RingGeometry(1.03, 1.14, 40).rotateX(-PI / 2);

  function newPiece(unit: BoardUnit): Piece {
    const nation = nationOf(unit.mine);
    const model = modelKey(unit.card, unit.type);
    const { body, meshes, lines, parts, muzzles, rest, height: up } = figure(model, nation);
    const group = new Group();
    const base = meshOf(group, `base ${unit.type}`, nation, () => makeBase(unit.type));
    base.castShadow = false;
    const ring = new Mesh(ringShape, new MeshBasicMaterial());
    const infront = (key: string, kit: () => Kit) => {
      const row = new Group();
      meshOf(row, key, nation, kit);
      row.rotation.y = unit.mine ? 0 : PI;
      return row;
    };
    const [plates, bags] = [infront('plates', makePlates), infront('bags', makeSandbags)];
    bags.scale.set(0.9, 1, 0.86);
    group.add(body, ring, plates, bags);
    if (style.rods && up > 0) group.add(new Mesh(shapeOf('rod', nation, () => new Kit().bar('dark', 'y', 0.03, 0.03, up, { y: 0.1 + up / 2 })).shape, style.materials.plain));
    scene.add(group);
    return { unit, at: new Vector3(), goal: new Vector3(), size: 1, group, body, parts, meshes, lines, ring, plates, bags, rest: unit.mine ? -rest : PI - rest, height: up + 0.11, muzzles, model };
  }
  function removePiece(piece: Piece): void {
    scene.remove(piece.group);
    piece.ring.material.dispose();
    moves = moves.filter((m) => m.piece !== piece);
  }

  /** The place on the ground that is seen at this point of the page. */
  function ground(x: number, y: number): Vector3 {
    camera.updateMatrixWorld();
    const ray = new Vector3((x / width) * 2 - 1, 1 - (y / height) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    return camera.position.clone().addScaledVector(ray, -camera.position.y / ray.y);
  }
  /** How long something on the ground there is, if it is one pixel on the page. */
  function pixel(at: Vector3): number {
    const depth = at.clone().sub(camera.position).dot(camera.getWorldDirection(new Vector3()));
    return (depth * Math.tan(VIEW / 2) * 2) / height;
  }

  function place(piece: Piece, box: DOMRect, now: boolean): void {
    const tile = battle.querySelector(`[data-id="${piece.unit.id}"]`);
    const picture = tile?.querySelector('.art')?.getBoundingClientRect();
    if (!tile || !picture || picture.width === 0) return;
    // In a low row it is the height that says how large a model can be.
    const half = min(picture.width, (picture.bottom - tile.getBoundingClientRect().top) / 1.22) / 2;
    piece.goal.copy(ground(picture.left + picture.width / 2 - box.left, picture.bottom - box.top - half * sin(TILT)));
    piece.size = half * pixel(piece.goal);
    if (now) piece.at.copy(piece.goal);
  }

  function resize(): void {
    const box = battle.getBoundingClientRect();
    [width, height] = [max(1, box.width), max(1, box.height)];
    renderer.setPixelRatio(min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    // As far away as makes one unit of length one pixel in the middle of the page.
    const away = height / 2 / Math.tan(VIEW / 2);
    Object.assign(camera, { aspect: width / height, near: away * 0.3, far: away * 2 });
    camera.position.set(0, sin(TILT) * away, cos(TILT) * away);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    const reach = Math.hypot(width, height / sin(TILT)) / 2;
    floor.scale.setScalar(reach * 3);
    sun.position.set(-0.55 * reach, 1.5 * reach, 0.42 * reach);
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 4 });
    sun.shadow.camera.updateProjectionMatrix();
    const sharp = width * min(devicePixelRatio, 2) > 1000 ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== sharp) {
      sun.shadow.mapSize.set(sharp, sharp);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    sun.shadow.normalBias = 1.2;
    sun.shadow.bias = -0.0006;
    for (const piece of pieces.values()) place(piece, box, true);
    wake();
  }

  let running = false;
  let request = 0;
  let last = 0;
  function wake(): void {
    if (running) return;
    running = true;
    last = performance.now();
    request = requestAnimationFrame(draw);
  }
  /** Draws only while something moves, to spare the battery. */
  function draw(time: number): void {
    const ms = min(200, max(0, time - last));
    last = time;
    let busy = false;
    for (const piece of pieces.values()) {
      const { at, goal, body, group, unit } = piece;
      if (at.distanceToSquared(goal) > 0.2) {
        at.lerp(goal, 1 - Math.exp(-ms / 70));
        busy = true;
      } else at.copy(goal);
      group.position.copy(at);
      group.scale.setScalar(piece.size);
      body.position.set(0, piece.height + (unit.ring === 'selected' ? 0.28 : 0), 0);
      body.rotation.set(piece.height > 0.5 ? 0.06 : 0, piece.rest, 0);
      body.scale.setScalar(1);
      for (const part of [...(piece.parts.get('turret') ?? []), ...(piece.parts.get('guns') ?? []), ...(piece.parts.get('gun') ?? [])]) part.rotation.set(0, 0, 0);
      for (const gun of piece.parts.get('gun') ?? []) gun.rotation.x = 0.3;
    }
    const over = moves.filter((move) => (move.age += ms) >= move.length);
    for (const move of moves) if (move.age >= 0) move.run(min(move.age, move.length));
    moves = moves.filter((move) => !over.includes(move));
    over.forEach((move) => move.done?.());
    if (effects.step(ms)) busy = true;
    renderer.render(scene, camera);
    if (busy || moves.length > 0) request = requestAnimationFrame(draw);
    else running = false;
  }

  function move(piece: Piece | null, length: number, run: Move['run'], { delay = 0, done }: { delay?: number; done?: () => void } = {}): void {
    moves.push({ piece, length, run, done, age: -delay });
    wake();
  }
  const later = (delay: number, what: () => void) => move(null, 0, what, { delay });

  /** The middle of a model, wherever it is just now. */
  const spotOf = ({ at, body, size, height: up }: Piece): Vector3 => body.position.clone().add(new Vector3(0, up > 0.5 ? 0 : 0.2, 0)).multiplyScalar(size).add(at);
  /** The middle of a unit or leader, a little above the ground. */
  function targetAt(id: TargetId): Vector3 | null {
    const piece = pieces.get(id);
    if (piece) return spotOf(piece);
    const [box, bar] = [battle.getBoundingClientRect(), battle.querySelector(`[data-target="${id}"]`)?.getBoundingClientRect()];
    return bar ? ground(bar.left + bar.width / 2 - box.left, bar.top + bar.height / 2 - box.top).setY(2) : null;
  }
  /** Where a muzzle is once the model has turned to `yaw`. */
  const muzzleAt = ({ at, size, height: up, muzzles }: Piece, i: number, yaw: number): Vector3 =>
    muzzles[i % muzzles.length].clone().applyAxisAngle(new Vector3(0, 1, 0), yaw).add(new Vector3(0, up, 0)).multiplyScalar(size).add(at);

  /** `wet` when the target is a ship, so that what misses it lands in the sea. */
  function attack(piece: Piece, target: Vector3, hit: number, wet: boolean): void {
    const { at, size, body, rest, unit, parts } = piece;
    const way = target.clone().sub(at).setY(0);
    const ahead = way.clone().normalize();
    const facing = rest + turnTo(rest, atan2(-ahead.x, -ahead.z));

    if (unit.type === 'infantry') {
      // They run up to the target, firing, stop in front of it and come back.
      const reach = max(way.length() * 0.35, way.length() - 2.1 * size);
      move(piece, hit + 720, (ms) => {
        const k = ms < hit + 180 ? over(ms, 0, hit) : 1 - over(ms, hit + 180, hit + 720);
        const running = k > 0.01 && k < 0.99 ? 1 : 0;
        body.position.addScaledVector(ahead, (reach * k) / size).setY(body.position.y + running * Math.abs(sin(ms / 55)) * 0.14);
        body.rotation.y = rest + (facing - rest) * clamp(k * 5);
        body.rotation.z = running * sin(ms / 55) * 0.05;
      });
      for (let i = 0; i < 6; i++) later(hit * (0.45 + i * 0.1), () => {
        const from = muzzleAt(piece, i, facing).addScaledVector(ahead, reach * over(hit * (0.45 + i * 0.1), 0, hit));
        effects.flash(from, ahead, size, 0.45);
        effects.tracer(from, target, size, 90);
      });
      return;
    }
    if (unit.type === 'air') {
      // A dive on the target, then a wide turn home.
      const [start, up, side] = [at.clone().setY(at.y + piece.height * size), new Vector3(0, 1, 0), new Vector3(-ahead.z, 0, ahead.x).multiplyScalar(ahead.x > 0 === unit.mine ? 1 : -1)];
      const to = (forward: Vector3, sideways: number, high: number) => forward.clone().addScaledVector(side, sideways * size).addScaledVector(up, high * size);
      const path = new CatmullRomCurve3([start, to(start.clone().addScaledVector(way, 0.35), 0, 1.5), to(target.clone().setY(0), 0, 1.0), to(target.clone().setY(0).addScaledVector(ahead, size * 2.6), 1.6, 2.6), to(at.clone().addScaledVector(ahead, -size * 1.4), 3.2, 2.4), start]);
      const home = 980;
      const headingAt = (u: number) => { const t = path.getTangent(clamp(u)); return { yaw: atan2(-t.x, -t.z), pitch: Math.asin(max(-1, min(1, t.y))) }; };
      const along = (ms: number) => (ms < hit ? 0.4 * (ms / hit) ** 1.35 : 0.4 + 0.6 * ease(((ms - hit) / home) * 0.92 + 0.08 * ((ms - hit) / home)));
      const spot = (ms: number) => path.getPoint(clamp(along(ms)));
      move(piece, hit + home, (ms) => {
        const u = along(ms);
        const now = headingAt(u);
        const blend = max(1 - over(ms, 0, 160), over(ms, hit + home - 260, hit + home));
        body.position.copy(spot(ms)).sub(at).divideScalar(size);
        body.rotation.y = now.yaw + turnTo(now.yaw, rest) * blend;
        body.rotation.x = (now.pitch * 0.8) * (1 - blend);
        body.rotation.z = max(-1.1, min(1.1, turnTo(headingAt(u - 0.02).yaw, headingAt(u + 0.02).yaw) * 5)) * (1 - blend);
        for (const p of parts.get('propeller') ?? []) p.rotation.z = ms / 18;
      });
      for (let i = 0; i < 7; i++) later(hit - 330 + i * 40, () => {
        const from = spot(hit - 330 + i * 40).addScaledVector(side, (i % 2 ? 0.4 : -0.4) * size);
        effects.tracer(from, target.clone().addScaledVector(side, (i - 3) * 0.1 * size), size * 1.2, 110);
      });
      return;
    }
    if (unit.type === 'naval') {
      // Side on to the target, and all guns one after another.
      const [right, left] = [atan2(-ahead.z, ahead.x), atan2(ahead.z, -ahead.x)].map((yaw) => rest + turnTo(rest, yaw));
      const starboard = Math.abs(right - rest) <= Math.abs(left - rest);
      const yaw = starboard ? right : left;
      const flight = 330;
      const fire = hit - flight;
      const turrets = parts.get('guns') ?? [];
      const roll = starboard ? 1 : -1;
      move(piece, hit + 800, (ms) => {
        const k = over(ms, 0, fire * 0.85) * (1 - over(ms, hit + 340, hit + 800));
        body.rotation.y = rest + (yaw - rest) * k;
        body.rotation.z = ms > fire ? roll * 0.16 * sin((ms - fire) / 90) * Math.exp(-(ms - fire) / 260) : 0;
        for (const turret of turrets) turret.rotation.y = (turret.position.z < 0.2 ? -1 : 1) * roll * (PI / 2) * k;
      });
      turrets.forEach((turret, i) => later(fire + i * 45, () => {
        const from = turret.position.clone().add(new Vector3(roll * 0.36, 0.1, 0)).applyAxisAngle(new Vector3(0, 1, 0), yaw).add(new Vector3(0, piece.height, 0)).multiplyScalar(size).add(at);
        effects.flash(from, ahead, size, 0.9);
        effects.shell(from, target.clone().add(new Vector3((i - 1.5) * 0.22 * size, 0, 0)), size, flight, { arc: 1.1 });
        if (i > 0) effects.boom(target.clone().add(new Vector3((i - 1.5) * 0.3 * size, 0, 0)), size, 0.4, wet, flight);
      }));
      return;
    }
    // Tanks and guns turn to the target and fire: tanks straight at it, guns in an arc.
    const gun = unit.type === 'artillery';
    const flight = gun ? 380 : 120;
    const fire = hit - flight;
    move(piece, hit + 640, (ms) => {
      const k = over(ms, 0, fire * 0.8) * (1 - over(ms, hit + 260, hit + 640));
      body.rotation.y = rest + (facing - rest) * k;
      const kick = ms > fire ? Math.exp(-(ms - fire) / 110) : 0;
      body.position.addScaledVector(ahead, -kick * (gun ? 0.12 : 0.17));
      body.rotation.x += kick * (gun ? 0.1 : 0.09);
      for (const part of parts.get('gun') ?? []) part.rotation.x = 0.3 + 0.25 * k;
    });
    later(fire, () => {
      const from = muzzleAt(piece, 0, facing);
      if (gun) from.y += 0.5 * size;
      effects.flash(from, ahead.clone().setY(gun ? 0.5 : 0).normalize(), size, 1.25);
      effects.shell(from, target, size, flight, { arc: gun ? 1.7 : 0, size: 1.2 });
      effects.puff(at.clone().setY(3), size * 0.8, 'dust', 7);
    });
  }

  function shake(piece: Piece, strong = 1): void {
    move(piece, 300, (ms) => {
      const k = strong * (1 - ms / 300);
      piece.body.position.x += sin(ms / 14) * 0.09 * k;
      piece.body.rotation.z += sin(ms / 19) * 0.12 * k;
    });
  }

  function arrive(piece: Piece): void {
    const { body, unit, parts, size, at } = piece;
    const back = unit.mine ? 1 : -1;
    const wet = unit.type === 'naval';
    if (unit.type === 'air') {
      move(piece, 620, (ms) => {
        const k = 1 - over(ms, 0, 620);
        body.position.add(new Vector3(-back * k * 1.4, k * 1.5, back * k * 5));
        body.rotation.x += k * -0.35;
        body.rotation.z = k * back * 0.7;
        for (const p of parts.get('propeller') ?? []) p.rotation.z = ms / 18;
      });
      return;
    }
    move(piece, 420, (ms) => {
      const k = clamp(ms / 270);
      if (wet) {
        const away = 1 - ease(ms / 420);
        body.position.add(new Vector3(-back * away * 1.6, 0, back * away * 1.6));
        body.scale.setScalar(0.4 + 0.6 * (1 - away));
        return;
      }
      body.position.y += k < 1 ? 3.2 * (1 - k * k) : Math.abs(sin(((ms - 270) / 150) * PI)) * 0.16;
      body.scale.setScalar(clamp(0.5 + k));
    });
    later(wet ? 200 : 270, () => effects.puff(at.clone().setY(size * 0.12), size, wet ? 'spray' : 'dust', 12));
  }

  /** It goes down from wherever it is, which for an aircraft can be far from its base. */
  function fall(piece: Piece): void {
    const { body, unit, size } = piece;
    const [from, turned] = [body.position.clone(), body.rotation.clone()];
    effects.boom(spotOf(piece), size, 2.4, unit.type === 'naval');
    for (const mesh of piece.meshes) mesh.material = style.materials.suppressed;
    piece.ring.visible = piece.plates.visible = piece.bags.visible = false;
    moves = moves.filter((m) => m.piece !== piece);
    // Without an end of its own: the piece is taken away when the battle goes on.
    move(piece, Infinity, (ms) => {
      const k = clamp(ms / 520);
      body.position.copy(from);
      body.rotation.copy(turned);
      if (unit.type === 'air') {
        body.position.y = from.y * (1 - k * k);
        body.rotation.x -= 1.1 * k;
        body.rotation.y += 2.4 * k;
        body.rotation.z += 0.9 * k;
      } else if (unit.type === 'naval') {
        body.position.y -= k * k * 0.75;
        body.rotation.z += k * 0.9;
        body.rotation.x += k * 0.35;
      } else body.rotation.z += k * 0.25;
      piece.group.scale.setScalar(size * (1 - over(ms, 330, 520)) + 1e-4);
    });
  }

  function airStrike(id: TargetId, mine: boolean, strike: number): void {
    const target = targetAt(id);
    if (!target) return;
    const size = pieces.get(id)?.size ?? 40;
    const { body, parts } = figure('medium-bomber', nationOf(mine));
    // It comes from the middle, so that all of it is seen wherever the target stands.
    const way = new Vector3(target.x < 0 ? -0.34 : 0.34, 0, mine ? -1 : 1).normalize();
    const high = 2.7 * size;
    const speed = (max(height * 0.75, 8 * size) + size * 2) / strike;
    const big = size * 1.75;
    body.scale.setScalar(big);
    body.rotation.y = atan2(-way.x, -way.z);
    scene.add(body);
    const above = target.clone().setY(high);
    const spot = (ms: number) => above.clone().addScaledVector(way, (ms - strike + 130) * speed);
    move(null, strike * 1.9, (ms) => {
      body.position.copy(spot(ms));
      body.rotation.z = 0.05 * sin(ms / 160);
      body.position.y += ms > strike ? ((ms - strike) / strike) ** 2 * size * 2 : 0;
      for (const p of parts.get('propeller') ?? []) p.rotation.z = ms / 18;
    }, { done: () => scene.remove(body) });
    for (const [i, early] of [330, 290, 250].entries()) later(strike - early, () => {
      const from = spot(strike - early).setY(high - 0.2 * big);
      const to = target.clone().add(new Vector3((i - 1) * 0.35 * size, -target.y + 2, (1 - i) * 0.3 * size));
      effects.bomb(from, to, size, early + 20 * i);
      if (i !== 1) effects.boom(to, size, 0.9, false, early + 40 * i);
    });
  }

  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(battle);

  return {
    sync(units) {
      const box = battle.getBoundingClientRect();
      for (const [id, piece] of pieces) if (!units.some((u) => u.id === id)) { removePiece(piece); pieces.delete(id); }
      for (const unit of units) {
        let piece = pieces.get(unit.id);
        const fresh = !piece || piece.model !== modelKey(unit.card, unit.type);
        if (fresh) {
          if (piece) removePiece(piece);
          pieces.set(unit.id, (piece = newPiece(unit)));
        }
        piece!.unit = unit;
        const hidden = unit.state === 'concealed';
        for (const mesh of piece!.meshes) {
          mesh.material = style.materials[unit.state];
          mesh.castShadow = !hidden;
        }
        for (const line of piece!.lines) line.visible = !hidden;
        piece!.ring.visible = unit.ring !== null;
        if (unit.ring) piece!.ring.material.color.set(RINGS[unit.ring]);
        piece!.plates.visible = unit.guard;
        piece!.bags.visible = unit.dugIn;
        place(piece!, box, fresh);
      }
      wake();
    },
    play(events, seat) {
      for (const event of events) {
        const piece = 'unit' in event ? pieces.get(event.unit) : undefined;
        if (event.type === 'attacked' && piece) {
          const target = targetAt(event.target);
          if (target) attack(piece, target, HITS_AFTER[piece.unit.type], pieces.get(event.target)?.unit.type === 'naval');
        }
        if (event.type === 'ambushed' && piece) {
          const target = targetAt(event.target);
          if (target) {
            const ahead = target.clone().sub(piece.at).setY(0).normalize();
            for (let i = 0; i < 3; i++) later(i * 60, () => { const from = muzzleAt(piece, i, atan2(-ahead.x, -ahead.z)); effects.flash(from, ahead, piece.size, 0.9); effects.tracer(from, target, piece.size, 120); });
          }
        }
        if (event.type === 'damaged') {
          const [target, hit] = [targetAt(event.target), pieces.get(event.target)];
          const size = hit?.size ?? [...pieces.values()][0]?.size ?? 30;
          if (target) effects.boom(target, size, min(2.2, event.amount / 3), hit?.unit.type === 'naval');
          if (hit) shake(hit, min(2, 0.6 + event.amount / 4));
        }
        if (event.type === 'restored') {
          const target = targetAt(event.target);
          if (target) effects.puff(target, pieces.get(event.target)?.size ?? 30, 'good');
        }
        if (event.type === 'cardPlayed' && event.target && event.card === 'air-strike') {
          const mine = event.seat === seat;
          airStrike(event.target, mine, max(ACTED_OUT['air-strike']!, mine ? 0 : THEIR_CARD));
        }
        if (!piece) continue;
        if (event.type === 'unitDeployed') arrive(piece);
        if (event.type === 'unitDestroyed') fall(piece);
        if (event.type === 'keywordLost' && event.keyword === 'dugIn') { effects.puff(piece.at.clone().setY(piece.size * 0.3), piece.size, 'dust', 14); shake(piece); }
        if (event.type === 'suppressed') { for (let i = 0; i < 4; i++) effects.puff(piece.at.clone().add(new Vector3(cos(i * 1.6), 0.1, sin(i * 1.6)).multiplyScalar(piece.size * 0.7)), piece.size * 0.45, 'dust', 6); shake(piece, 0.6); }
        if ((event.type === 'buffed' && event.strength >= 0) || event.type === 'readied') {
          effects.puff(piece.at.clone().setY(piece.size * 0.2), piece.size, 'good', 8);
          move(piece, 340, (ms) => { piece.body.position.y += sin((ms / 340) * PI) * 0.4; });
        }
        if (event.type === 'returned') move(piece, Infinity, (ms) => { piece.group.position.z += (piece.unit.mine ? 1 : -1) * (ms / 320) ** 2 * piece.size * 3; piece.group.scale.setScalar(piece.size * (1 - 0.4 * clamp(ms / 320))); });
      }
      if (events.length > 0) wake();
    },
    close() {
      cancelAnimationFrame(request);
      observer.disconnect();
      effects.dispose();
      for (const { shape, line } of shapes.values()) { shape.dispose(); line?.dispose(); }
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
