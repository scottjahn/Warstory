import { loadBoard, type Board } from '../../game/board';
import { browserStorage } from '../../game/saves';

/** The board this device shows. People who turn motion off always get the flat one. */
export const currentBoard = (): Board => (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'flat' : loadBoard(browserStorage()));

/** Leaves time for the models when there are any. Tests play at once. */
export const paceFor = <P extends string | undefined>(pace: P): P | 'models' => (pace === 'normal' && currentBoard() !== 'flat' ? 'models' : pace);
