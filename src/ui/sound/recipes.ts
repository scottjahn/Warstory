/**
 * Every sound in the game, made from noise and simple tones, so there are no files to load and no licences to check.
 * A recipe says what is heard when, in seconds. `player.ts` works each one out once and keeps it.
 */
const { PI, sin, min, tanh } = Math;

export interface Tone {
  at?: number;
  lasts: number;
  from: number;
  to?: number;
  wave?: OscillatorType;
  gain: number;
  attack?: number;
}
export interface Hiss extends Omit<Tone, 'wave'> {
  /** What is left of the noise: below, above or around the frequency. */
  keep?: 'lowpass' | 'highpass' | 'bandpass';
  q?: number;
}

/** The same two seconds of noise on every device. */
const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
export function noise(audio: BaseAudioContext): AudioBuffer {
  const kept = noises.get(audio);
  if (kept) return kept;
  const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 1939;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 48271) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  noises.set(audio, buffer);
  return buffer;
}

/** Where a recipe is played: times are counted from its start. */
export class Desk {
  private turn = 0;
  constructor(readonly audio: BaseAudioContext, readonly out: AudioNode) {}

  /** Up quickly, and then away. */
  private shape({ at = 0, lasts, gain, attack = 0.003 }: Pick<Tone, 'at' | 'lasts' | 'gain' | 'attack'>): GainNode {
    const node = this.audio.createGain();
    node.gain.setValueAtTime(0.0001, at);
    node.gain.exponentialRampToValueAtTime(gain, at + min(attack, lasts * 0.9));
    node.gain.exponentialRampToValueAtTime(0.0001, at + lasts);
    node.connect(this.out);
    return node;
  }
  tone(tone: Tone): this {
    const { at = 0, lasts, from, to = from, wave = 'sine' } = tone;
    const osc = this.audio.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + lasts);
    osc.connect(this.shape(tone));
    osc.start(at);
    osc.stop(at + lasts);
    return this;
  }
  hiss(hiss: Hiss): this {
    const { at = 0, lasts, from, to = from, keep = 'lowpass', q = 0.7 } = hiss;
    const source = this.audio.createBufferSource();
    source.buffer = noise(this.audio);
    source.loop = true;
    const filter = this.audio.createBiquadFilter();
    filter.type = keep;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + lasts);
    source.connect(filter).connect(this.shape(hiss));
    // Never the same stretch of noise twice in a row.
    source.start(at, (this.turn++ * 0.37) % 1.5);
    source.stop(at + lasts);
    return this;
  }
  /** Something with an engine that comes, passes at `peak` and goes. */
  engine({ at = 0, peak, lasts, pitch, gain, bright = 900, wave = 'sawtooth', beat = 0 }: { at?: number; peak: number; lasts: number; pitch: number; gain: number; bright?: number; wave?: OscillatorType; beat?: number }): this {
    const { audio } = this;
    const [volume, filter] = [audio.createGain(), audio.createBiquadFilter()];
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(gain, at + peak);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + lasts);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(bright * 0.35, at);
    filter.frequency.exponentialRampToValueAtTime(bright, at + peak);
    filter.frequency.exponentialRampToValueAtTime(bright * 0.3, at + lasts);
    filter.connect(volume).connect(this.out);
    for (const [part, loud] of [[1, 1], [1.012, 0.8], [2.01, 0.35]]) {
      const osc = audio.createOscillator();
      osc.type = wave;
      // The pitch falls as it passes.
      osc.frequency.setValueAtTime(pitch * part * 1.08, at);
      osc.frequency.setValueAtTime(pitch * part * 1.08, at + peak * 0.8);
      osc.frequency.exponentialRampToValueAtTime(pitch * part * 0.86, at + min(lasts, peak * 1.3));
      const level = audio.createGain();
      level.gain.value = loud / 2.2;
      osc.connect(level).connect(filter);
      osc.start(at);
      osc.stop(at + lasts);
    }
    if (beat > 0) {
      const [lfo, depth] = [audio.createOscillator(), audio.createGain()];
      lfo.frequency.value = beat;
      depth.gain.value = gain * 0.35;
      lfo.connect(depth).connect(volume.gain);
      lfo.start(at);
      lfo.stop(at + lasts);
    }
    return this;
  }

  /* What several sounds have in common */

  boom(at: number, size: number, gain = 0.9): this {
    return this.hiss({ at, lasts: 0.05, from: 2600, keep: 'highpass', gain: gain * 0.35 })
      .hiss({ at, lasts: 0.35 + size * 0.5, from: 1500 - size * 500, to: 90, gain })
      .tone({ at, lasts: 0.3 + size * 0.45, from: 130 - size * 40, to: 34, gain: gain * 0.9 })
      .hiss({ at: at + 0.06, lasts: 0.8 + size * 0.9, from: 260, to: 70, gain: gain * 0.3, attack: 0.08 });
  }
  crack(at: number, gain = 0.6, dark = 1): this {
    return this.hiss({ at, lasts: 0.045, from: 1900 / dark, keep: 'highpass', gain })
      .hiss({ at, lasts: 0.12, from: 950 / dark, to: 300, gain: gain * 0.8 })
      .hiss({ at: at + 0.03, lasts: 0.4, from: 1100 / dark, to: 500, keep: 'bandpass', gain: gain * 0.12, attack: 0.02 });
  }
  metal(at: number, pitch: number, gain = 0.25, lasts = 0.28): this {
    [1, 2.27, 3.31, 4.72].forEach((part, i) => this.tone({ at, lasts: lasts / (1 + i * 0.5), from: pitch * part, gain: gain / (1 + i * 0.9), attack: 0.001 }));
    return this.hiss({ at, lasts: 0.02, from: 3000, keep: 'highpass', gain: gain * 0.5 });
  }
  /** A few falling pieces. */
  rubble(at: number, gain = 0.2, count = 7): this {
    for (let i = 0; i < count; i++) this.hiss({ at: at + i * 0.065 + 0.03 * sin(i * 5.1), lasts: 0.06, from: 700 + 500 * sin(i * 3.3), keep: 'bandpass', q: 1.5, gain: gain * (1 - i / (count + 2)) });
    return this;
  }
  /** Notes of a horn, all soft at the edges. */
  horn(at: number, pitch: number, lasts: number, gain = 0.2): this {
    return this.tone({ at, lasts, from: pitch, wave: 'triangle', gain, attack: 0.045 })
      .tone({ at, lasts: lasts * 0.8, from: pitch * 2, gain: gain * 0.35, attack: 0.05 })
      .tone({ at, lasts: lasts * 0.6, from: pitch * 3, gain: gain * 0.16, attack: 0.06 });
  }
}

