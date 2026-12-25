/**
 * Draws the pictures on the cards, in a browser. `make.ts` opens this page and saves what it draws; opened by hand it
 * shows them all, which helps while changing `pictures.ts`.
 */
import { BackSide, Box3, Color, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshToonMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Vector3, WebGLRenderer } from 'three';
import { content } from '../src/content';
import { Kit } from '../src/ui/battle/models/kit';
import { coloursOf, newLook, outlineOf } from '../src/ui/battle/models/looks';
import type { Nation } from '../src/ui/battle/models/marks';
import { makeModel, modelKey } from '../src/ui/battle/models/units';
import { portrait, SCENES, type Actor, type Far, type Picture, type Puff } from './pictures';
import { BUSTS } from './leaders';
import { THINGS } from './things';

const { PI, sin, tan, min, max } = Math;
const VIEW = (34 * PI) / 180;
/** Drawn twice as large as it is kept, so that every line is smooth. */
const FINE = 2;

/* ---------- Colours of the day ---------- */

type Time = NonNullable<Picture['time']>;
const TIMES: Record<Time, { sky: string[]; sun: number; sunny: number; shade: number; under: number; tint: string; dim: number }> = {
  day: { sky: ['#7fb8c9', '#9fcbd2', '#c3dccf', '#e6e2be'], sun: 0xfff3da, sunny: 2.6, shade: 1.1, under: 0xcfc39a, tint: '#ffffff', dim: 0 },
  dawn: { sky: ['#6d93a8', '#a9b3a5', '#e9bd8b', '#ffd98f'], sun: 0xffdcae, sunny: 2.6, shade: 1, under: 0xd8a878, tint: '#ffb56b', dim: 0.16 },
  dusk: { sky: ['#5a4a5e', '#96584f', '#d1754b', '#f3ae5c'], sun: 0xffbf86, sunny: 2.5, shade: 0.85, under: 0xa86a4c, tint: '#7c3a34', dim: 0.32 },
  night: { sky: ['#121c2c', '#1a2a3d', '#27405a', '#3b5a72'], sun: 0xbfd4f5, sunny: 1.7, shade: 0.75, under: 0x31465c, tint: '#14233a', dim: 0.58 },
};
const GROUNDS: Record<Picture['place'], string> = { land: '#bdb062', desert: '#dfbd78', snow: '#e9eff0', sea: '#4a93a4', sky: '#cfe3da', mud: '#9a875c', table: '#8b5d38', poster: '' };

const mix = (a: string, b: string, k: number): string => `#${new Color(a).lerp(new Color(b), k).getHexString()}`;
/** The same numbers every time, so that a picture only changes when somebody changes it. */
function dice(name: string): () => number {
  let seed = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) || 1;
  return () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
}

/* ---------- What is behind ---------- */

