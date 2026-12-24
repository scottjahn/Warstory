/** What the attacks and scenes can use of the board: who stands where, how to move them, and what flies through the air. */
import type { Group, Mesh, MeshBasicMaterial, RingGeometry, Vector3 } from 'three';
import type { TargetId, UnitType } from '../../../engine';
import type { Effects } from './effects';
import type { State } from './looks';

/** What the board has to know about a unit. */
export interface BoardUnit {
  id: string;
  card: string;
  type: UnitType;
  mine: boolean;
  ring: 'usable' | 'selected' | 'aim' | null;
  state: State;
  guard: boolean;
  dugIn: boolean;
}

/** A model with its moving parts, not on a base. */
export interface Figure {
  body: Group;
  parts: Map<string, Group[]>;
  meshes: Mesh[];
  /** The ink lines around it. */
  lines: Mesh[];
  muzzles: Vector3[];
}

export interface Piece extends Figure {
  unit: BoardUnit;
  /** On the ground, where its base stands. */
  at: Vector3;
  goal: Vector3;
  /** The radius of its base. */
  size: number;
  group: Group;
  ring: Mesh<RingGeometry, MeshBasicMaterial>;
  /** Shown while the unit has Guard, or is Dug In, and how far up they are: 0 to 1. */
  plates: Group;
  bags: Group;
  up: { plates: number; bags: number };
  rest: number;
  height: number;
  lift: number;
  model: string;
}

/** Something that goes on for a while. `run` gets the time since it began. */
export interface Move {
  piece: Piece | null;
  age: number;
  length: number;
  run: (ms: number) => void;
  done?: () => void;
}

export interface World {
  effects: Effects;
  /** The radius of a usual base. */
  size: number;
  /** Half of the ground that can be seen, from the middle. */
  edge: { x: number; z: number };
  units(mine: boolean): Piece[];
  piece(id: TargetId): Piece | undefined;
  /** The middle of that side's row, on the ground. */
  row(mine: boolean): Vector3;
  move(piece: Piece | null, length: number, run: Move['run'], options?: { delay?: number; done?: () => void }): void;
  later(delay: number, what: () => void): void;
  /** The middle of a unit or leader, a little above the ground. */
  targetAt(id: TargetId): Vector3 | null;
  /** The middle of a model, wherever it is just now. */
  spotOf(piece: Piece): Vector3;
  /** Where a muzzle is once the model has turned to `yaw`. */
  muzzleAt(piece: Piece, i: number, yaw: number): Vector3;
  /** Somebody who is not a unit on the board. Has to be sent away again. */
  invite(key: string, mine: boolean, size: number): Figure;
  dismiss(figure: Figure): void;
  /** Lays a colour over the ground and dims the light: 0 is off, 1 is as strong as it gets. */
  veil(colour: number, strength: number): void;
}

export const { min, max } = Math;
const { sin, cos, atan2 } = Math;
export const clamp = (x: number): number => min(1, max(0, x));
export const ease = (x: number): number => { const k = clamp(x); return k * k * (3 - 2 * k); };
/** 0 before `from`, 1 after `to`. */
export const over = (ms: number, from: number, to: number): number => ease((ms - from) / (to - from));
/** The shorter way round. */
export const turnTo = (from: number, to: number): number => atan2(sin(to - from), cos(to - from));
/** Which way a model has to be turned to look along this. */
export const yawOf = (way: Vector3): number => atan2(-way.x, -way.z);
export const spin = ({ parts }: Figure, ms: number): void => { for (const p of parts.get('propeller') ?? []) p.rotation.z = ms / 18; };
