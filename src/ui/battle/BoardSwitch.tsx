import type { Board } from '../../game/board';
import { chooseBoard, wantsStillness } from './currentBoard';

/** Goes from the models to the flat board and back, for this device. */
export function BoardSwitch({ board, onChange }: { board: Board; onChange: (board: Board) => void }) {
  // People who turn motion off have the flat board already.
  if (wantsStillness()) return null;
  const other = board === 'flat' ? 'models' : 'flat';
  return (
    <button
      type="button"
      onClick={() => {
        chooseBoard(other);
        onChange(other);
      }}
    >
      {other === 'flat' ? 'Show flat cards' : 'Show units in 3D'}
    </button>
  );
}
