/** Smoke, fire, shells and bombs. All of them are small solid shapes that grow, fly and shrink, in every look. */
import { Color, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3, type Scene } from 'three';

interface Bit {
  from: Vector3;
  /** Where it is after `life`, before gravity. */
  move: Vector3;
  fall: number;
  size: [start: number, middle: number, end: number];
  /** Longer in the direction it flies, for shells and tracers. */
  long: number;
  age: number;
  life: number;
  colour: Color;
}

const MOST = 320;
const FIRE = [0xfff3b0, 0xffcf4d, 0xff9a3c, 0xe2562d].map((c) => new Color(c));
const SMOKE = [0x4a4a45, 0x6b6a62, 0x8a887d].map((c) => new Color(c));
const DUST = [0xb7a77c, 0x9c8d66].map((c) => new Color(c));
const SPRAY = [0xe8f4f4, 0xb9dbe2].map((c) => new Color(c));
const GOOD = [0x8fd18a, 0xd8f0b0].map((c) => new Color(c));
const COINS = [0xffd45c, 0xe8a92f].map((c) => new Color(c));
const SNOW = [0xffffff, 0xe6f1f6].map((c) => new Color(c));
const HAZE = [0xe9e7dc, 0xd3d0c2, 0xf4f2ea].map((c) => new Color(c));
const SPARKS = [0xfff6c4, 0xffd45c].map((c) => new Color(c));
const SIGNAL = [0xffffff, 0xffcf4d].map((c) => new Color(c));
/** What a cloud, a shower or a ring can be made of. */
const KINDS = { fire: FIRE, smoke: SMOKE, dust: DUST, spray: SPRAY, good: GOOD, coins: COINS, snow: SNOW, haze: HAZE, sparks: SPARKS, signal: SIGNAL };
export type Kind = keyof typeof KINDS;
const SHINES: Kind[] = ['fire', 'good', 'coins', 'sparks', 'signal'];
const SHELL = new Color(0xffc35a);
const BOMB = new Color(0x26261f);
const TRACER = new Color(0xffe28a);

export type Effects = ReturnType<typeof newEffects>;

