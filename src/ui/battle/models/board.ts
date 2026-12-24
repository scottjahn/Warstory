/**
 * The models on the board. One canvas lies between the ground and the numbers of the battle screen. The page decides
 * where everything is: each model stands where its unit's picture would be, whatever the size of the screen.
 */
import { Group, Mesh, MeshBasicMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, RingGeometry, Scene, ShadowMaterial, Vector3, WebGLRenderer, type BufferGeometry } from 'three';
import type { GameEvent, TargetId } from '../../../engine';
import { THEIR_CARD } from '../../../game/playback';
import { attackOf, isScene, reached, SCENES, type SceneName } from '../../../game/staging';
import { ambush, attack, FIXED, GLIDES, travel } from './attacks';
import { newEffects, type Kind } from './effects';
import type { Kit } from './kit';
import { coloursOf, newLook, outlineOf } from './looks';
import { play as playScene } from './scenes';
import { makeBase, makeModel, makePlates, makeSandbags, modelKey, type Nation } from './units';
import { clamp, ease, max, min, over, spin, turnTo, type BoardUnit, type Figure, type Move, type Piece, type World } from './world';

export interface ModelBoard {
  sync(units: BoardUnit[]): void;
  /** Shows what happens now. `coming` is the rest of the same step. */
  play(events: GameEvent[], coming: GameEvent[], seat: number): void;
  close(): void;
}

/** Looking down at the board from here, with little perspective, so units at both ends are the same size. */
const TILT = (52 * Math.PI) / 180;
const VIEW = (24 * Math.PI) / 180;
const RINGS = { usable: 0xffcf4d, selected: 0xffffff, aim: 0xe0482c };

const { PI, sin, cos, abs } = Math;

/**
 * How much is left out for a device that cannot keep up: 1 fewer pixels, 2 no shadows, 3 no ink lines. It is found out
 * while playing, and holds until the page is loaded again.
 */
let saving = 0;
/** Slower than this, in milliseconds for a picture, is too slow. */
const TOO_SLOW = 40;

