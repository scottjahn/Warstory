/**
 * Plays the sounds and the music. Browsers allow neither before the page has been touched, so everything begins with the
 * first tap or key. Where there is no Web Audio, nothing is heard and nothing breaks.
 */
import { LOUDEST } from '../../game/settings';
import { onSettings, settings } from '../settings';
import type { Cue } from './cues';
import { perform, type Piece } from './music';
import { Desk, echo, softClip, SOUNDS, type Recipe, type SoundName } from './recipes';

/** The ear hears loudness in steps like these. */
const level = (volume: number): number => (volume / LOUDEST) ** 1.7;
const RATE = 32000;
/** More at once is only noise. */
const MOST = 14;

interface Studio {
  audio: AudioContext;
  sounds: GainNode;
  music: GainNode;
}
let studio: Studio | null = null;

function open(): Studio | null {
  if (studio || typeof AudioContext === 'undefined' || typeof OfflineAudioContext === 'undefined') return studio;
  try {
    // On an iPhone, the switch for silence counts, and somebody's own music goes on.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'ambient';
    const audio = new AudioContext();
    const [sounds, music, limit] = [audio.createGain(), audio.createGain(), audio.createDynamicsCompressor()];
    limit.threshold.value = -10;
    limit.ratio.value = 8;
    limit.attack.value = 0.002;
    limit.release.value = 0.18;
    limit.connect(audio.destination);
    sounds.connect(limit);
    music.connect(limit);
    const [field, far] = [echo(audio, 1.6), audio.createGain()];
    far.gain.value = 0.22;
    sounds.connect(field).connect(far).connect(limit);
    studio = { audio, sounds, music };
    setLevels();
  } catch {
    // No sound card, or too many pages with sound open.
  }
  return studio;
}

function setLevels(): void {
  if (!studio) return;
  const { sound, music } = settings();
  const { currentTime } = studio.audio;
  studio.sounds.gain.setTargetAtTime(level(sound) * 1.1, currentTime, 0.03);
  studio.music.gain.setTargetAtTime(level(music) * 2.2, currentTime, 0.1);
  goOn();
}

/* Sounds */

const made = new Map<SoundName, Promise<AudioBuffer> | AudioBuffer>();
function make(name: SoundName): Promise<AudioBuffer> | AudioBuffer {
  const kept = made.get(name);
  if (kept) return kept;
  const audio = new OfflineAudioContext(1, Math.ceil(SOUNDS[name].lasts * RATE), RATE);
  const clip = softClip(audio);
  clip.connect(audio.destination);
  SOUNDS[name].make(new Desk(audio, clip));
  const work = audio.startRendering().then((buffer) => {
    made.set(name, buffer);
    return buffer;
  });
  made.set(name, work);
  return work;
}
/** Makes them all, one after another, so that the first shot is not late. */
async function makeAll(): Promise<void> {
  for (const name of Object.keys(SOUNDS) as SoundName[]) await make(name);
}

const playing = new Set<{ stop: () => void; from: number }>();
const last = new Map<SoundName, number>();

