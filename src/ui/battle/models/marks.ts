/** What all models share: whose they are, how they stand, and the marks painted on them. */
import { Kit, type Place, type Stuff } from './kit';

/** `neutral` has no marks. It is for the pictures of cards that every leader can use. */
export type Nation = 'churchill' | 'rommel' | 'roosevelt' | 'zhukov' | 'yamamoto' | 'mannerheim' | 'neutral';

export interface Model {
  kit: Kit;
  /** How it stands when nothing happens, turned from straight ahead. */
  rest: number;
  /** How far above its base it hangs. */
  height: number;
  /** How high its gun points when nothing happens. */
  lift?: number;
}
export type Maker = (nation: Nation) => Model;

const { PI, sin, cos } = Math;

/** A star, a roundel, a cross or a disc, lying flat with its middle at the place given. These are the marks in `icons.tsx`. */
export function mark(kit: Kit, nation: Nation, size: number, place: Place): void {
  const disc = (stuff: Stuff, r: number, lift: number) => kit.add(stuff, flat(16, r, lift), { ...place });
  const flat = (sides: number, r: number, lift: number) => {
    const disc = new Kit().bar('white', 'y', r, r, 0.012, { y: lift }, sides).shapes[0].geometry;
    return disc;
  };
  const shape = (stuff: Stuff, outline: [number, number][], lift: number) => kit.add(stuff, new Kit().plate('white', outline, 0.012, { y: lift - 0.006 }).shapes[0].geometry, { ...place });
  const star = (r: number): [number, number][] => Array.from({ length: 10 }, (_, i) => { const a = (i * PI) / 5; const q = i % 2 ? r * 0.42 : r; return [sin(a) * q, -cos(a) * q]; });
  const cross = (long: number, wide: number): [number, number][] => [[-wide, -long], [wide, -long], [wide, -wide], [long, -wide], [long, wide], [wide, wide], [wide, long], [-wide, long], [-wide, wide], [-long, wide], [-long, -wide], [-wide, -wide]];
  if (nation === 'churchill') [['blue', 1], ['white', 0.68], ['red', 0.36]].forEach(([stuff, r], i) => disc(stuff as Stuff, size * (r as number), i * 0.006));
  if (nation === 'rommel') { shape('white', cross(size, size * 0.42), 0); shape('black', cross(size * 0.96, size * 0.24), 0.006); }
  if (nation === 'roosevelt') { disc('blue', size, 0); shape('white', star(size * 0.95), 0.008); }
  if (nation === 'zhukov') { shape('white', star(size * 1.35), 0); shape('red', star(size * 0.8), 0.006); }
  if (nation === 'yamamoto') { disc('white', size, 0); disc('red', size * 0.82, 0.006); }
  if (nation === 'mannerheim') { shape('white', [[-size, -size * 0.72], [size, -size * 0.72], [size, size * 0.72], [-size, size * 0.72]], 0); shape('blue', [[-size * 0.42, -size * 0.74], [0, -size * 0.74], [0, -size * 0.2], [size, -size * 0.2], [size, size * 0.2], [0, size * 0.2], [0, size * 0.74], [-size * 0.42, size * 0.74], [-size * 0.42, size * 0.2], [-size, size * 0.2], [-size, -size * 0.2], [-size * 0.42, -size * 0.2]], 0.006); }
}
