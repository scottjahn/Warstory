import { loadBoard, saveBoard, type Board } from '../../game/board';
import type { Timing } from '../../game/playback';
import { browserStorage } from '../../game/saves';
import { modelPace } from '../../game/staging';

/** People who turn motion off always get the flat board. */
export const wantsStillness = (): boolean => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
/** Set when this device turns out not to be able to draw models, until the page is loaded again or they are asked for again. */
let unable = false;
export const withoutModels = (): void => void (unable = true);

/** The board this device shows. */
export const currentBoard = (): Board => (unable || wantsStillness() ? 'flat' : loadBoard(browserStorage()));
export function chooseBoard(board: Board): void {
  unable = false;
  saveBoard(board, browserStorage());
}

/** Leaves time for the models while there are any. The board can change in the middle of a battle. */
export const boardTiming: Timing = (...event) => (currentBoard() === 'flat' ? undefined : modelPace(...event));