export interface Recipe {
  /** How long it is heard. */
  lasts: number;
  /** Which moment of it belongs to the moment on the screen. */
  peak?: number;
  make: (desk: Desk) => void;
}

const steps = (desk: Desk, times: number[], gain: number) => times.forEach((at, i) => desk.hiss({ at, lasts: 0.09, from: 760 - (i % 2) * 160, to: 170, gain: gain * 2 }).hiss({ at: at + 0.012, lasts: 0.035, from: 2600, keep: 'bandpass', gain: gain * 0.35 }));

export const SOUNDS = {
  /* Weapons */
  rifle: { lasts: 0.45, make: (d) => d.crack(0, 0.5) },
  sniper: { lasts: 1.3, make: (d) => d.crack(0, 0.75, 1.3).hiss({ at: 0.12, lasts: 1.1, from: 700, to: 260, keep: 'bandpass', gain: 0.08, attack: 0.1 }) },
  machineGun: { lasts: 0.75, make: (d) => { for (let i = 0; i < 7; i++) d.crack(i * 0.062, 0.34 + 0.05 * sin(i * 3), 1.4); } },
  cannon: { lasts: 1.3, make: (d) => d.boom(0, 0.35, 0.8).crack(0, 0.4, 1.8) },
  howitzer: { lasts: 1.8, make: (d) => d.boom(0, 0.85, 0.8) },
  mortar: { lasts: 0.6, make: (d) => d.tone({ lasts: 0.22, from: 240, to: 95, gain: 0.7 }).hiss({ lasts: 0.14, from: 900, to: 300, gain: 0.35 }) },
  salvo: { lasts: 2.1, make: (d) => [0, 0.055, 0.12, 0.17].forEach((at, i) => d.boom(at, 0.75 + i * 0.05, 0.42)) },
  rockets: {
    lasts: 1.5,
    make: (d) => { for (let i = 0; i < 9; i++) d.hiss({ at: i * 0.055, lasts: 0.6, from: 420 + i * 40, to: 2300, keep: 'bandpass', q: 1.8, gain: 0.3, attack: 0.05 }).tone({ at: i * 0.055, lasts: 0.4, from: 130 + i * 6, to: 420, wave: 'sawtooth', gain: 0.045, attack: 0.05 }); },
  },
  torpedo: {
    lasts: 0.9,
    make: (d) => { d.hiss({ lasts: 0.25, from: 1600, to: 500, keep: 'bandpass', gain: 0.4 }); for (let i = 0; i < 9; i++) d.tone({ at: 0.1 + i * 0.07, lasts: 0.07, from: 190 + 90 * sin(i * 2.2), to: 330, gain: 0.13 }); },
  },
  shellFall: { lasts: 0.42, peak: 0.4, make: (d) => d.tone({ lasts: 0.42, from: 1900, to: 720, gain: 0.05, attack: 0.33 }).hiss({ lasts: 0.42, from: 2600, to: 900, keep: 'bandpass', q: 5, gain: 0.24, attack: 0.36 }) },
  bombFall: { lasts: 0.72, peak: 0.7, make: (d) => d.tone({ lasts: 0.72, from: 1500, to: 520, gain: 0.09, attack: 0.55 }).tone({ lasts: 0.72, from: 1512, to: 530, gain: 0.05, attack: 0.55 }) },
  pin: { lasts: 0.2, make: (d) => d.metal(0, 1500, 0.14, 0.12) },

  /* Aircraft and ships */
  fighter: { lasts: 1.9, peak: 0.75, make: (d) => d.engine({ peak: 0.75, lasts: 1.9, pitch: 112, gain: 0.5, bright: 1500, beat: 27 }) },
  bomber: { lasts: 2.6, peak: 0.95, make: (d) => d.engine({ peak: 0.95, lasts: 2.6, pitch: 58, gain: 0.5, bright: 1300, beat: 5.5 }).engine({ peak: 1.05, lasts: 2.5, pitch: 61.5, gain: 0.36, bright: 1100, beat: 7 }) },
  siren: {
    lasts: 1.5,
    peak: 0.9,
    make: (d) => d.engine({ peak: 0.9, lasts: 1.4, pitch: 96, gain: 0.35, bright: 1100, beat: 24 }).tone({ lasts: 0.92, from: 330, to: 760, wave: 'sawtooth', gain: 0.085, attack: 0.7 }).tone({ lasts: 0.92, from: 495, to: 1140, wave: 'triangle', gain: 0.06, attack: 0.7 }).tone({ at: 0.9, lasts: 0.5, from: 700, to: 380, wave: 'sawtooth', gain: 0.05 }),
  },
  splash: { lasts: 0.9, make: (d) => d.hiss({ lasts: 0.8, from: 3200, to: 500, gain: 0.45, attack: 0.03 }).tone({ lasts: 0.2, from: 160, to: 60, gain: 0.5 }) },
  shipHorn: { lasts: 1.3, make: (d) => [98, 123.5, 147].forEach((pitch) => d.tone({ lasts: 1.2, from: pitch, wave: 'sawtooth', gain: 0.12, attack: 0.09 }).tone({ lasts: 1.2, from: pitch * 2, gain: 0.08, attack: 0.09 })) },

  /* What is hit */
  hit: { lasts: 0.4, make: (d) => d.hiss({ lasts: 0.14, from: 2600, to: 300, gain: 0.7 }).tone({ lasts: 0.14, from: 170, to: 60, gain: 0.6 }).rubble(0.05, 0.12, 4) },
  blast: { lasts: 1.6, make: (d) => d.boom(0, 0.5, 0.8).rubble(0.18, 0.16) },
  bigBlast: { lasts: 2.6, make: (d) => d.boom(0, 1, 0.95).boom(0.07, 0.7, 0.4).rubble(0.3, 0.2, 10) },
  sandbags: { lasts: 0.5, make: (d) => d.hiss({ lasts: 0.22, from: 520, to: 130, gain: 0.8 }).hiss({ at: 0.06, lasts: 0.35, from: 2400, to: 1300, keep: 'bandpass', gain: 0.1 }) },
  fall: { lasts: 0.6, make: (d) => d.hiss({ lasts: 0.2, from: 700, to: 130, gain: 1.1 }).tone({ lasts: 0.16, from: 190, to: 80, gain: 0.4 }).hiss({ at: 0.16, lasts: 0.2, from: 560, to: 120, gain: 0.7 }) },
  wreck: { lasts: 2.2, make: (d) => d.boom(0, 0.7, 0.75).metal(0.12, 310, 0.16, 0.5).metal(0.31, 240, 0.12, 0.5).rubble(0.25, 0.2, 9) },
  crash: { lasts: 2.2, make: (d) => d.tone({ lasts: 0.4, from: 420, to: 130, wave: 'sawtooth', gain: 0.1, attack: 0.05 }).boom(0.3, 0.65, 0.7).rubble(0.5, 0.18) },
  sink: { lasts: 2.4, make: (d) => { d.boom(0, 0.8, 0.7).hiss({ at: 0.25, lasts: 1.6, from: 1500, to: 300, gain: 0.22, attack: 0.3 }); for (let i = 0; i < 10; i++) d.tone({ at: 0.5 + i * 0.13, lasts: 0.1, from: 130 + 60 * sin(i * 2.9), to: 250, gain: 0.12 }); } },

  /* Who arrives, and what helps */
  boots: { lasts: 0.75, make: (d) => steps(d, [0, 0.13, 0.26, 0.39, 0.52], 0.4) },
  tracks: { lasts: 1, make: (d) => { d.engine({ peak: 0.3, lasts: 0.95, pitch: 41, gain: 0.45, bright: 1300, wave: 'square', beat: 17 }); for (let i = 0; i < 9; i++) d.metal(i * 0.085, 420 + 60 * (i % 3), 0.11, 0.07); } },
  limber: { lasts: 0.7, make: (d) => steps(d.metal(0.05, 520, 0.12, 0.2).metal(0.32, 390, 0.16, 0.3), [0, 0.16], 0.4) },
  lorry: { lasts: 1.3, peak: 0.6, make: (d) => d.engine({ peak: 0.6, lasts: 1.3, pitch: 52, gain: 0.42, bright: 1300, wave: 'square', beat: 13 }).metal(0.7, 330, 0.12, 0.2) },
  train: { lasts: 1.5, make: (d) => { for (let i = 0; i < 6; i++) d.hiss({ at: i * 0.17, lasts: 0.16, from: 1100, to: 350, gain: 0.32, attack: 0.02 }); [587, 740, 880].forEach((pitch) => d.tone({ at: 0.5, lasts: 0.8, from: pitch, wave: 'triangle', gain: 0.055, attack: 0.06 })); } },
  crates: { lasts: 0.6, make: (d) => d.tone({ lasts: 0.1, from: 210, to: 110, gain: 0.6 }).hiss({ lasts: 0.1, from: 1900, to: 500, gain: 0.6 }).tone({ at: 0.17, lasts: 0.1, from: 180, to: 95, gain: 0.45 }).hiss({ at: 0.17, lasts: 0.1, from: 1600, to: 450, gain: 0.5 }) },
  repair: { lasts: 0.8, make: (d) => { for (let i = 0; i < 4; i++) d.metal(i * 0.07, 1900, 0.07, 0.05); d.metal(0.36, 880, 0.15, 0.4); } },
  plate: { lasts: 0.8, make: (d) => d.metal(0, 262, 0.34, 0.65).tone({ lasts: 0.12, from: 150, to: 70, gain: 0.5 }) },
  boost: { lasts: 0.6, make: (d) => d.horn(0, 392, 0.16, 0.16).horn(0.1, 523, 0.42, 0.18) },
  pinned: { lasts: 0.7, make: (d) => d.tone({ lasts: 0.5, from: 233, to: 147, wave: 'triangle', gain: 0.24, attack: 0.02 }).tone({ lasts: 0.4, from: 466, to: 294, gain: 0.12, attack: 0.02 }).hiss({ lasts: 0.2, from: 1000, to: 200, gain: 0.45 }) },
  wind: { lasts: 1.9, peak: 0.6, make: (d) => d.hiss({ lasts: 1.9, from: 480, to: 800, keep: 'bandpass', q: 3, gain: 0.6, attack: 0.7 }).hiss({ at: 0.2, lasts: 1.6, from: 1200, to: 700, keep: 'bandpass', q: 5, gain: 0.25, attack: 0.7 }) },
  smoke: { lasts: 1.1, make: (d) => d.tone({ lasts: 0.1, from: 200, to: 90, gain: 0.4 }).hiss({ at: 0.05, lasts: 1, from: 2800, to: 900, keep: 'bandpass', gain: 0.22, attack: 0.12 }) },
  bottle: { lasts: 1.2, make: (d) => { [2700, 3900, 5100, 3300, 4500].forEach((pitch, i) => d.tone({ at: i * 0.022, lasts: 0.09, from: pitch, gain: 0.07 })); d.hiss({ lasts: 0.06, from: 3000, keep: 'highpass', gain: 0.3 }).hiss({ at: 0.03, lasts: 1.1, from: 500, to: 900, gain: 0.45, attack: 0.12 }); } },
  code: { lasts: 0.95, make: (d) => { [0, 0.09, 0.18, 0.36, 0.54, 0.72].forEach((at, i) => d.tone({ at, lasts: i < 3 ? 0.055 : 0.13, from: 740, gain: 0.13, attack: 0.004 }).tone({ at, lasts: i < 3 ? 0.05 : 0.12, from: 1480, gain: 0.03 })); } },
  coins: { lasts: 0.7, make: (d) => [0, 0.07, 0.13, 0.21, 0.26].forEach((at, i) => d.metal(at, 1750 + 330 * sin(i * 2.4), 0.09, 0.2)) },
  drums: { lasts: 1, make: (d) => { for (let i = 0; i < 12; i++) d.hiss({ at: i * 0.055, lasts: 0.07, from: 1700, keep: 'bandpass', gain: 0.1 + i * 0.02 }).tone({ at: i * 0.055, lasts: 0.06, from: 190, to: 150, gain: 0.06 + i * 0.012 }); d.tone({ at: 0.68, lasts: 0.3, from: 105, to: 60, gain: 0.6 }); } },
  spade: { lasts: 0.8, make: (d) => [0, 0.27].forEach((at) => d.hiss({ at, lasts: 0.13, from: 2100, to: 900, keep: 'bandpass', gain: 0.4, attack: 0.03 }).hiss({ at: at + 0.13, lasts: 0.14, from: 420, to: 130, gain: 0.45 })) },

  /* The table */
  draw: { lasts: 0.16, make: (d) => d.hiss({ lasts: 0.13, from: 2600, to: 5200, keep: 'bandpass', gain: 0.16, attack: 0.05 }) },
  lay: { lasts: 0.2, make: (d) => d.hiss({ lasts: 0.05, from: 2400, to: 900, gain: 0.35 }).tone({ lasts: 0.08, from: 190, to: 110, gain: 0.35 }) },
  tick: { lasts: 0.06, make: (d) => d.tone({ lasts: 0.045, from: 1050, to: 800, wave: 'triangle', gain: 0.12, attack: 0.002 }) },
  yourTurn: { lasts: 1, make: (d) => d.horn(0, 392, 0.2, 0.2).horn(0.15, 523.25, 0.8, 0.24) },
  theirTurn: { lasts: 0.8, make: (d) => [0, 0.2].forEach((at, i) => d.tone({ at, lasts: 0.4, from: 98 - i * 12, to: 58, gain: 0.5 }).tone({ at, lasts: 0.3, from: 220 - i * 24, to: 131, wave: 'triangle', gain: 0.22 }).hiss({ at, lasts: 0.06, from: 1300, gain: 0.3 })) },
  hurry: { lasts: 0.3, make: (d) => d.tone({ lasts: 0.1, from: 880, wave: 'triangle', gain: 0.16 }).tone({ at: 0.14, lasts: 0.12, from: 880, wave: 'triangle', gain: 0.16 }) },
  message: { lasts: 0.5, make: (d) => d.tone({ lasts: 0.12, from: 660, gain: 0.16 }).tone({ at: 0.1, lasts: 0.3, from: 990, gain: 0.13 }) },
  victory: {
    lasts: 3.6,
    make: (d) => {
      for (const [at, notes, lasts] of [[0, [294, 370, 440], 0.3], [0.32, [294, 370, 440], 0.16], [0.48, [330, 415, 494], 0.3], [0.8, [294, 440, 587, 740], 2.6]] as [number, number[], number][]) for (const note of notes) d.horn(at, note, lasts * 1.15, 0.13);
      d.tone({ at: 0.8, lasts: 1, from: 82, to: 60, gain: 0.45 });
    },
  },
  defeat: { lasts: 3.4, make: (d) => { for (const [at, notes, lasts] of [[0, [220, 262, 330], 0.8], [0.7, [196, 247, 294], 0.8], [1.4, [147, 175, 220], 1.9]] as [number, number[], number][]) for (const note of notes) d.horn(at, note, lasts * 1.1, 0.12); d.tone({ at: 1.4, lasts: 1.2, from: 78, to: 55, gain: 0.4 }); } },
} satisfies Record<string, Recipe>;
export type SoundName = keyof typeof SOUNDS;

/** Rounds off what would be too loud, the way tape does. */
export function softClip(audio: BaseAudioContext): WaveShaperNode {
  const node = audio.createWaveShaper();
  node.curve = Float32Array.from({ length: 1025 }, (_, i) => tanh(((i - 512) / 512) * 1.6) / tanh(1.6));
  return node;
}

/** The echo of an open place: noise that dies away. */
export function echo(audio: BaseAudioContext, lasts: number, sides: 1 | 2 = 2): ConvolverNode {
  const buffer = audio.createBuffer(sides, Math.ceil(audio.sampleRate * lasts), audio.sampleRate);
  const source = noise(audio).getChannelData(0);
  for (let side = 0; side < sides; side++) {
    const data = buffer.getChannelData(side);
    let kept = 0;
    for (let i = 0; i < data.length; i++) {
      const left = 1 - i / data.length;
      // The high notes die first.
      kept += (source[(i * (side + 1) + side * 7919) % source.length] - kept) * (0.12 + 0.5 * left);
      data[i] = kept * left ** 3 * sin(min(1, i / 200) * (PI / 2));
    }
  }
  const node = audio.createConvolver();
  node.buffer = buffer;
  return node;
}
