/** The looks to choose from: the same models with other colours, surfaces and light. */
import { BackSide, BufferAttribute, Color, DataTexture, DirectionalLight, HemisphereLight, MeshBasicMaterial, MeshPhongMaterial, MeshStandardMaterial, MeshToonMaterial, NearestFilter, RedFormat, type BufferGeometry, type Light, type Material } from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Look } from '../../../game/board';
import type { Colours, Kit, Stuff } from './kit';
import type { Nation } from './units';

/** How a unit can look different from others like it. */
export type State = 'plain' | 'concealed' | 'suppressed';

export interface Style {
  colours(nation: Nation): Colours;
  materials: Record<State, Material>;
  /** Drawn around a model, inside out and a little larger. */
  outline: Material | null;
  lights(): Light[];
  /** How dark shadows on the ground are. */
  shadow: number;
  /** Aircraft on a rod, as in a box of game pieces. */
  rods: boolean;
}

/** Colours that mean the same everywhere. */
const SHARED: Record<Stuff, number> = {
  paint: 0, trim: 0, hull: 0, wing: 0, cloth: 0, helmet: 0, belly: 0x7a2f26, rim: 0x2b2f28,
  dark: 0x2a2b27, steel: 0x3c4142, glass: 0xa9d3df, skin: 0xe0ae83, wood: 0x8a6238, brass: 0xd2a23c, deck: 0xb5966a,
  white: 0xf3ead2, black: 0x1b1b1b, red: 0xc23628, blue: 0x24508c,
  land: 0x9c9a55, grass: 0x6c7f3a, sky: 0x9fd2e8, cloud: 0xf4f6f2, sea: 0x3f8498, foam: 0xdcecec, bags: 0xc3ab78, plate: 0xa9bcb2,
};

/** What each nation painted its things: vehicles and their camouflage, aircraft and theirs, ships, uniforms and helmets. */
const PAINTED: Record<Nation, { paint: [number, number]; wing: [number, number]; hull: number; trim: number; cloth: number; helmet: number }> = {
  churchill: { paint: [0x66703f, 0x434d2c], wing: [0x55673f, 0x7f6643], hull: 0x7d8b96, trim: 0x535c36, cloth: 0xb89c60, helmet: 0x7d7b4c },
  rommel: { paint: [0xbfa568, 0x7d5d36], wing: [0x68765f, 0x4a5647], hull: 0x6c757c, trim: 0x8d7746, cloth: 0xb9b083, helmet: 0x988b5c },
  roosevelt: { paint: [0x6a6d3f, 0x4f5230], wing: [0x6b7046, 0x565b3a], hull: 0x64788c, trim: 0x54572f, cloth: 0xa89d62, helmet: 0x646b3e },
  zhukov: { paint: [0x557044, 0x3b5232], wing: [0x5b7a4c, 0x33453a], hull: 0x71828d, trim: 0x455c39, cloth: 0xb29c69, helmet: 0x5e7347 },
  yamamoto: { paint: [0x77753f, 0x7d5533], wing: [0xb9bda9, 0xa9ae9b], hull: 0x5d6871, trim: 0x5d5b33, cloth: 0xb8a55f, helmet: 0x8a804b },
  mannerheim: { paint: [0x717c62, 0xc6cabf], wing: [0x5e6b4d, 0x2f3530], hull: 0x7f8a91, trim: 0x58624c, cloth: 0xd6d9d1, helmet: 0xc3c8be },
};

/** Stronger and fewer: one colour for each nation, as on a poster. */
const POSTER: Record<Nation, [main: number, second: number]> = {
  churchill: [0x4f86b8, 0x35628c],
  rommel: [0xe0ac4a, 0xb27f2c],
  roosevelt: [0x8fa04a, 0x687634],
  zhukov: [0xcf5a48, 0x9d3d30],
  yamamoto: [0xa77bbd, 0x7b5590],
  mannerheim: [0x9dbccb, 0x6e92a4],
};

const colour = (hex: number) => new Color(hex);
const one = (hex: number) => ({ colour: colour(hex), second: colour(hex) });
const all = (part: Partial<Record<Stuff, { colour: Color; second: Color }>>): Colours => ({ ...(Object.fromEntries(Object.entries(SHARED).map(([stuff, hex]) => [stuff, one(hex)])) as Colours), ...part });

