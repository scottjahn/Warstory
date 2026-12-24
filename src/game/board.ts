/** How units look on the board, chosen in the menu and kept on this device. */
import type { Storage } from './saves';

/** Models, or the flat board with cards for slow devices and quiet eyes. */
export type Board = 'models' | 'flat';

const KEY = 'warstory.board';

export function loadBoard(storage: Storage | null): Board {
  try {
    // Version 0.8.1 kept the names of three looks here. All of them mean models now.
    return storage?.getItem(KEY) === 'flat' ? 'flat' : 'models';
  } catch {
    return 'models';
  }
}

export function saveBoard(board: Board, storage: Storage | null): void {
  try {
    storage?.setItem(KEY, board);
  } catch {
    // It counts until the page is closed.
  }
}
