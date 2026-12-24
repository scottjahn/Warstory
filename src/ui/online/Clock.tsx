import { useEffect, useState } from 'react';
import { play } from '../sound/player';

/** Under this many seconds the clock stands out. */
const SOON = 15;

const secondsTo = (deadline: number | null): number | null => (deadline === null ? null : Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));

function useSeconds(deadline: number | null): number | null {
  const [seconds, setSeconds] = useState(() => secondsTo(deadline));
  useEffect(() => {
    const tick = () => setSeconds(secondsTo(deadline));
    tick();
    const timer = deadline === null ? undefined : setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [deadline]);
  return seconds;
}

/** How long whoever is to move has left. */
export function Clock({ deadline }: { deadline: number | null }) {
  const seconds = useSeconds(deadline);
  if (seconds === null) return null;
  return (
    <span className={`clock${seconds <= SOON ? ' soon' : ''}`} aria-hidden="true">
      {`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}
    </span>
  );
}

/** Tells a screen reader when little time is left, without reading out every second. */
export function TimeWarning({ deadline }: { deadline: number | null }) {
  const seconds = useSeconds(deadline);
  const soon = seconds !== null && seconds <= SOON && seconds > 0;
  useEffect(() => {
    if (soon) play([{ sound: 'hurry', at: 0 }]);
  }, [soon]);
  return <p className="sr-only" role="status">{soon ? `Less than ${SOON} seconds left` : ''}</p>;
}
