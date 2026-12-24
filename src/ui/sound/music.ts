/**
 * The two pieces of music, as notes. Each is worked out once and then goes round and round.
 * Both are written for this game and belong to it.
 */
import { Desk, echo } from './recipes';

export type Piece = 'menu' | 'battle';

const hertz = (note: number): number => 440 * 2 ** ((note - 69) / 12);
/** Starts at a beat, a note as on a piano (60 is the middle C), and lasts so many beats. */
type Note = [beat: number, note: number, beats: number];

/** One after another from a beat on: a note and its length, or a rest with `null`. */
function line(from: number, notes: [number | null, number][]): Note[] {
  const out: Note[] = [];
  let beat = from;
  for (const [note, beats] of notes) {
    if (note !== null) out.push([beat, note, beats]);
    beat += beats;
  }
  return out;
}

const CHORDS = {
  Dm: [38, 57, 62, 65], Bb: [34, 58, 62, 65], F: [41, 57, 60, 65], Gm: [43, 58, 62, 67], A: [45, 57, 61, 64], C: [36, 55, 60, 64], Asus: [45, 57, 62, 64], Am: [45, 57, 60, 64],
} as const;
type Chord = keyof typeof CHORDS;

interface Score {
  /** Beats a minute, four to a bar. */
  pace: number;
  /** One for each bar. */
  chords: Chord[];
  write: (hand: Hand, chords: Chord[]) => void;
}

/** One note, to be played once there is a room for it. */
interface Written {
  at: number;
  ends: number;
  play: (desk: Desk, at: number) => void;
}

/** Writes the notes down for the players. Beats go in and seconds come out. */
export class Hand {
  readonly notes: Written[] = [];
  constructor(private readonly beat: number) {}

  private add([beat, , beats]: Note, rings: number, play: (desk: Desk, at: number, lasts: number) => void): void {
    const lasts = beats * this.beat;
    this.notes.push({ at: beat * this.beat, ends: beat * this.beat + lasts + rings, play: (desk, at) => play(desk, at, lasts) });
  }
  /** Strings that swell and fade into the next chord. */
  strings(note: Note, gain: number, bright = 900): void {
    this.add(note, 0.75, ({ audio, out }, at, lasts) => {
      const [filter, volume] = [audio.createBiquadFilter(), audio.createGain()];
      filter.type = 'lowpass';
      filter.Q.value = 0.3;
      filter.frequency.setValueAtTime(bright * 0.6, at);
      filter.frequency.linearRampToValueAtTime(bright, at + lasts * 0.5);
      filter.frequency.linearRampToValueAtTime(bright * 0.6, at + lasts + 0.6);
      volume.gain.setValueAtTime(0, at);
      volume.gain.linearRampToValueAtTime(gain, at + Math.min(0.9, lasts * 0.4));
      volume.gain.setValueAtTime(gain, at + lasts * 0.75);
      volume.gain.linearRampToValueAtTime(0, at + lasts + 0.7);
      filter.connect(volume).connect(out);
      for (const off of [-6, 5]) {
        const osc = audio.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = hertz(note[1]);
        osc.detune.value = off;
        osc.connect(filter);
        osc.start(at);
        osc.stop(at + lasts + 0.75);
      }
    });
  }
  horn(note: Note, gain: number): void {
    this.add(note, note[2] * this.beat * 0.25, (desk, at, lasts) => desk.horn(at, hertz(note[1]), lasts * 1.25, gain));
  }
  /** A plucked low string. */
  pluck(note: Note, gain: number): void {
    this.add(note, 0, (desk, at, lasts) => desk.tone({ at, lasts, from: hertz(note[1]), wave: 'triangle', gain, attack: 0.008 }).tone({ at, lasts: lasts * 0.4, from: hertz(note[1] + 12), gain: gain * 0.3, attack: 0.005 }));
  }
  /** A soft hammer on a string. */
  piano(note: Note, gain: number): void {
    this.add(note, 1.2, (desk, at, beats) => {
      const lasts = beats + 1.2;
      desk.tone({ at, lasts, from: hertz(note[1]), gain, attack: 0.006 }).tone({ at, lasts: lasts * 0.5, from: hertz(note[1] + 12), gain: gain * 0.22, attack: 0.005 }).tone({ at, lasts: lasts * 0.25, from: hertz(note[1] + 19), gain: gain * 0.1, attack: 0.004 });
    });
  }
  timpani(beat: number, note: number, gain: number): void {
    this.add([beat, note, 0], 0.9, (desk, at) => desk.tone({ at, lasts: 0.9, from: hertz(note) * 1.06, to: hertz(note), gain, attack: 0.004 }).hiss({ at, lasts: 0.05, from: 500, gain: gain * 0.4 }));
  }
  snare(beat: number, gain: number): void {
    this.add([beat, 0, 0], 0.11, (desk, at) => desk.hiss({ at, lasts: 0.11, from: 1900, keep: 'bandpass', gain, attack: 0.002 }).tone({ at, lasts: 0.05, from: 185, gain: gain * 0.4 }));
  }
}