type Pen = CanvasRenderingContext2D;
/** A strip of land against the sky, from a function of the way across. */
function ridge(pen: Pen, w: number, h: number, colour: string, at: (k: number) => number, steps = 60): void {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.moveTo(0, h);
  for (let i = 0; i <= steps; i++) pen.lineTo((i / steps) * w, at(i / steps));
  pen.lineTo(w, h);
  pen.fill();
}
const FARS: Record<Far, (pen: Pen, w: number, h: number, line: number, colours: string[], roll: () => number) => void> = {
  nothing: () => {},
  hills(pen, w, h, line, [far, near], roll) {
    const [a, b] = [roll() * 6, roll() * 6];
    ridge(pen, w, h, far, (k) => line - h * (0.075 + 0.04 * sin(k * 7 + a) + 0.018 * sin(k * 17 + b)));
    ridge(pen, w, h, near, (k) => line - h * (0.03 + 0.024 * sin(k * 5 + b)));
  },
  dunes(pen, w, h, line, [far, near], roll) {
    const [a, b] = [roll(), roll()];
    const dune = (k: number, wide: number, off: number) => { const p = (k / wide + off) % 1; return p < 0.68 ? (p / 0.68) ** 1.6 : ((1 - p) / 0.32) ** 0.8; };
    ridge(pen, w, h, far, (k) => line - h * (0.02 + 0.095 * dune(k, 0.62, a)), 160);
    ridge(pen, w, h, near, (k) => line - h * (0.005 + 0.05 * dune(k, 0.41, b)), 160);
  },
  mountains(pen, w, h, line, [far, near], roll) {
    const tops = Array.from({ length: 9 }, () => 0.08 + roll() * 0.14);
    ridge(pen, w, h, far, (k) => { const i = k * 7.99; const f = i % 1; return line - h * (tops[Math.floor(i)] * (1 - f) + tops[Math.floor(i) + 1] * f); }, 8);
    ridge(pen, w, h, near, (k) => line - h * (0.03 + 0.02 * sin(k * 9)));
  },
  forest(pen, w, h, line, [far, near], roll) {
    for (const [colour, tall, count] of [[far, 0.15, 30], [near, 0.1, 38]] as const) {
      pen.fillStyle = colour;
      pen.fillRect(0, line - h * 0.02, w, h);
      for (let i = 0; i <= count; i++) {
        const [x, t] = [((i + roll() * 0.7) / count) * w, h * tall * (0.6 + roll() * 0.6)];
        for (let n = 0; n < 3; n++) { const [y, r] = [line - t * (0.25 + n * 0.25), t * (0.3 - n * 0.07)]; pen.beginPath(); pen.moveTo(x - r, y); pen.lineTo(x, y - t * 0.42); pen.lineTo(x + r, y); pen.fill(); }
      }
    }
  },
  ruins(pen, w, h, line, [far, near], roll) {
    for (const [colour, tall, count] of [[far, 0.19, 11], [near, 0.11, 9]] as const) {
      pen.fillStyle = colour;
      pen.fillRect(0, line - h * 0.012, w, h);
      for (let i = 0; i < count; i++) {
        const [x, wide, t] = [(i / count) * w, (w / count) * (0.55 + roll() * 0.35), h * tall * (0.45 + roll() * 0.75)];
        const teeth = [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => [x + wide * k, line - t * (0.6 + roll() * 0.4)]);
        pen.beginPath(); pen.moveTo(x, line); for (const [a, b] of teeth) pen.lineTo(a, b); pen.lineTo(x + wide, line); pen.fill();
        pen.save(); pen.globalCompositeOperation = 'destination-out'; pen.globalAlpha = 0.35;
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (roll() > 0.3) pen.fillRect(x + wide * (0.14 + a * 0.28), line - t * (0.5 - b * 0.18), wide * 0.13, t * 0.1);
        pen.restore();
      }
    }
  },
  city(pen, w, h, line, [far, near], roll) {
    for (const [colour, tall, count] of [[far, 0.16, 18], [near, 0.09, 24]] as const) {
      pen.fillStyle = colour;
      pen.fillRect(0, line - h * 0.02, w, h);
      for (let i = 0; i < count; i++) {
        const [x, wide, t] = [(i / count) * w, (w / count) * (0.7 + roll() * 0.5), h * tall * (0.4 + roll() * 0.7)];
        pen.fillRect(x, line - t, wide, t);
        if (roll() > 0.6) { pen.beginPath(); pen.moveTo(x, line - t); pen.lineTo(x + wide / 2, line - t * 1.5); pen.lineTo(x + wide, line - t); pen.fill(); }
      }
    }
    // A dome among the roofs.
    pen.fillStyle = far;
    pen.beginPath(); pen.arc(w * 0.24, line - h * 0.17, h * 0.055, PI, 0); pen.fill();
    pen.fillRect(w * 0.24 - h * 0.05, line - h * 0.172, h * 0.1, h * 0.18); pen.fillRect(w * 0.24 - h * 0.006, line - h * 0.265, h * 0.012, h * 0.06);
  },
  factory(pen, w, h) {
    // Inside a hall: a roof of steel and glass.
    pen.fillStyle = '#54503f'; pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#e7d9a4';
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) pen.fillRect(w * (0.02 + i * 0.111), h * (0.05 + r * 0.17), w * 0.09, h * 0.14);
    pen.strokeStyle = '#2f2e27'; pen.lineWidth = h * 0.014;
    for (let i = 0; i <= 6; i++) { pen.beginPath(); pen.moveTo((i / 6) * w, 0); pen.lineTo((i / 6) * w, h); pen.stroke(); }
    pen.beginPath(); for (let i = 0; i <= 12; i++) pen.lineTo((i / 12) * w, h * (i % 2 ? 0.02 : 0.1)); pen.stroke();
  },
  islands(pen, w, h, line, [far], roll) {
    const [a, b] = [0.12 + roll() * 0.2, 0.66 + roll() * 0.2];
    ridge(pen, w, h, far, (k) => line - h * (0.11 * max(0, 1 - (k - a) ** 2 / 0.022) + 0.07 * max(0, 1 - (k - b) ** 2 / 0.03)), 120);
  },
  cliffs(pen, w, h, line, [far, near], roll) {
    const jag = Array.from({ length: 40 }, () => roll() * 0.012);
    ridge(pen, w, h, far, (k) => line - h * (k < 0.55 ? 0.12 - k * 0.05 + jag[Math.floor(k * 39)] : max(0, 0.09 - (k - 0.55) * 0.9)), 80);
    ridge(pen, w, h, near, (k) => line - h * (k < 0.55 ? 0.022 : max(0, 0.02 - (k - 0.55) * 0.3)), 80);
  },
};