/** Paint with a camouflage pattern, a little grain, and darker towards the ground. */
function camouflage(material: MeshStandardMaterial): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 second;\nvarying vec3 vSecond;\nvarying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSecond = second;\nvSpot = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSecond;\nvarying vec3 vSpot;').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec3 spot = vSpot * 1.25;
      float blotch = sin(spot.x * 7.0 + sin(spot.z * 5.0) * 1.7) + sin(spot.z * 6.0 + sin(spot.y * 8.0 + spot.x * 4.0) * 1.8);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vSecond, smoothstep(0.25, 0.45, blotch));
      float grain = fract(sin(dot(floor(vSpot * 34.0), vec3(12.9, 78.2, 37.7))) * 43758.5);
      diffuseColor.rgb *= (0.92 + 0.16 * grain) * mix(0.74, 1.06, smoothstep(-0.05, 0.5, vSpot.y));`,
    );
  };
  return material;
}

const states = <M extends Material & { color: Color }>(make: () => M): Record<State, M> => {
  const [plain, concealed, suppressed] = [make(), make(), make()];
  Object.assign(concealed, { transparent: true, opacity: 0.42 });
  suppressed.color.set(0x77776f);
  return { plain, concealed, suppressed };
};

function sun(strength: number, sky: number, ground: number, fill: number) {
  return () => {
    const light = new DirectionalLight(0xfff3da, strength);
    light.castShadow = true;
    return [light, new HemisphereLight(sky, ground, fill)];
  };
}

const poster = (): Style => {
  const steps = new DataTexture(new Uint8Array([120, 195, 255, 255]), 4, 1, RedFormat);
  steps.minFilter = steps.magFilter = NearestFilter;
  steps.needsUpdate = true;
  return {
    colours: (nation) => {
      const [main, second] = POSTER[nation];
      return all({ paint: one(main), wing: one(main), hull: one(main), trim: one(second), cloth: one(main), helmet: one(second), belly: one(second), dark: one(0x2e322b), steel: one(0x2e322b), rim: one(0x1b1d18), land: one(0xc9c06a), grass: one(0x7f9440), sea: one(0x4f9fb2) });
    },
    materials: states(() => new MeshToonMaterial({ vertexColors: true, gradientMap: steps })),
    outline: new MeshBasicMaterial({ color: 0x1b1d18, side: BackSide }),
    lights: sun(2.6, 0xffffff, 0xcfc39a, 1.1),
    shadow: 0.38,
    rods: false,
  };
};

const painted = (): Style => ({
  colours: (nation) => {
    const { paint, wing, hull, trim, cloth, helmet } = PAINTED[nation];
    const two = ([a, b]: [number, number]) => ({ colour: colour(a), second: colour(b) });
    return all({ paint: two(paint), wing: two(wing), hull: { colour: colour(hull), second: colour(hull).multiplyScalar(0.86) }, trim: one(trim), cloth: one(cloth), helmet: one(helmet), land: { colour: colour(0xa79b62), second: colour(0x86934c) }, sea: { colour: colour(0x2f7086), second: colour(0x3c8598) } });
  },
  materials: states(() => camouflage(new MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.05 }))),
  outline: null,
  lights: sun(3.4, 0xcfe4f2, 0x7a6d4c, 1.5),
  shadow: 0.5,
  rods: false,
});

const pieces = (): Style => ({
  colours: (nation) => {
    // One moulded colour, and only the parts that would be printed on stand out.
    const [main] = POSTER[nation];
    const tone = (by: number) => ({ colour: colour(main).multiplyScalar(by), second: colour(main).multiplyScalar(by) });
    const moulded = Object.fromEntries((Object.keys(SHARED) as Stuff[]).map((stuff) => [stuff, tone(stuff === 'dark' || stuff === 'steel' || stuff === 'trim' || stuff === 'rim' ? 0.62 : 0.86)])) as Colours;
    return { ...moulded, white: one(SHARED.white), black: one(SHARED.black), red: one(SHARED.red), blue: one(SHARED.blue), land: one(0xa79f62), grass: one(0xa79f62), sky: one(0x9cc7d8), cloud: one(0x9cc7d8), sea: one(0x4b8b9c), foam: one(0x4b8b9c) };
  },
  materials: states(() => new MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x777777 })),
  outline: null,
  lights: sun(2.5, 0xffffff, 0xb9a988, 1.5),
  shadow: 0.42,
  rods: true,
});

export const STYLES: Record<Look, () => Style> = { poster, painted, pieces };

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
