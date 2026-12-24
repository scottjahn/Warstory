/** Fixed phrases instead of a chat: friendly by design, and nobody can be insulted by a stranger. */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { PHRASE_GAP, PHRASES, type Phrase } from '../../game/online/protocol';
import type { Said } from '../../game/online/session';
import { Dialog } from '../battle/Dialog';
import { play } from '../sound/player';

export interface Talk {
  said: Said | null;
  /** The other player's phrases are not shown. */
  muted: boolean;
  onSay: (phrase: Phrase) => void;
  onMute: (muted: boolean) => void;
}

/** How long a phrase stays on the screen. */
const SHOWN = 4500;

/** The last thing somebody said, beside their leader. */
export function Bubble({ said, name }: { said: Said | null; name: string }) {
  const [old, setOld] = useState(said?.id ?? 0);
  const id = said?.id ?? 0;
  const mine = said?.mine ?? true;
  useEffect(() => {
    if (id === old) return;
    if (!mine) play([{ sound: 'message', at: 0 }]);
    const timer = setTimeout(() => setOld(id), SHOWN);
    return () => clearTimeout(timer);
  }, [id, old, mine]);
  const shown = said && id !== old ? said : null;
  return (
    <div role="status">
      {shown && (
        <p key={id} className={`said ${mine ? 'mine' : 'theirs'}`}>
          <span className="sr-only">{mine ? 'You say: ' : `${name} says: `}</span>
          {PHRASES[shown.phrase]}
        </p>
      )}
    </div>
  );
}

/** Opens the phrases to choose from. */
export function TalkButton({ talk: { said, muted, onSay, onMute }, disabled }: { talk: Talk; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  // One at a time: the server would not pass on a second one so soon either.
  const [waiting, setWaiting] = useState(false);
  const id = said?.id ?? 0;
  const mine = said?.mine ?? false;
  useEffect(() => {
    if (!mine) return;
    setWaiting(true);
    const timer = setTimeout(() => setWaiting(false), PHRASE_GAP);
    return () => clearTimeout(timer);
  }, [id, mine]);
  return (
    <>
      <button type="button" className="talk" disabled={disabled} onClick={() => setOpen(true)}>Say something</button>
      {open && createPortal(
        <Dialog label="Say something" className="phrases" onClose={() => setOpen(false)}>
          <h2>Say something</h2>
          <div className="choices">
            {(Object.entries(PHRASES) as [Phrase, string][]).map(([phrase, words]) => (
              <button
                key={phrase}
                type="button"
                disabled={disabled || waiting}
                onClick={() => {
                  onSay(phrase);
                  setOpen(false);
                }}
              >
                {words}
              </button>
            ))}
          </div>
          <label className="check">
            <input type="checkbox" checked={!muted} onChange={(e) => onMute(!e.target.checked)} />
            <span>Show me what they say</span>
          </label>
          <footer>
            <button type="button" onClick={() => setOpen(false)}>Close</button>
          </footer>
        </Dialog>,
        document.body,
      )}
    </>
  );
}