function backdrop(pen: Pen, w: number, h: number, line: number, { place, time = 'day', far = 'nothing', beams = 0, ground: poster = '' }: Picture, roll: () => number): void {
  if (place === 'poster') {
    pen.fillStyle = poster;
    pen.fillRect(0, 0, w, h);
    for (const [r, k] of [[0.56, 0.14], [0.45, 0.32]]) { pen.fillStyle = mix(poster, '#f3dfae', k); pen.beginPath(); pen.arc(w / 2, h * 0.46, h * r, 0, 2 * PI); pen.fill(); }
    return;
  }
  const { sky, tint, dim } = TIMES[time];
  const bands = 9;
  const top = place === 'sky' ? h : min(h, max(line, h * 0.3));
  for (let i = 0; i < bands; i++) {
    const k = (i / (bands - 1)) * (sky.length - 1);
    const n = min(sky.length - 2, Math.floor(k));
    pen.fillStyle = mix(sky[n], sky[n + 1], k - n);
    // Bands that lean a little, as if painted with a wide brush.
    pen.beginPath(); pen.moveTo(0, (top * i) / bands + h * 0.03); pen.quadraticCurveTo(w / 2, (top * i) / bands - h * 0.03, w, (top * i) / bands + h * 0.02); pen.lineTo(w, h); pen.lineTo(0, h); pen.fill();
  }
  if (time === 'night') { pen.fillStyle = '#dfe8ea'; for (let i = 0; i < 40; i++) { const r = h * (0.0015 + roll() * 0.0025); pen.fillRect(roll() * w, roll() * top * 0.9, r * 2, r * 2); } pen.beginPath(); pen.arc(w * 0.83, h * 0.16, h * 0.055, 0, 2 * PI); pen.fill(); pen.fillStyle = sky[1]; pen.beginPath(); pen.arc(w * 0.857, h * 0.145, h * 0.048, 0, 2 * PI); pen.fill(); }
  if (time === 'dusk' || time === 'dawn') { pen.fillStyle = time === 'dusk' ? '#ffd27a' : '#fff0c0'; pen.beginPath(); pen.arc(w * 0.76, min(line, h * 0.8) - h * 0.07, h * 0.085, 0, 2 * PI); pen.fill(); }
  // Clouds, flat underneath.
  const cloud = mix(sky[3], time === 'night' ? '#6f8aa0' : '#fffaf0', time === 'night' ? 0.25 : 0.6);
  for (let i = 0; i < (place === 'sky' ? 7 : 3); i++) {
    const [x, y, s] = [roll() * w, (place === 'sky' ? 0.12 + roll() * 0.85 : 0.08 + roll() * 0.4) * (place === 'sky' ? h : top), h * (0.05 + roll() * 0.07) * (place === 'sky' ? 1.35 : 0.8)];
    pen.fillStyle = cloud;
    pen.beginPath(); pen.arc(x, y, s * 0.62, PI, 0); pen.arc(x + s * 0.95, y, s * 0.86, PI, 0); pen.arc(x + s * 2, y, s * 0.55, PI, 0); pen.fill();
    pen.fillRect(x - s * 0.8, y - s * 0.02, s * 3.6, s * 0.16);
  }
  pen.fillStyle = 'rgb(255 244 200 / 0.32)';
  for (let i = 0; i < beams; i++) { const [x, lean] = [w * (0.12 + (i / max(1, beams)) * 0.8), (roll() - 0.5) * w * 0.7]; pen.beginPath(); pen.moveTo(x - h * 0.008, line); pen.lineTo(x + lean - h * 0.07, -h * 0.05); pen.lineTo(x + lean + h * 0.07, -h * 0.05); pen.lineTo(x + h * 0.008, line); pen.fill(); }
  if (place === 'sky') return;

  const ground = mix(GROUNDS[place], tint, dim);
  const haze = sky[3];
  const layer = document.createElement('canvas');
  Object.assign(layer, { width: w, height: h });
  FARS[far](layer.getContext('2d')!, w, h, line, [mix(ground, haze, 0.55), mix(mix(ground, '#2b3a2a', place === 'desert' || place === 'sea' ? 0.12 : 0.3), haze, 0.2)], roll);
  pen.drawImage(layer, 0, 0);
  if (far === 'factory') { pen.fillStyle = '#8a8066'; pen.fillRect(0, line, w, h); pen.strokeStyle = '#6d6550'; pen.lineWidth = h * 0.006; for (let i = -8; i <= 8; i++) { pen.beginPath(); pen.moveTo(w / 2 + i * w * 0.05, line); pen.lineTo(w / 2 + i * w * 0.4, h); pen.stroke(); } return; }
  if (place === 'table') { pen.fillStyle = '#3c4a3e'; pen.fillRect(0, 0, w, h); pen.fillStyle = '#485748'; for (let i = 0; i < 8; i++) pen.fillRect((i / 8) * w, 0, w / 17, h); }
  for (let i = 0; i < 5; i++) {
    const k = (i / 5) ** 1.7;
    pen.fillStyle = mix(mix(ground, haze, 0.22), mix(ground, '#1b1d18', place === 'snow' ? 0.05 : 0.1), i / 4);
    const y = line + (h - line) * k;
    pen.beginPath(); pen.moveTo(0, y); pen.quadraticCurveTo(w * 0.4, y + (h - line) * 0.05 * i * 0.6, w, y); pen.lineTo(w, h); pen.lineTo(0, h); pen.fill();
  }
  // Waves, tufts of grass, stones or the grain of a table, smaller the farther away.
  pen.lineCap = 'round';
  for (let i = 0; i < (place === 'sea' ? 60 : place === 'table' ? 14 : 34); i++) {
    const k = roll() ** 0.8;
    const [x, y, s] = [roll() * w, line + (h - line) * (0.03 + k * 0.97), h * (0.008 + 0.05 * k)];
    pen.lineWidth = max(1, s * 0.13);
    pen.strokeStyle = place === 'sea' ? mix(ground, roll() > 0.4 ? '#eaf6f4' : '#173c48', 0.45) : mix(ground, place === 'snow' ? '#7f9fae' : '#1b1d18', place === 'table' ? 0.2 : 0.32);
    pen.beginPath();
    if (place === 'sea') { pen.moveTo(x - s, y); pen.quadraticCurveTo(x - s * 0.5, y - s * 0.35, x, y); pen.quadraticCurveTo(x + s * 0.5, y + s * 0.3, x + s, y); }
    else if (place === 'table') { pen.moveTo(x - w * 0.3, y); pen.lineTo(x + w * 0.3, y); }
    else if (place === 'land') for (const a of [-0.5, 0, 0.5]) { pen.moveTo(x, y); pen.lineTo(x + a * s * 0.6, y - s * 0.6); }
    else { pen.moveTo(x - s * 0.7, y); pen.quadraticCurveTo(x, y - s * 0.3, x + s * 0.7, y); }
    pen.stroke();
  }
}

