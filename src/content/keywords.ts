import type { Card, Keyword, TypeGroup } from '../engine';

export interface Term {
  name: string;
  text: string;
}

/** Each keyword's name, and its meaning as shown in the game. */
export const KEYWORDS: Record<Keyword, Term> = {
  blitz: { name: 'Blitz', text: 'Can attack on the turn it is deployed.' },
  guard: { name: 'Guard', text: 'Enemy units must attack this before any target without Guard.' },
  ambush: { name: 'Ambush', text: 'When attacked, deals its damage first. If that destroys the attacker, it takes none back.' },
  bombard: { name: 'Bombard', text: 'Takes no damage back when it attacks.' },
  overrun: { name: 'Overrun', text: 'When it attacks a unit, damage beyond what was needed to destroy it hits the enemy leader.' },
  armor1: { name: 'Armor 1', text: 'Every hit on this deals 1 less damage, but never less than 1.' },
  armor2: { name: 'Armor 2', text: 'Every hit on this deals 2 less damage, but never less than 1.' },
  dugIn: { name: 'Dug In', text: 'Ignores the first damage it would take.' },
  concealed: { name: 'Concealed', text: 'Enemies cannot attack or choose this until it attacks. Random effects and effects on "all" still reach it.' },
};

/** What cards call each type of unit. */
export const TYPE_NAMES: Record<TypeGroup, string> = { infantry: 'Infantry', tank: 'Tank', artillery: 'Artillery', air: 'Air', naval: 'Naval', land: 'Land' };

/** Other words on cards that need explaining. */
export const TERMS = {
  deploy: { name: 'Deploy', text: 'Happens when you play this from your hand.' },
  lastStand: { name: 'Last Stand', text: 'Happens when this is destroyed.' },
  suppressed: { name: 'Suppressed', text: "The unit cannot attack during its owner's next turn." },
  land: { name: 'Land', text: 'Any Infantry, Tank or Artillery unit.' },
} satisfies Record<string, Term>;

const SPOKEN: [RegExp, Term][] = [
  [/^Deploy:/, TERMS.deploy],
  [/Last Stand:/, TERMS.lastStand],
  [/Suppress/, TERMS.suppressed],
  [/\bLand unit/, TERMS.land],
  ...Object.values(KEYWORDS).map((term): [RegExp, Term] => [new RegExp(`\\b${term.name}\\b`), term]),
];

/** Every special word in a card's text. */
export const termsIn = (text: string): Term[] => SPOKEN.filter(([word]) => word.test(text)).map(([, term]) => term);

/** Everything on a card that needs explaining: the keywords a unit has now (or as printed), then the words in its text. */
export function termsOn(card: Card, keywords = card.kind === 'unit' ? card.keywords : []): Term[] {
  return [...new Set([...keywords.map((k) => KEYWORDS[k]), ...termsIn(card.text)])];
}
