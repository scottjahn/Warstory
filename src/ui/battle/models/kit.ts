/** Puts simple shapes together into models. A model stands on a base of radius 1 and looks along -z, away from the player. */
import { BoxGeometry, BufferAttribute, Color, CylinderGeometry, ExtrudeGeometry, LatheGeometry, Shape, SphereGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** What a piece of a model is made of. Each look has its own colours for them. */
export type Stuff = 'paint' | 'trim' | 'dark' | 'steel' | 'glass' | 'skin' | 'cloth' | 'helmet' | 'wood' | 'brass' | 'deck' | 'hull' | 'wing' | 'belly' | 'white' | 'black' | 'red' | 'blue' | 'land' | 'grass' | 'sky' | 'cloud' | 'sea' | 'foam' | 'rim' | 'bags' | 'plate';

/** A colour, and how much of a second one is mixed in as camouflage. */
export type Colours = Record<Stuff, { colour: Color; second: Color }>;

/** Where a shape goes and how it is turned, in radians. */
export interface Place {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

type Point = [number, number];

/** A part that moves by itself, around a point of its own. */
interface Moving {
  name: string;
  pivot: Vector3;
  kit: Kit;
}

export class Kit {
  readonly shapes: { geometry: BufferGeometry; stuff: Stuff }[] = [];
  readonly moving: Moving[] = [];
  /** Where shots leave the model. */
  readonly muzzles: Vector3[] = [];

  add(stuff: Stuff, geometry: BufferGeometry, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 }: Place = {}): this {
    geometry.scale(sx, sy, sz);
    if (rx) geometry.rotateX(rx);
    if (ry) geometry.rotateY(ry);
    if (rz) geometry.rotateZ(rz);
    geometry.translate(x, y, z);
    this.shapes.push({ geometry: geometry.index ? geometry.toNonIndexed() : geometry, stuff });
    return this;
  }

  box(stuff: Stuff, w: number, h: number, d: number, place?: Place): this {
    return this.add(stuff, new BoxGeometry(w, h, d), place);
  }

  /** A round bar along an axis, `front` wide at its forward, right or upper end. */
  bar(stuff: Stuff, axis: 'x' | 'y' | 'z', front: number, back: number, length: number, place?: Place, sides = 10): this {
    const geometry = new CylinderGeometry(front, back, length, sides);
    if (axis === 'x') geometry.rotateZ(-Math.PI / 2);
    if (axis === 'z') geometry.rotateX(-Math.PI / 2);
    return this.add(stuff, geometry, place);
  }

  ball(stuff: Stuff, radius: number, place?: Place, detail = 8): this {
    return this.add(stuff, new SphereGeometry(radius, detail, Math.max(4, detail - 2)), place);
  }

  /** The upper half of a ball. */
  dome(stuff: Stuff, radius: number, place?: Place, detail = 9): this {
    return this.add(stuff, new SphereGeometry(radius, detail, 4, 0, Math.PI * 2, 0, Math.PI / 2), place);
  }

  /** A round body along z: how wide it is at each place along it. */
  body(stuff: Stuff, rings: [z: number, radius: number][], place?: Place, sides = 10): this {
    // Built upwards and tipped over, so the first ring has to be the hindmost one.
    const outline = [...rings].sort((a, b) => b[0] - a[0]).map(([z, r]) => new Vector2(r, -z));
    return this.add(stuff, new LatheGeometry(outline, sides).rotateX(-Math.PI / 2), place);
  }

  /** A flat plate lying down, from its outline seen from above as [x, z]. */
  plate(stuff: Stuff, outline: Point[], thickness: number, place?: Place): this {
    const shape = new Shape(outline.map(([x, z]) => new Vector2(x, -z)));
    return this.add(stuff, new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }).rotateX(-Math.PI / 2), place);
  }

  /** A block with this outline seen from the side as [z, y], `width` across. */
  side(stuff: Stuff, outline: Point[], width: number, place?: Place): this {
    const shape = new Shape(outline.map(([z, y]) => new Vector2(z, y)));
    return this.add(stuff, new ExtrudeGeometry(shape, { depth: width, bevelEnabled: false }).translate(0, 0, -width / 2).rotateY(-Math.PI / 2), place);
  }

  /** The same on the left and the right. */
  both(build: (side: 1 | -1) => void): this {
    build(1);
    build(-1);
    return this;
  }

  part(name: string, x: number, y: number, z: number, build: (kit: Kit) => void): this {
    const kit = new Kit();
    build(kit);
    this.moving.push({ name, pivot: new Vector3(x, y, z), kit });
    return this;
  }

  muzzle(x: number, y: number, z: number): this {
    this.muzzles.push(new Vector3(x, y, z));
    return this;
  }

  /** All shapes as one, coloured in, so that a whole model is drawn in one go. */
  build(colours: Colours): BufferGeometry {
    const ready = this.shapes.map(({ geometry, stuff }) => {
      const copy = geometry.clone();
      copy.deleteAttribute('uv');
      const count = copy.getAttribute('position').count;
      const { colour, second } = colours[stuff];
      const fill = ({ r, g, b }: Color) => new BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3]), 3);
      copy.setAttribute('color', fill(colour));
      copy.setAttribute('second', fill(second));
      return copy;
    });
    return mergeGeometries(ready)!;
  }
}
