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

const MOST = 220;
const FIRE = [0xfff3b0, 0xffcf4d, 0xff9a3c, 0xe2562d].map((c) => new Color(c));
const SMOKE = [0x4a4a45, 0x6b6a62, 0x8a887d].map((c) => new Color(c));
const DUST = [0xb7a77c, 0x9c8d66].map((c) => new Color(c));
const SPRAY = [0xe8f4f4, 0xb9dbe2].map((c) => new Color(c));
const GOOD = [0x8fd18a, 0xd8f0b0].map((c) => new Color(c));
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
    shell(from: Vector3, to: Vector3, s: number, life: number, { arc = 0, size = 1 } = {}): void {
      const way = to.clone().sub(from);
      const r = 0.075 * s * size;
      add('bright', from, way.clone().add(new Vector3(0, arc * s, 0)), [r, r, r], life, SHELL, { fall: arc * s, long: 2.6 });
      for (let i = 1; i < 9; i++) {
        const k = i / 9;
        const at = from.clone().addScaledVector(way, k).add(new Vector3(0, arc * s * 4 * k * (1 - k), 0));
        add('solid', at, new Vector3(0, 0.12 * s, 0), [0.05 * s, 0.085 * s * size, 0], 260, SMOKE[2], { delay: k * life });
      }
    },
    bomb(from: Vector3, to: Vector3, s: number, life: number): void {
      add('solid', from, to.clone().sub(from), [0.11 * s, 0.11 * s, 0.11 * s], life, BOMB, { long: 2.2 });
    },
    tracer(from: Vector3, to: Vector3, s: number, life: number, delay = 0): void {
      add('bright', from, to.clone().sub(from), [0.034 * s, 0.038 * s, 0.034 * s], life, TRACER, { delay, long: 6 });
    },
    puff(at: Vector3, s: number, kind: 'dust' | 'spray' | 'good' = 'dust', count = 10): void {
      const colours = { dust: DUST, spray: SPRAY, good: GOOD }[kind];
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
