import type { Keyword } from '../engine';

/** Each keyword's name, and its meaning as shown in the game. */
export const KEYWORDS: Record<Keyword, { name: string; text: string }> = {
  blitz: { name: 'Blitz', text: 'Can attack on the turn it is deployed.' },
  guard: { name: 'Guard', text: 'Enemy units must attack this before any target without Guard.' },
};
