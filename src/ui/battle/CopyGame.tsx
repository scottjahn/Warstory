import { useState } from 'react';
import { version } from '../../../package.json';
import { content } from '../../content';
import type { Battle } from '../../game/battle';
import { gameText } from '../../game/record';
import { LEVEL_NAMES } from '../Menu';

/** The whole battle so far as text, to paste into a note or a message. */
function textOf(battle: Battle): string {
  const { view, log } = battle.getSnapshot();
  const name = (leader: string) => content.leaders[leader].name.split(' ').at(-1)!;
  const end = !view.result ? 'Not finished.' : view.result.winner === 'draw' ? 'A draw.' : view.result.winner === view.seat ? 'Won.' : 'Lost.';
  return gameText(`Warstory ${version}: ${name(view.you.leader)} against ${name(view.opponent.leader)} (${LEVEL_NAMES[battle.level]}), turn ${view.turn}. ${end}`, log, battle.record());
}

export function CopyGame({ battle }: { battle: Battle }) {
  const [copied, setCopied] = useState(false);
  /** Shown to copy by hand where the browser does not let a page copy. */
  const [text, setText] = useState<string | null>(null);
  if (text !== null) return <textarea className="copy-text" aria-label="This game as text" readOnly value={text} onFocus={(e) => e.target.select()} />;
  return (
    <button
      type="button"
      onClick={async () => {
        const game = textOf(battle);
        try {
          await navigator.clipboard.writeText(game);
          setCopied(true);
        } catch {
          setText(game);
        }
      }}
    >
      {copied ? 'Copied' : 'Copy this game'}
    </button>
  );
}