/* ---------- The figures ---------- */

const PUFFS: Record<Puff['of'], { colours: number[]; bright?: boolean }> = {
  fire: { colours: [0xfff3b0, 0xffcf4d, 0xff9a3c, 0xe2562d], bright: true },
  smoke: { colours: [0x4a4a45, 0x5d5c55, 0x74726a] },
  dust: { colours: [0xcdb886, 0xb9a373] },
  spray: { colours: [0xf2f9f8, 0xcfe6ea] },
  snow: { colours: [0xffffff, 0xeef4f6] },
  haze: { colours: [0xe9e7dc, 0xd3d0c2, 0xf4f2ea] },
  steam: { colours: [0xffffff, 0xe3e6e2] },
};

const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;

function build(scene: Scene, look: ReturnType<typeof newLook>, { model, nation, x = 0, y = 0, z = 0, turn = 0, size = 1, nose = 0, lean = 0, ink = 0.026 }: Actor, usual: Nation): Group {
  const whose = nation ?? usual;
  const card = content.cards[model];
  const bust = BUSTS[model];
  const built = new Kit();
  bust?.build(built);
  const { kit, height, lift = 0.3 } = (bust && { kit: built, height: 0, lift: 0 }) ?? THINGS[model]?.(whose) ?? makeModel(card?.kind === 'unit' ? modelKey(card.id, card.type) : model, whose);
  const body = new Group();
  const add = (parent: Group, part: Kit) => {
    const own = Object.fromEntries(Object.entries(bust?.colours ?? {}).map(([stuff, hex]) => [stuff, new Color(hex)]));
    const mesh = new Mesh(part.build({ ...coloursOf(whose), ...own }), look.materials.plain);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    const line = outlineOf(part, ink);
    if (line) parent.add(new Mesh(line, look.line));
  };
  add(body, kit);
  for (const { name, pivot, kit: part } of kit.moving) {
    const group = new Group();
    group.position.copy(pivot);
    if (name === 'gun') group.rotation.x = lift;
    add(group, part);
    body.add(group);
  }
  body.rotation.order = 'YXZ';
  body.rotation.set(nose, PI + turn, lean);
  body.scale.setScalar(size);
  // Aircraft hang in the air on the board. Here the picture says how high they are.
  body.position.set(x, y + (height > 0.5 ? 0 : height * size), z);
  scene.add(body);
  return body;
}

