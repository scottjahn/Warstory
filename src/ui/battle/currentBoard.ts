import { useSyncExternalStore } from 'react';
import { loadBoard, saveBoard, type Board } from '../../game/board';
import type { Timing } from '../../game/playback';
import { browserStorage } from '../../game/saves';
import { modelPace } from '../../game/staging';
import { onSettings, tellAll, wantsStillness } from '../settings';

/** Set when this device turns out not to be able to draw models, until the page is loaded again or they are asked for again. */
let unable = false;
export function withoutModels(): void {
  unable = true;
  tellAll();
}

/** The board this device shows. People who turn motion off always get the flat one. */
export const currentBoard = (): Board => (unable || wantsStillness() ? 'flat' : loadBoard(browserStorage()));
export const useBoard = (): Board => useSyncExternalStore(onSettings, currentBoard);
export function chooseBoard(board: Board): void {
  unable = false;
  saveBoard(board, browserStorage());
  tellAll();
}

/** Leaves time for the models while there are any. The board can change in the middle of a battle. */
export const boardTiming: Timing = (...event) => (currentBoard() === 'flat' ? undefined : modelPace(...event));
