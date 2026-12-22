import { useEffect, useRef, type ReactNode } from 'react';

/** A sheet over the battle. Escape closes it when it can be closed, and focus moves into it. */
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
