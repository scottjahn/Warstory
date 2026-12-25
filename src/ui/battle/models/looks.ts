/** How the models look: flat colours and ink lines, as on the posters of the time. */
import { BackSide, BufferAttribute, Color, DataTexture, DirectionalLight, HemisphereLight, MeshBasicMaterial, MeshToonMaterial, NearestFilter, RedFormat, type BufferGeometry } from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Colours, Kit, Stuff } from './kit';
import type { Nation } from './marks';

/** How a unit can look different from others like it. */
export type State = 'plain' | 'concealed' | 'suppressed';

/** Colours that mean the same everywhere. */
const SHARED: Record<Stuff, number> = {
  paint: 0, trim: 0, hull: 0, wing: 0, cloth: 0, helmet: 0, belly: 0x7a2f26, rim: 0x1b1d18,
  dark: 0x2e322b, steel: 0x2e322b, glass: 0xa9d3df, skin: 0xe0ae83, wood: 0x8a6238, brass: 0xd2a23c, deck: 0xb5966a,
  white: 0xf3ead2, black: 0x1b1b1b, red: 0xc23628, blue: 0x24508c,
  land: 0xc9c06a, grass: 0x7f9440, sky: 0x9fd2e8, cloud: 0xf4f6f2, sea: 0x4f9fb2, foam: 0xdcecec, bags: 0xc3ab78, plate: 0xa9bcb2,
};

/** One colour for each side, the same as its leader's on the page. */
const SIDES: Record<Nation, [main: number, second: number]> = {
  churchill: [0x4f86b8, 0x35628c],
  rommel: [0xe0ac4a, 0xb27f2c],
  roosevelt: [0x8fa04a, 0x687634],
  zhukov: [0xcf5a48, 0x9d3d30],
  yamamoto: [0xa77bbd, 0x7b5590],
  mannerheim: [0x9dbccb, 0x6e92a4],
  neutral: [0xaaa36a, 0x7c7747],
};

export function coloursOf(nation: Nation): Colours {
  const [main, second] = SIDES[nation];
  const own: Partial<Record<Stuff, number>> = { paint: main, wing: main, hull: main, trim: second, cloth: main, helmet: second, belly: second };
  return Object.fromEntries(Object.entries({ ...SHARED, ...own }).map(([stuff, hex]) => [stuff, new Color(hex)])) as Colours;
}

/** What everything is drawn with. Each board needs its own, because they end with it. */
export function newLook() {
  const steps = new DataTexture(new Uint8Array([120, 195, 255, 255]), 4, 1, RedFormat);
  steps.minFilter = steps.magFilter = NearestFilter;
  steps.needsUpdate = true;
  const make = () => new MeshToonMaterial({ vertexColors: true, gradientMap: steps });
  const materials: Record<State, MeshToonMaterial> = { plain: make(), concealed: Object.assign(make(), { transparent: true, opacity: 0.42 }), suppressed: make() };
  materials.suppressed.color.set(0x77776f);
  const sun = new DirectionalLight(0xfff3da, 2.6);
  sun.castShadow = true;
  // The line is a dark copy of the model, inside out and a little larger.
  return { materials, line: new MeshBasicMaterial({ color: 0x1b1d18, side: BackSide }), sun, sky: new HemisphereLight(0xffffff, 0xcfc39a, 1.1) };
}

/** Signs and small things on the ground have no ink line around them. */
const NO_LINE = new Set<Stuff>(['white', 'black', 'red', 'blue', 'foam', 'grass', 'land', 'sea', 'sky']);

/** The same shapes, a little larger, for the line around a model. */
export function outlineOf(kit: Kit, width = 0.032): BufferGeometry | null {
  const grown = kit.shapes.filter(({ stuff }) => !NO_LINE.has(stuff)).map(({ geometry }) => {
    const bare = geometry.clone();
    for (const name of Object.keys(bare.attributes)) if (name !== 'position') bare.deleteAttribute(name);
    // Corners that belong together move together, so the line has no gaps.
    const whole = mergeVertices(bare, 1e-3);
    whole.computeVertexNormals();
    const [at, normal] = [whole.getAttribute('position'), whole.getAttribute('normal')];
    const moved = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) for (const [k, get] of (['getX', 'getY', 'getZ'] as const).entries()) moved[i * 3 + k] = at[get](i) + normal[get](i) * width;
    whole.setAttribute('position', new BufferAttribute(moved, 3));
    return whole;
  });
  return grown.length > 0 ? mergeGeometries(grown) : null;
}
