import { useState } from 'react';
import { Dialog } from './battle/Dialog';

interface Props {
  title: string;
  hint: string;
  action: string;
  onClose: () => void;
  /** Uses what was pasted, or says what is wrong with it. */
  onRead: (text: string) => string | void;
}

/** A sheet to paste a code into. */
export function PasteCode({ title, hint, action, onClose, onRead }: Props) {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  return (
    <Dialog label={title} className="deck-sheet" onClose={onClose}>
      <h2>{title}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setProblem(onRead(text) ?? '');
        }}
      >
        <label htmlFor="pasted-code">{hint}</label>
        <textarea id="pasted-code" className="code-box" autoCapitalize="characters" autoComplete="off" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
        {problem && <p role="alert" className="problem">{problem}</p>}
        <footer>
          <button type="submit" className="primary">{action}</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </footer>
      </form>
    </Dialog>
  );
}
