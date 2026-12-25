import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Dialog } from './Dialog';

const said = (line: string): string => line.replace(/^# /, '').trim();

/** Reads the log out as it grows. Only the last lines are here, or a screen reader would find the whole battle twice. */
export function Announcer({ log }: { log: string[] }) {
  const from = Math.max(0, log.length - 8);
  return (
    <div className="sr-only" role="log" aria-label="What is happening">
      {log.slice(from).map((line, i) => <p key={from + i}>{said(line)}</p>)}
    </div>
  );
}

export function LogLines({ log }: { log: string[] }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [log]);
  return (
    <ol ref={list} className="log-lines">
      {log.map((line, i) => (
        <li key={i} className={line.startsWith('# ') ? 'turn' : line.startsWith('  ') ? 'detail' : ''}>
          {said(line)}
        </li>
      ))}
    </ol>
  );
}

interface LogSheetProps {
  log: string[];
  over: boolean;
  onClose: () => void;
  onConcede: () => void;
  onLeave: () => void;
  /** Where leaving goes, for a battle that is not saved. */
  exit?: string;
  /** Where leaving goes once the battle is over. */
  home?: string;
  copy: ReactNode;
  /** The name of a campaign battle. */
  title?: string;
  /** Who the opponent is in an online game, or the rules of a campaign battle. */
  about?: string;
  /** There is no connection to a server that needs to know. */
  offline?: boolean;
}

export function LogSheet({ log, over, onClose, onConcede, onLeave, exit, home = 'Main menu', copy, title = 'Battle log', about, offline = false }: LogSheetProps) {
  const [sure, setSure] = useState(false);
  return (
    <Dialog label="Battle log" className="log-sheet" onClose={onClose}>
      <h2>{title}</h2>
      {about && <p>{about}</p>}
      <LogLines log={log} />
      <footer>
        <button type="button" className="primary" onClick={onClose}>Back to battle</button>
        <button type="button" onClick={onLeave}>{exit ?? (over ? home : 'Save and leave')}</button>
        {copy}
        {!over && (
          <button type="button" className="danger" disabled={offline} onClick={() => (sure ? onConcede() : setSure(true))}>
            {sure ? 'Tap again to concede' : 'Concede'}
          </button>
        )}
      </footer>
    </Dialog>
  );
}
