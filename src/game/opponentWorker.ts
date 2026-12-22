/** Runs the computer player away from the screen, so nothing freezes while it thinks. */
import { computerPlayer, type Level } from '../ai/planner';
import { content } from '../content';
import type { Command, PlayerView, RngState } from '../engine';

export interface Question {
  id: number;
  level: Level;
  view: PlayerView;
  rng: RngState;
}
export interface Answer {
  id: number;
  command: Command;
}

self.onmessage = ({ data: { id, level, view, rng } }: MessageEvent<Question>) => {
  const answer: Answer = { id, command: computerPlayer(level)(view, content, rng) };
  self.postMessage(answer);
};