export const SCORES: Record<Piece, Score> = {
  // Slow, for reading and choosing: a tune on the horn, and the second time round a piano instead.
  menu: {
    pace: 74,
    chords: ['Dm', 'Dm', 'Bb', 'F', 'Gm', 'Dm', 'Asus', 'A', 'Dm', 'C', 'Bb', 'F', 'Gm', 'A', 'Dm', 'Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'F', 'Asus', 'A', 'Dm', 'C', 'Bb', 'Am', 'Gm', 'A', 'Dm', 'Dm'],
    write(hand, chords) {
      chords.forEach((name, bar) => {
        const [bass, ...upper] = CHORDS[name];
        hand.strings([bar * 4, bass, 4], 0.075, 420);
        for (const note of upper) hand.strings([bar * 4, note, 4], 0.03, 1000);
        // The second half is broken chords.
        if (bar >= 16) [0, 1, 2, 3, 2, 1, 2, 3].forEach((i, n) => hand.piano([bar * 4 + n / 2, i === 0 ? bass + 12 : upper[i - 1], 0.5], n === 0 ? 0.11 : 0.07));
        if (bar % 4 === 0) hand.timpani(bar * 4, bass, 0.14);
      });
      for (const note of line(0, [
        [62, 3], [64, 1], [65, 3], [64, 1], [62, 2], [65, 2], [69, 3], [67, 1],
        [70, 3], [69, 1], [69, 2], [65, 2], [64, 4], [null, 2], [64, 1], [61, 1],
        [62, 1.5], [65, 0.5], [69, 2], [67, 3], [64, 1], [65, 1.5], [69, 0.5], [74, 2], [72, 3], [69, 1],
        [70, 2], [74, 2], [73, 2], [69, 2], [74, 6],
      ])) hand.horn(note, 0.12);
      // Far off, an octave higher, over the piano.
      for (const note of line(96, [[74, 3], [76, 1], [72, 3], [71, 1], [70, 3], [69, 1], [69, 4], [67, 2], [70, 2], [69, 2], [61, 2], [62, 6]])) hand.horn(note, 0.05);
    },
  },
  // Quick and low, so that the guns stay in front of it.
  battle: {
    pace: 98,
    chords: ['Dm', 'Dm', 'Dm', 'Dm', 'Bb', 'Bb', 'C', 'C', 'Dm', 'Dm', 'Gm', 'Gm', 'Bb', 'Bb', 'A', 'A', 'F', 'F', 'C', 'C', 'Gm', 'Gm', 'Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'Asus', 'Asus', 'A', 'A'],
    write(hand, chords) {
      chords.forEach((name, bar) => {
        const [bass, ...upper] = CHORDS[name];
        const at = bar * 4;
        const part = Math.floor(bar / 8);
        const low = bass < 40 ? bass + 12 : bass;
        // The low strings keep walking all the way through.
        [0, 0, 12, 0, 7, 0, 12, 7].forEach((up, n) => hand.pluck([at + n / 2, low + up, 0.42], n % 4 === 0 ? 0.17 : 0.1));
        hand.timpani(at, bass < 38 ? bass + 12 : bass, 0.2);
        if (bar % 2 === 1) for (const late of [2.5, 3, 3.5]) hand.timpani(at + late, bass < 38 ? bass + 12 : bass, 0.1);
        if (part > 0) for (const note of upper) hand.strings([at, note, 4], part === 3 ? 0.032 : 0.022, 800 + part * 150);
        if (part === 1 || part === 2) {
          for (const beat of [1, 2.5, 3]) hand.snare(at + beat, 0.05);
          if (bar % 4 === 3) for (let n = 0; n < 6; n++) hand.snare(at + 3 + n / 6, 0.02 + n * 0.008);
        }
      });
      for (const note of line(64, [
        [69, 3], [67, 1], [65, 2], [69, 2], [67, 3], [64, 1], [60, 4],
        [70, 3], [69, 1], [67, 2], [70, 2], [69, 6], [null, 2],
      ])) hand.horn(note, 0.11);
      for (const note of line(96, [[65, 4], [62, 4], [67, 4], [70, 4], [69, 8], [73, 6]])) hand.horn(note, 0.07);
    },
  },
};

export const lengthOf = ({ pace, chords }: Score): number => (chords.length * 4 * 60) / pace;
export function notesOf(score: Score): Written[] {
  const hand = new Hand(60 / score.pace);
  score.write(hand, score.chords);
  return hand.notes;
}

/** Nothing in the music is high enough to need more. */
const RATE = 22050;
/** How long the hall rings on. */
const HALL = 2.2;
/** Seconds worked out at a time. A browser goes through every note for the whole length, so short stretches are far quicker. */
const STRETCH = 6;

export async function perform(piece: Piece): Promise<AudioBuffer> {
  const score = SCORES[piece];
  const notes = notesOf(score);
  const loop = new AudioBuffer({ length: Math.round(lengthOf(score) * RATE), sampleRate: RATE });
  const data = loop.getChannelData(0);
  for (let from = 0; from < lengthOf(score); from += STRETCH) {
    const now = notes.filter((n) => n.at >= from && n.at < from + STRETCH);
    if (now.length === 0) continue;
    const audio = new OfflineAudioContext(1, Math.ceil((Math.max(...now.map((n) => n.ends)) - from + HALL) * RATE), RATE);
    const [both, hall, wet] = [audio.createGain(), echo(audio, HALL, 1), audio.createGain()];
    wet.gain.value = 0.55;
    both.connect(audio.destination);
    both.connect(hall).connect(wet).connect(audio.destination);
    const desk = new Desk(audio, both);
    for (const note of now) note.play(desk, note.at - from);
    const played = (await audio.startRendering()).getChannelData(0);
    // What rings on past the end rings on into the beginning, so nobody hears where it starts again.
    const start = Math.round(from * RATE);
    for (let i = 0; i < played.length; i++) data[(start + i) % data.length] += played[i];
  }
  return loop;
}
