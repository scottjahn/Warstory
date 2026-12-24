/** How units look on the board, chosen on the test bench and kept on this device. */
import type { Storage } from './saves';

/** The flat board shows cards. The others show models, all the same ones in another look. */
export const BOARDS = ['flat', 'poster', 'painted', 'pieces'] as const;
export type Board = (typeof BOARDS)[number];
/** A look for models. */
export type Look = Exclude<Board, 'flat'>;

const KEY = 'warstory.board';

export function loadBoard(storage: Storage | null): Board {
  try {
    return BOARDS.find((board) => board === storage?.getItem(KEY)) ?? 'flat';
  } catch {
    return 'flat';
  }
}

export function saveBoard(board: Board, storage: Storage | null): void {
  try {
    storage?.setItem(KEY, board);
  } catch {
    // The flat board stays.
  }
}