function puff(scene: Scene, look: ReturnType<typeof newLook>, { of, x = 0, y = 0, z = 0, size = 0.2, count = 10, wide = 0.5, high = 0.4 }: Puff, roll: () => number): void {
  const shape = new IcosahedronGeometry(1, 2);
  const { colours, bright } = PUFFS[of];
  const line = new MeshBasicMaterial({ color: bright ? 0x8c2d17 : 0x1b1d18, side: BackSide });
  for (let i = 0; i < count; i++) {
    const colour = colours[Math.floor(roll() * colours.length)];
    const ball = new Mesh(shape, bright ? new MeshBasicMaterial({ color: colour }) : new MeshToonMaterial({ color: colour, gradientMap: look.materials.plain.gradientMap }));
    const r = size * (0.6 + roll() * 0.75);
    ball.position.set(x + (roll() - 0.5) * 2 * wide, max(y + roll() * high, r * 0.3), z + (roll() - 0.5) * 2 * wide);
    ball.scale.set(r, r * (0.85 + roll() * 0.3), r);
    const around = new Mesh(shape, line);
    around.position.copy(ball.position);
    around.scale.copy(ball.scale).addScalar(min(0.022, size * 0.16));
    scene.add(ball, around);
  }
}

export async function draw(name: string, picture: Picture, nation: Nation, w: number, h: number): Promise<HTMLCanvasElement> {
  const roll = dice(name);
  const [W, H] = [w * FINE, h * FINE];
  const { sun: sunColour, sunny, shade, under } = TIMES[picture.time ?? 'day'];
  const look = newLook();
  const scene = new Scene();
  look.sun.color.set(sunColour);
  look.sun.intensity = sunny;
  look.sky.intensity = shade;
  look.sky.groundColor.set(under);
  scene.add(look.sun, look.sky, look.sun.target);

  const bodies = picture.actors.map((actor) => ({ actor, body: build(scene, look, actor, nation) }));
  scene.updateMatrixWorld(true);
  const tilt = ((picture.from ?? 11) * 0.72 * PI) / 180;
  const camera = new PerspectiveCamera((VIEW * 180) / PI, W / H, 0.1, 200);
  // Always in the same direction: only the place is looked for from which everything fits.
  const ahead = new Vector3(0, -sin(tilt), -Math.cos(tilt));
  const up = new Vector3(0, Math.cos(tilt), -sin(tilt));
  const points: Vector3[] = [];
  for (const { actor, body } of bodies) {
    if (actor.extra) continue;
    body.traverse((thing) => {
      if (!(thing instanceof Mesh) || thing.material !== look.materials.plain) return;
      const box = new Box3().setFromObject(thing, true);
      const at = thing.geometry.getAttribute('position');
      for (let i = 0; i < at.count; i += max(1, Math.floor(at.count / 400))) {
        const point = new Vector3().fromBufferAttribute(at, i).applyMatrix4(thing.matrixWorld);
        if (point.y >= (actor.above ?? -Infinity)) points.push(point);
      }
      if (actor.above === undefined) points.push(box.min, box.max);
    });
  }
  const room = picture.room ?? 0.9;
  const [tall, across] = [tan(VIEW / 2) * room, tan(VIEW / 2) * room * (W / H)];
  const eye = new Vector3(0, 2, 12);
  for (let i = 0; i < 40; i++) {
    // How far everything reaches to each side, seen from here.
    const seen = points.map((p) => { const d = p.clone().sub(eye); const deep = d.dot(ahead); return [d.x / deep, d.dot(up) / deep, deep]; });
    const [left, right, low, high] = [min(...seen.map((s) => s[0])), max(...seen.map((s) => s[0])), min(...seen.map((s) => s[1])), max(...seen.map((s) => s[1]))];
    const deep = seen.reduce((sum, s) => sum + s[2], 0) / seen.length;
    eye.x += ((left + right) / 2) * deep;
    eye.addScaledVector(up, ((low + high) / 2 + tall * 0.03) * deep);
    eye.addScaledVector(ahead, (1 - max((right - left) / 2 / across, (high - low) / 2 / tall)) * deep * 0.8);
  }
  camera.position.copy(eye);
  camera.lookAt(eye.clone().add(ahead));
  camera.updateMatrixWorld();

  for (const cloud of picture.puffs ?? []) puff(scene, look, cloud, roll);
  const flat = picture.place !== 'sky' && picture.place !== 'poster';
  if (flat) {
    const floor = new Mesh(new PlaneGeometry(200, 200).rotateX(-PI / 2), new ShadowMaterial({ opacity: picture.place === 'sea' ? 0.16 : 0.3 }));
    floor.receiveShadow = true;
    scene.add(floor);
  }
  look.sun.position.set(-3.2, 6.5, 4.2).multiplyScalar(2);
  look.sun.shadow.mapSize.set(2048, 2048);
  Object.assign(look.sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
  look.sun.shadow.normalBias = 0.02;
  look.sun.shadow.camera.updateProjectionMatrix();
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.render(scene, camera);

  const large = document.createElement('canvas');
  Object.assign(large, { width: W, height: H });
  const pen = large.getContext('2d')!;
  const horizon = H * (0.5 - tan(tilt) / tan(VIEW / 2) / 2);
  backdrop(pen, W, H, horizon, picture, roll);
  pen.drawImage(renderer.domElement, 0, 0);
  for (const { actor, body } of bodies) {
    if (actor.model !== 'searchlight') continue;
    const at = body.getWorldPosition(new Vector3()).project(camera);
    const [x, y] = [((at.x + 1) / 2) * W, ((1 - at.y) / 2) * H];
    pen.fillStyle = 'rgb(255 244 200 / 0.45)';
    pen.beginPath(); pen.moveTo(x, y - H * 0.008); pen.lineTo(W, y - H * 0.2); pen.lineTo(W, y + H * 0.02); pen.lineTo(x, y + H * 0.008); pen.fill();
  }
  pen.fillStyle = '#ffffff';
  for (let i = 0; i < (picture.flakes ?? 0); i++) { pen.beginPath(); pen.arc(roll() * W, roll() * H, H * (0.004 + roll() * 0.009), 0, 2 * PI); pen.fill(); }

  const small = document.createElement('canvas');
  Object.assign(small, { width: w, height: h });
  const last = small.getContext('2d')!;
  last.imageSmoothingQuality = 'high';
  last.drawImage(large, 0, 0, w, h);
  scene.traverse((thing) => { if (thing instanceof Mesh) thing.geometry.dispose(); });
  look.sun.shadow.map?.dispose();
  return small;
}

/* ---------- Every card ---------- */

export const SIZE = [480, 360] as const;
/** Every card by its name, and every leader as `leader-churchill`. */
export const names = [...Object.keys(content.cards), ...Object.keys(BUSTS).map((id) => `leader-${id}`)];
export async function drawCard(id: string): Promise<HTMLCanvasElement> {
  const leader = id.replace(/^leader-/, '');
  if (leader !== id) return draw(id, { place: 'poster', ground: BUSTS[leader]!.ground, from: 2, room: 0.98, actors: [{ model: leader, turn: 0.42, ink: 0.022, above: 0.14 }] }, leader as Nation, 320, 320);
  const card = content.cards[id];
  const own = card.pool in content.leaders ? (card.pool as Nation) : id === 'conscript' ? 'zhukov' : id === 'gi-squad' ? 'roosevelt' : 'neutral';
  return draw(id, card.kind === 'unit' ? portrait(id, card.type, card.pool) : SCENES[id], own, ...SIZE);
}
/** As the bytes of a file, for `make.ts`. */
export async function fileOf(canvas: HTMLCanvasElement, quality = 0.8): Promise<string> {
  const blob = await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('No picture'))), 'image/webp', quality));
  return btoa(Array.from(new Uint8Array(await blob.arrayBuffer()), (b) => String.fromCharCode(b)).join(''));
}
Object.assign(window, { studio: { names, drawCard, fileOf } });

if (!location.hash) {
  for (const id of names) {
    const figure = document.createElement('figure');
    figure.append(await drawCard(id), id);
    document.body.append(figure);
  }
}