export function newEffects(scene: Scene) {
  const shape = new IcosahedronGeometry(1, 1);
  // Fire shines by itself; smoke takes the light of the scene.
  const layers = { bright: new InstancedMesh(shape, new MeshBasicMaterial(), MOST), solid: new InstancedMesh(shape, new MeshLambertMaterial(), MOST) };
  const bits: Record<keyof typeof layers, Bit[]> = { bright: [], solid: [] };
  for (const mesh of Object.values(layers)) {
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
  }
  const any = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
  const around = (by: number) => (Math.random() - 0.5) * 2 * by;

  function add(layer: keyof typeof layers, from: Vector3, move: Vector3, size: Bit['size'], life: number, colour: Color, { delay = 0, fall = 0, long = 1 } = {}): void {
    if (bits[layer].length < MOST) bits[layer].push({ from: from.clone(), move, size, life, colour, fall, long, age: -delay });
  }

  /** `s` is the size of a unit's base on the screen, `power` how big the bang is. */
  return {
    boom(at: Vector3, s: number, power = 1, wet = false, delay = 0): void {
      const p = 0.6 + power * 0.4;
      for (let i = 0; i < 7; i++) add('bright', at, new Vector3(around(0.5), Math.random() * 0.7, around(0.5)).multiplyScalar(s * p), [0.12 * s * p, 0.34 * s * p, 0], 230 + Math.random() * 160, any(FIRE), { delay: delay + Math.random() * 60 });
      for (let i = 0; i < 9; i++) add('solid', at, new Vector3(around(0.75), 0.4 + Math.random() * 1.2, around(0.75)).multiplyScalar(s * p), [0.08 * s, 0.27 * s * p, 0], 520 + Math.random() * 380, any(wet ? SPRAY : SMOKE), { delay: delay + 60 + Math.random() * 90 });
      for (let i = 0; i < 8; i++) add('solid', at, new Vector3(around(1.6), 1 + Math.random(), around(1.6)).multiplyScalar(s * p), [0.06 * s, 0.05 * s, 0.03 * s], 460 + Math.random() * 200, any(wet ? SPRAY : DUST), { delay, fall: 2.2 * s * p });
    },
    flash(at: Vector3, direction: Vector3, s: number, size = 1, delay = 0): void {
      for (let i = 0; i < 4; i++) add('bright', at, direction.clone().multiplyScalar(s * (0.1 + i * 0.13) * size), [0.13 * s * size, (0.2 - i * 0.03) * s * size, 0], 130, FIRE[Math.min(i, 2)], { delay });
      for (let i = 0; i < 4; i++) add('solid', at, direction.clone().multiplyScalar(s * (0.3 + i * 0.12) * size).add(new Vector3(around(0.15) * s, 0.2 * s, around(0.15) * s)), [0.05 * s, 0.16 * s * size, 0], 420 + i * 60, any(SMOKE), { delay: delay + 40 });
    },
    /** A glowing shell on its way, with smoke behind it. `arc` is how high it goes. */
    shell(from: Vector3, to: Vector3, s: number, life: number, { arc = 0, size = 1, delay = 0 } = {}): void {
      const way = to.clone().sub(from);
      const r = 0.075 * s * size;
      add('bright', from, way.clone().add(new Vector3(0, arc * s, 0)), [r, r, r], life, SHELL, { delay, fall: arc * s, long: 2.6 });
      for (let i = 1; i < 9; i++) {
        const k = i / 9;
        const at = from.clone().addScaledVector(way, k).add(new Vector3(0, arc * s * 4 * k * (1 - k), 0));
        add('solid', at, new Vector3(0, 0.12 * s, 0), [0.05 * s, 0.085 * s * size, 0], 260, SMOKE[2], { delay: delay + k * life });
      }
    },
    bomb(from: Vector3, to: Vector3, s: number, life: number, delay = 0): void {
      add('solid', from, to.clone().sub(from), [0.11 * s, 0.11 * s, 0.11 * s], life, BOMB, { delay, long: 2.2 });
    },
    tracer(from: Vector3, to: Vector3, s: number, life: number, delay = 0): void {
      add('bright', from, to.clone().sub(from), [0.034 * s, 0.038 * s, 0.034 * s], life, TRACER, { delay, long: 6 });
    },
    /** Something that hangs in the air for a while. */
    cloud(at: Vector3, s: number, kind: Kind, life: number, { count = 10, wide = 0.9, high = 0.7, delay = 0 } = {}): void {
      for (let i = 0; i < count; i++) {
        const from = at.clone().add(new Vector3(around(wide * 0.6), Math.random() * high * 0.5, around(wide * 0.6)).multiplyScalar(s));
        add(SHINES.includes(kind) ? 'bright' : 'solid', from, new Vector3(around(0.4), high * (0.3 + Math.random() * 0.7), around(0.4)).multiplyScalar(s), [0.05 * s, (0.2 + Math.random() * 0.16) * s, 0], life * (0.65 + Math.random() * 0.35), any(KINDS[kind]), { delay: delay + Math.random() * life * 0.25 });
      }
    },
    /** Small things that fall from above over a place `wide` across: snow, coins, sparks. */
    shower(at: Vector3, s: number, kind: Kind, life: number, { count = 16, wide = 1, high = 2.4, size = 0.05, slant = 0, delay = 0 } = {}): void {
      for (let i = 0; i < count; i++) {
        const from = at.clone().add(new Vector3(around(wide), high * (0.6 + Math.random() * 0.5), around(wide * 0.7)).multiplyScalar(s));
        add(SHINES.includes(kind) ? 'bright' : 'solid', from, new Vector3(slant * s + around(0.2) * s, -from.y, around(0.2) * s), [size * s, size * s, size * s * 0.7], life * (0.5 + Math.random() * 0.4), any(KINDS[kind]), { delay: delay + Math.random() * life * 0.5, long: 1.01 });
      }
    },
    /** A ring that runs outwards along the ground. */
    ring(at: Vector3, s: number, kind: Kind, reach: number, life: number, delay = 0): void {
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        add(SHINES.includes(kind) ? 'bright' : 'solid', at, new Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(reach * s), [0.04 * s, 0.07 * s, 0.02 * s], life, KINDS[kind][i % 2], { delay });
      }
    },
    /** A torpedo just under the surface, with a white track behind it. */
    torpedo(from: Vector3, to: Vector3, s: number, life: number, delay = 0): void {
      const way = to.clone().sub(from).setY(0);
      add('solid', from.clone().setY(0.08 * s), way, [0.085 * s, 0.085 * s, 0.085 * s], life, BOMB, { delay, long: 3.6 });
      for (let i = 0; i < 14; i++) add('solid', from.clone().setY(0.04 * s).addScaledVector(way, i / 14), new Vector3(around(0.12), 0.06, around(0.12)).multiplyScalar(s), [0.05 * s, 0.1 * s, 0], 420, SPRAY[i % 2], { delay: delay + (i / 14) * life });
    },
    /** Something thrown or fired without a glow, such as a bottle or a satchel. */
    thrown(from: Vector3, to: Vector3, s: number, life: number, { arc = 1.2, size = 0.09, kind = 'smoke' as Kind, delay = 0 } = {}): void {
      add('solid', from, to.clone().sub(from).add(new Vector3(0, arc * s, 0)), [size * s, size * s, size * s], life, kind === 'smoke' ? BOMB : KINDS[kind][0], { delay, fall: arc * s, long: 1.6 });
    },
    puff(at: Vector3, s: number, kind: Kind = 'dust', count = 10): void {
      const colours = KINDS[kind];
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const move = kind === 'good' ? new Vector3(Math.cos(a) * 0.5, 1.2 + Math.random() * 0.6, Math.sin(a) * 0.5) : new Vector3(Math.cos(a) * 1.15, 0.15 + Math.random() * 0.2, Math.sin(a) * 1.15);
        add(kind === 'good' ? 'bright' : 'solid', at, move.multiplyScalar(s), [0.05 * s, (kind === 'good' ? 0.07 : 0.17) * s, 0], 420 + Math.random() * 160, any(colours));
      }
    },
    /** Moves everything on by `ms`. False when nothing is left in the air. */
    step(ms: number): boolean {
      const [place, at, turn, size, ahead] = [new Matrix4(), new Vector3(), new Quaternion(), new Vector3(), new Vector3(0, 0, 1)];
      for (const [name, mesh] of Object.entries(layers) as [keyof typeof layers, InstancedMesh][]) {
        bits[name] = bits[name].filter((bit) => (bit.age += ms) < bit.life);
        let shown = 0;
        for (const { age, life, from, move, fall, size: [start, middle, end], long, colour } of bits[name]) {
          if (age < 0) continue;
          const k = age / life;
          // Things that are thrown slow down; shells keep their speed.
          const gone = long > 1 ? k : 1 - (1 - k) ** 2;
          at.copy(from).addScaledVector(move, gone);
          at.y += long > 1 ? fall * (4 * k * (1 - k) - k) : -fall * k * k;
          if (at.y < 1) at.y = 1;
          const r = k < 0.4 ? start + ((middle - start) * k) / 0.4 : middle + ((end - middle) * (k - 0.4)) / 0.6;
          turn.setFromUnitVectors(ahead, move.lengthSq() > 0 ? size.copy(move).setY(move.y + (long > 1 ? fall * (3 - 8 * k) : 0)).normalize() : ahead);
          mesh.setMatrixAt(shown, place.compose(at, turn, size.set(r, r, r * long)));
          mesh.setColorAt(shown++, colour);
        }
        mesh.count = shown;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      return bits.bright.length + bits.solid.length > 0;
    },
    dispose(): void {
      shape.dispose();
      for (const mesh of Object.values(layers)) mesh.dispose();
    },
  };
}
