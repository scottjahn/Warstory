import { useEffect, useRef, type ReactNode } from 'react';

/** What the Tab key stops at. */
const STOPS = 'button:not(:disabled), a[href], input:not(:disabled), select, textarea';

/** A sheet over the battle. Escape closes it when it can be closed. Focus moves into it and stays there until then. */
export function Dialog({ label, className = '', onClose, children }: { label: string; className?: string; onClose?: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => previous?.focus?.();
  }, []);
  return (
    <div className="veil" onClick={(e) => e.target === e.currentTarget && onClose?.()} onPointerDown={(e) => e.stopPropagation()}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`dialog ${className}`}
        onKeyDown={(e) => {
          if (e.key === 'Tab') {
            // A dialog over another one is inside it as React sees it, and only the upper one counts.
            e.stopPropagation();
            const stops = [...box.current!.querySelectorAll<HTMLElement>(STOPS)];
            const leaving = document.activeElement === (e.shiftKey ? stops[0] : stops.at(-1)) || (e.shiftKey && document.activeElement === box.current);
            if (!leaving) return;
            e.preventDefault();
            stops.at(e.shiftKey ? -1 : 0)?.focus();
          }
          if (e.key !== 'Escape' || !onClose) return;
          e.stopPropagation();
          onClose();
        }}
      >
        {children}
      </div>
    </div>
  );
}