/** Puts a board into the page. Throws if the device cannot draw one. */
export function openBoard(battle: HTMLElement, holder: HTMLElement, nations: { mine: string; theirs: string }): ModelBoard {
  const { materials, line: ink, sun, sky } = newLook();
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.shadowMap.enabled = saving < 2;
  renderer.shadowMap.type = PCFShadowMap;
  holder.append(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera((VIEW * 180) / PI, 1, 1, 10);
  scene.add(sun, sky, sun.target);
  const light = { sun: sun.intensity, sky: sky.intensity };
  const floor = new Mesh(new PlaneGeometry(1, 1).rotateX(-PI / 2), new ShadowMaterial({ opacity: 0.3 }));
  floor.receiveShadow = true;
  // Night and snow lie over both rows, but not over the text between them.
  const veil = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const veils = ['.ground.theirs', '.ground.mine'].map((strip) => ({ strip, sheet: new Mesh(new PlaneGeometry(1, 1).rotateX(-PI / 2), veil) }));
  for (const { sheet } of veils) {
    sheet.visible = false;
    sheet.renderOrder = -1;
  }
  scene.add(floor, ...veils.map(({ sheet }) => sheet));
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
      shapes.set(name, { shape: made.build(coloursOf(nation)), line: outlineOf(made) });
    }
    return shapes.get(name)!;
  }
  function meshOf(parent: Group, key: string, nation: Nation, kit: () => Kit, lines?: Mesh[]): Mesh {
    const { shape, line } = shapeOf(key, nation, kit);
    const mesh = new Mesh(shape, materials.plain);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    if (line) {
      const around = new Mesh(line, ink);
      around.visible = saving < 3;
      parent.add(around);
      lines?.push(around);
    }
    return mesh;
  }
  function figure(key: string, nation: Nation): Figure & { rest: number; height: number; lift: number } {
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
    const { rest, height: up, lift = 0.3 } = model;
    for (const gun of parts.get('gun') ?? []) gun.rotation.x = lift;
    const muzzles = [...model.kit.muzzles, ...model.kit.moving.flatMap(({ name, pivot, kit }) => kit.muzzles.map((m) => m.clone().applyAxisAngle(new Vector3(1, 0, 0), name === 'gun' ? lift : 0).add(pivot)))];
    return { body, meshes, lines, parts, muzzles, rest, height: up, lift };
  }

  const ringShape = new RingGeometry(1.03, 1.14, 40).rotateX(-PI / 2);

  function newPiece(unit: BoardUnit): Piece {
    const nation = nationOf(unit.mine);
    const model = modelKey(unit.card, unit.type);
    const { body, meshes, lines, parts, muzzles, rest, height: up, lift } = figure(model, nation);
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
    scene.add(group);
    return { unit, at: new Vector3(), goal: new Vector3(), size: 1, group, body, parts, meshes, lines, ring, plates, bags, up: { plates: unit.guard ? 1 : 0, bags: unit.dugIn ? 1 : 0 }, rest: unit.mine ? -rest : PI - rest, height: up + 0.11, lift, muzzles, model };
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
    renderer.setPixelRatio(saving > 0 ? min(devicePixelRatio, 1.25) : min(devicePixelRatio, 2));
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
    for (const { strip, sheet } of veils) {
      const { left, right, top, bottom } = battle.querySelector(strip)?.getBoundingClientRect() ?? box;
      const corners = [[left, top], [right, top], [left, bottom], [right, bottom]].map(([x, y]) => ground(x - box.left, y - box.top).setY(1));
      sheet.geometry.setFromPoints(corners);
      sheet.geometry.computeBoundingSphere();
    }
    wake();
  }
  /** The middle of a side's row, on the ground. */
  function row(mine: boolean): Vector3 {
    const [box, strip] = [battle.getBoundingClientRect(), battle.querySelector(mine ? '.ground.mine' : '.ground.theirs')?.getBoundingClientRect()];
    return strip ? ground(strip.left + strip.width / 2 - box.left, strip.top + strip.height * 0.55 - box.top) : new Vector3(0, 0, (mine ? 0.2 : -0.2) * height);
  }

  let running = false;
  let request = 0;
  let last = 0;
  /** How long the last pictures took, while things were moving. */
  let pace: number[] = [];
  function saveMore(): void {
    saving++;
    pace = [];
    renderer.shadowMap.enabled = saving < 2;
    if (saving === 1) resize();
    if (saving === 2) {
      sun.castShadow = floor.visible = false;
      for (const material of Object.values(materials)) material.needsUpdate = true;
    }
    if (saving === 3) scene.traverse((thing) => { if (thing instanceof Mesh && thing.material === ink) thing.visible = false; });
  }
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
    // The first pictures of a model take longer than all that follow, so it is the one in the middle that counts.
    if (moves.length > 0) pace.push(ms);
    if (pace.length === 60) {
      if (saving < 3 && [...pace].sort((a, b) => a - b)[30] > TOO_SLOW) saveMore();
      else pace = [];
    }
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
      for (const gun of piece.parts.get('gun') ?? []) gun.rotation.x = piece.lift;
      // Plates come up out of the ground, and sandbags fall into place.
      for (const [name, wanted] of [['plates', unit.guard], ['bags', unit.dugIn]] as const) {
        const [now, goal] = [piece.up[name], wanted ? 1 : 0];
        const next = goal > now ? min(goal, now + ms / 260) : max(goal, now - ms / 160);
        if (next !== now) busy = true;
        piece.up[name] = next;
        piece[name].visible = next > 0;
        piece[name].position.y = name === 'plates' ? 0.45 * (ease(next) - 1) : goal ? 1.6 * (1 - next * next) : 0;
        if (name === 'bags' && !goal) piece.bags.scale.set(0.9 * (1 + (1 - next) * 0.3), next + 0.01, 0.86 * (1 + (1 - next) * 0.3));
        else if (name === 'bags') piece.bags.scale.set(0.9, 1, 0.86);
      }
    }
    const ended = moves.filter((move) => (move.age += ms) >= move.length);
    // What a move begins, such as a shot, waits for the next picture.
    for (const move of [...moves]) if (move.age >= 0) move.run(min(move.age, move.length));
    moves = moves.filter((move) => !ended.includes(move));
    ended.forEach((move) => move.done?.());
    if (effects.step(ms)) busy = true;
    renderer.render(scene, camera);
    if (busy || moves.length > 0) request = requestAnimationFrame(draw);
    else running = false;
  }

  const move: World['move'] = (piece, length, run, { delay = 0, done } = {}) => {
    moves.push({ piece, length, run, done, age: -delay });
    wake();
  };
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

  const usualSize = () => {
    const sizes = [...pieces.values()].map((p) => p.size).sort((a, b) => a - b);
    return sizes[Math.floor(sizes.length / 2)] ?? min((row(true).z - row(false).z) * 0.24, width * 0.09);
  };
  const world: World = {
    effects, move, later, targetAt, spotOf, muzzleAt, row,
    get size() { return usualSize(); },
    get edge() { return { x: width / 2, z: height / sin(TILT) / 2 }; },
    units: (mine) => [...pieces.values()].filter((p) => p.unit.mine === mine),
    piece: (id) => pieces.get(id),
    invite(key, mine, size) {
      const guest = figure(key, nationOf(mine));
      guest.body.scale.setScalar(size);
      scene.add(guest.body);
      return guest;
    },
    dismiss: ({ body }) => void scene.remove(body),
    veil(colour, strength) {
      for (const { sheet } of veils) sheet.visible = strength > 0.001;
      veil.color.set(colour);
      veil.opacity = strength * 0.6;
      // Only night takes the light away.
      const dark = veil.color.getHSL({ h: 0, s: 0, l: 0 }).l < 0.3 ? strength : 0;
      sun.intensity = light.sun * (1 - 0.65 * dark);
      sky.intensity = light.sky * (1 - 0.45 * dark);
    },
  };
  /** Where units stood that are gone, for what they do as they fall. */
  const graves = new Map<string, Piece>();
  const wetAt = (id: TargetId) => pieces.get(id)?.unit.type === 'naval';
  const aimed = (ids: TargetId[]) => ids.flatMap((id) => { const at = targetAt(id); return at ? [{ at, wet: wetAt(id) }] : []; });

  function shake(piece: Piece, strong = 1): void {
    move(piece, 300, (ms) => {
      const k = strong * (1 - ms / 300);
      piece.body.position.x += sin(ms / 14) * 0.09 * k;
      piece.body.rotation.z += sin(ms / 19) * 0.12 * k;
    });
  }

  /** From its own side of the board into its place, each in its own way. */
  function arrive(piece: Piece): void {
    const { body, unit, parts, size, at, rest, model } = piece;
    const back = unit.mine ? 1 : -1;
    const straight = turnTo(rest, unit.mine ? 0 : PI);
    if (unit.type === 'air') return move(piece, 620, (ms) => {
      const k = 1 - over(ms, 0, 620);
      body.position.add(new Vector3(-back * k * 1.4, k * 1.5, back * k * 5));
      body.rotation.x += k * -0.35;
      body.rotation.z = k * back * 0.7;
      spin({ parts } as Figure, ms);
    });
    if (FIXED.has(model) || model === 'submarine-i-19') {
      // Dug out of the ground, or up from the deep.
      const wet = unit.type === 'naval';
      move(piece, 420, (ms) => { body.position.y -= (1 - over(ms, 0, 400)) * (wet ? 0.6 : 0.9); if (wet) body.rotation.x += (1 - over(ms, 0, 420)) * 0.3; });
      for (const delay of [0, 160]) later(delay, () => effects.puff(at.clone().setY(size * 0.12), size, wet ? 'spray' : 'dust', 12));
      return;
    }
    if (model === '101st-airborne') {
      for (const i of [-1, 0, 1]) {
        const jumper = world.invite('parachutist', unit.mine, size * 0.8);
        const to = at.clone().add(new Vector3(i * 0.5 * size, 0.1 * size, abs(i) * -0.25 * size));
        travel(world, jumper, [to.clone().add(new Vector3(i * 0.5 * size, 3.4 * size, 0)), to], [0, 400], { smooth: false });
        jumper.body.rotation.y = 0;
      }
      return move(piece, 420, (ms) => { body.scale.setScalar(ms < 390 ? 1e-3 : 1); });
    }
    const [far, wet] = [unit.type === 'infantry' ? 2.6 : 3.2, unit.type === 'naval'];
    const bob = unit.type === 'infantry' && !GLIDES.has(model) ? 0.13 : 0.02;
    move(piece, 420, (ms) => {
      const k = 1 - over(ms, 0, 400);
      body.position.z += back * k * far;
      body.position.y += (k > 0.02 ? abs(sin(ms / 50)) : 0) * bob;
      body.rotation.y = rest + straight * clamp(k * 2.5);
    });
    for (let i = 0; i < 4; i++) later(i * 100, () => effects.puff(at.clone().add(new Vector3(0, 3, back * (1 - over(i * 100, 0, 400)) * far * size)), size * 0.7, wet ? 'spray' : 'dust', 7));
  }

  /** It goes down from wherever it is, which for an aircraft can be far from its base. */
  function fall(piece: Piece): void {
    const { body, unit, size } = piece;
    const [from, turned] = [body.position.clone(), body.rotation.clone()];
    effects.boom(spotOf(piece), size, 2.4, unit.type === 'naval');
    for (const mesh of piece.meshes) mesh.material = materials.suppressed;
    piece.ring.visible = false;
    piece.group.remove(piece.plates, piece.bags);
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

  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(battle);

  return {
    sync(units) {
      const box = battle.getBoundingClientRect();
      for (const [id, piece] of pieces) if (!units.some((u) => u.id === id)) { removePiece(piece); pieces.delete(id); graves.set(id, piece); }
      for (const unit of units) {
        let piece = pieces.get(unit.id);
        const fresh = !piece || piece.model !== modelKey(unit.card, unit.type);
        if (fresh) {
          if (piece) removePiece(piece);
          pieces.set(unit.id, (piece = newPiece(unit)));
        }
        const hidden = unit.state === 'concealed';
        if (hidden && piece!.unit.state !== 'concealed') effects.cloud(piece!.at.clone().setY(3), piece!.size, 'haze', 700, { count: 12 });
        piece!.unit = unit;
        for (const mesh of piece!.meshes) {
          mesh.material = materials[unit.state];
          mesh.castShadow = !hidden;
        }
        for (const line of piece!.lines) line.visible = !hidden && saving < 3;
        piece!.ring.visible = unit.ring !== null;
        if (unit.ring) piece!.ring.material.color.set(RINGS[unit.ring]);
        place(piece!, box, fresh);
      }
      wake();
    },
    play(events, coming, seat) {
      // The cards of the other side are held up to be read, and take effect when that is over.
      const strike = (name: SceneName, mine: boolean) => max(SCENES[name], mine ? 0 : THEIR_CARD);
      const all = [...pieces.values()].map((p) => p.size);
      const usual = all.length > 0 ? all[0] : usualSize();
      for (const event of events) {
        const piece = 'unit' in event ? pieces.get(event.unit) : undefined;
        switch (event.type) {
          case 'cardPlayed':
            if (isScene(event.card)) playScene(world, event.card, event.seat === seat, event.target, reached(coming).all, strike(event.card, event.seat === seat));
            break;
          case 'directiveUsed': {
            const mine = event.seat === seat;
            const leader = (mine ? nations.mine : nations.theirs) as SceneName;
            playScene(world, leader, mine, event.target, reached(coming).all, SCENES[leader]);
            break;
          }
          case 'abilityUsed': {
            const [by, targets] = [piece ?? graves.get(event.unit), aimed(reached(coming).hurt)];
            if (piece) attack(world, piece, attackOf(event.card), targets);
            else if (by) for (const { at } of targets) effects.thrown(by.at.clone().setY(0.4 * by.size), at, by.size, 560, { arc: 1.8, size: 0.15 });
            break;
          }
          case 'attacked':
            if (piece) attack(world, piece, attackOf(piece.unit.card), aimed([event.target]));
            break;
          case 'ambushed': {
            const target = targetAt(event.target);
            if (piece && target) ambush(world, piece, target);
            break;
          }
          case 'damaged': {
            const [target, hit] = [targetAt(event.target), pieces.get(event.target)];
            if (target) effects.boom(target, hit?.size ?? usual, min(2.2, event.amount / 3), hit?.unit.type === 'naval');
            if (hit) shake(hit, min(2, 0.6 + event.amount / 4));
            break;
          }
          case 'restored': {
            const [target, one] = [targetAt(event.target), pieces.get(event.target)];
            if (!target) break;
            effects.puff(target, one?.size ?? usual, 'good');
            effects.ring(target.clone().setY(4), one?.size ?? usual, 'good', 1.3, 460);
            break;
          }
          case 'unitDeployed':
            if (piece) arrive(piece);
            break;
          case 'unitDestroyed':
            if (piece) fall(piece);
            break;
          case 'keywordLost':
            if (piece && event.keyword === 'dugIn') { effects.puff(piece.at.clone().setY(piece.size * 0.3), piece.size, 'dust', 14); shake(piece); }
            break;
          case 'suppressed':
            if (!piece) break;
            for (let i = 0; i < 4; i++) effects.puff(piece.at.clone().add(new Vector3(cos(i * 1.6), 0.1, sin(i * 1.6)).multiplyScalar(piece.size * 0.7)), piece.size * 0.45, 'dust', 6);
            shake(piece, 0.6);
            break;
          case 'buffed':
          case 'readied': {
            if (!piece) break;
            const weaker = event.type === 'buffed' && event.strength < 0;
            // Strength shines like fire, toughness green, and what a unit can do from now on white.
            const kinds: Kind[] = event.type === 'readied' ? ['signal'] : weaker ? ['snow'] : [...(event.strength > 0 ? ['sparks' as const] : []), ...(event.toughness > 0 ? ['good' as const] : []), ...(event.keywords.length > 0 ? ['signal' as const] : [])];
            kinds.forEach((kind, i) => {
              effects.puff(piece.at.clone().setY(piece.size * 0.2), piece.size, kind, 8);
              effects.ring(piece.at.clone().setY(4), piece.size, kind, 1.25 + i * 0.25, 380, i * 70);
            });
            move(piece, 340, (ms) => { piece.body.position.y += sin((ms / 340) * PI) * (weaker ? -0.12 : 0.4); });
            break;
          }
          case 'returned':
            if (piece) move(piece, Infinity, (ms) => { piece.group.position.z += (piece.unit.mine ? 1 : -1) * (ms / 320) ** 2 * piece.size * 3; piece.group.scale.setScalar(piece.size * (1 - 0.4 * clamp(ms / 320))); });
        }
      }
      if (events.length > 0) wake();
    },
    close() {
      cancelAnimationFrame(request);
      observer.disconnect();
      effects.dispose();
      for (const { shape, line } of shapes.values()) { shape.dispose(); line?.dispose(); }
      for (const material of [...Object.values(materials), ink, veil]) material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
