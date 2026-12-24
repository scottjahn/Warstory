import { useEffect, useState, type RefObject } from 'react';

/** A ring around the thing on the battle screen that a lesson is about. It is only something to see: the words say it too. */
export function Pointer({ at, within }: { at: string | null; within: RefObject<HTMLElement | null> }) {
  const [box, setBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  useEffect(() => {
    const measure = () => {
      const [root, thing] = [within.current, at ? within.current?.querySelector(at) : null];
      if (!root || !thing) return setBox(null);
      const [outer, inner] = [root.getBoundingClientRect(), thing.getBoundingClientRect()];
      setBox({ left: inner.left - outer.left, top: inner.top - outer.top, width: inner.width, height: inner.height });
    };
    measure();
    // A card that is picked up takes a moment to rise.
    const timer = setInterval(measure, 250);
    window.addEventListener('resize', measure);
    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', measure);
    };
  }, [at, within]);
  return box && <span className="pointer" style={box} aria-hidden="true" />;
}