export function play(cues: Cue[]): void {
  if (cues.length === 0 || settings().sound === 0 || !studio || studio.audio.state !== 'running') return;
  const { audio } = studio;
  const asked = audio.currentTime;
  for (const cue of cues) {
    const buffer = make(cue.sound);
    if (buffer instanceof AudioBuffer) start(cue, buffer, asked);
    else void buffer.then((b) => start(cue, b, asked)).catch(() => {});
  }
}
function start({ sound, at, loud = 1 }: Cue, buffer: AudioBuffer, asked: number): void {
  if (!studio || playing.size >= MOST) return;
  const { audio, sounds } = studio;
  const { peak = 0 }: Recipe = SOUNDS[sound];
  const now = audio.currentTime;
  // Never quite the same twice.
  const rate = ['yourTurn', 'theirTurn', 'victory', 'defeat', 'message', 'hurry', 'tick'].includes(sound) ? 1 : 0.94 + Math.random() * 0.12;
  const begins = asked + at / 1000 - peak / rate;
  const from = Math.max(now, begins);
  const missed = (from - begins) * rate;
  if (missed >= buffer.duration || from - (last.get(sound) ?? -1) < 0.03) return;
  last.set(sound, from);
  const [source, volume] = [audio.createBufferSource(), audio.createGain()];
  source.buffer = buffer;
  source.playbackRate.value = rate;
  // Cut into the middle softly.
  volume.gain.setValueAtTime(missed > 0.02 ? 0 : loud, from);
  if (missed > 0.02) volume.gain.linearRampToValueAtTime(loud, from + 0.04);
  source.connect(volume).connect(sounds);
  source.start(from, missed);
  const voice = {
    from,
    stop() {
      volume.gain.cancelScheduledValues(audio.currentTime);
      volume.gain.setTargetAtTime(0, audio.currentTime, 0.05);
      source.stop(audio.currentTime + 0.3);
    },
  };
  playing.add(voice);
  source.onended = () => playing.delete(voice);
}
/** Drops what has not been heard yet, because the screen has gone on without it. */
export function hush(): void {
  const now = studio?.audio.currentTime ?? 0;
  for (const voice of playing) if (voice.from > now + 0.02) voice.stop();
}
/** So that moving the slider can be heard. */
export const sample = (): void => play([{ sound: 'cannon', at: 0 }]);

export function vibrate(ms: number): void {
  if (ms > 0 && settings().vibrate) navigator.vibrate?.(ms);
}

/* Music */

let wanted: Piece | null = 'menu';
let now: { piece: Piece; source: AudioBufferSourceNode; volume: GainNode } | null = null;
const pieces = new Map<Piece, Promise<AudioBuffer>>();

/** What should be heard from now on. One piece fades into the other. */
export function setMusic(piece: Piece | null): void {
  wanted = piece;
  goOn();
}
function goOn(): void {
  if (!studio || studio.audio.state !== 'running') return;
  const piece = settings().music === 0 ? null : wanted;
  if (now?.piece === piece || (!now && !piece)) return;
  if (now) {
    const { source, volume } = now;
    volume.gain.setTargetAtTime(0, studio.audio.currentTime, 0.5);
    source.stop(studio.audio.currentTime + 3);
    now = null;
  }
  if (!piece) return;
  const work = pieces.get(piece) ?? perform(piece);
  pieces.set(piece, work);
  void work.then((buffer) => {
    // Something else may be wanted by now, or it may have begun already.
    if (!studio || now || wanted !== piece || settings().music === 0) return;
    const { audio, music } = studio;
    const [source, volume] = [audio.createBufferSource(), audio.createGain()];
    source.buffer = buffer;
    source.loop = true;
    volume.gain.setValueAtTime(0, audio.currentTime);
    volume.gain.linearRampToValueAtTime(1, audio.currentTime + 2);
    source.connect(volume).connect(music);
    source.start();
    now = { piece, source, volume };
  }).catch(() => pieces.delete(piece));
}

/** To be called once, when the page opens. */
export function listen(): void {
  function wake(): void {
    const first = !studio;
    const { sound, music } = settings();
    // Somebody who wants no sound does not pay for it either.
    if (sound === 0 && music === 0) return;
    const opened = open();
    if (!opened) return;
    if (opened.audio.state !== 'running') void opened.audio.resume().then(goOn).catch(() => {});
    else goOn();
    if (first) void makeAll().catch(() => {});
  }
  for (const type of ['pointerup', 'keyup', 'click']) addEventListener(type, wake, { capture: true, passive: true });
  addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('button:enabled, a')) play([{ sound: 'tick', at: 0 }]);
  }, { passive: true });
  // Not a sound from a page nobody is looking at.
  document.addEventListener('visibilitychange', () => {
    if (!studio) return;
    if (document.hidden) void studio.audio.suspend();
    else void studio.audio.resume().then(goOn).catch(() => {});
  });
  onSettings(setLevels);
}
