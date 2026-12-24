/** What the models do, card by card, and how long it takes. The battle waits that long, and the board moves in step. */
import { content } from '../content';
import type { GameEvent, PlayerView, TargetId, UnitType } from '../engine';
import type { Timing } from './playback';

/** How a unit attacks, and from the order until it hits. */
export const HITS_AFTER = {
  /** Infantry run up, firing. */
  charge: 520,
  /** From where they stand, one shot after another. */
  burst: 480,
  snipe: 460,
  throw: 620,
  cannon: 480,
  howitzer: 720,
  mortar: 820,
  rockets: 900,
  broadside: 720,
  torpedoes: 820,
  /** Aircraft take off from the deck. */
  launch: 960,
  dive: 760,
  bombs: 820,
  diveBomb: 900,
  airTorpedo: 880,
} as const;
export type Attack = keyof typeof HITS_AFTER;

const BY_TYPE: Record<UnitType, Attack> = { infantry: 'charge', tank: 'cannon', artillery: 'howitzer', air: 'dive', naval: 'broadside' };
const OWN: Partial<Record<string, Attack>> = {
  'combat-engineers': 'throw', partisans: 'throw',
  'machine-gun-nest': 'burst', 'entrenched-infantry': 'burst', 'pavlovs-house': 'burst', 'mannerheim-line': 'burst', 'armored-car': 'burst', 'flak-battery': 'burst',
  sharpshooter: 'snipe', 'simo-hayha': 'snipe',
  'anti-tank-gun': 'cannon', '88-mm-gun': 'cannon', 'mortar-team': 'mortar', 'katyusha-battery': 'rockets',
  'torpedo-boat': 'torpedoes', 'submarine-i-19': 'torpedoes', yukikaze: 'torpedoes', 'uss-enterprise': 'launch', 'carrier-akagi': 'launch',
  'medium-bomber': 'bombs', 'lancaster-bomber': 'bombs', 'b-17-flying-fortress': 'bombs', 'night-witches': 'bombs', stuka: 'diveBomb', 'kate-torpedo-bomber': 'airTorpedo',
};
export function attackOf(id: string): Attack {
  const card = content.cards[id];
  return OWN[id] ?? BY_TYPE[card?.kind === 'unit' ? card.type : 'infantry'];
}

/** What is seen for each operation, and for each leader's Directive, and how long until it takes effect. */
export const SCENES = {
  'field-repairs': 620,
  'forced-march': 560,
  fortify: 700,
  'smoke-screen': 700,
  'strafing-run': 900,
  'air-strike': 1050,
  requisition: 900,
  'artillery-barrage': 950,
  'direct-hit': 850,
  'operation-dynamo': 850,
  'their-finest-hour': 1000,
  'bletchley-park': 850,
  'captured-fuel': 900,
  'devils-gardens': 700,
  'relentless-advance': 650,
  'war-bonds': 750,
  'production-line': 1000,
  'operation-overlord': 950,
  ura: 700,
  'siberian-reserves': 1050,
  'operation-bagration': 950,
  'long-lance-torpedo': 850,
  'night-action': 800,
  'decisive-battle': 1000,
  'dawn-raid': 1050,
  'molotov-cocktail': 620,
  'motti-tactics': 850,
  'deep-winter': 950,
  'reserve-crate': 850,
  churchill: 600,
  rommel: 600,
  roosevelt: 900,
  zhukov: 750,
  yamamoto: 850,
  mannerheim: 700,
} as const;
export type SceneName = keyof typeof SCENES;
export const isScene = (name: string): name is SceneName => name in SCENES;

/** Events that begin something new, so what follows them has nothing to do with what went before. */
const CAUSES: GameEvent['type'][] = ['attacked', 'cardPlayed', 'directiveUsed', 'abilityUsed', 'turnStarted', 'turnEnded', 'gameOver'];

/** Everybody the next events reach, and who of them is hurt by it, in the order in which it happens. */
export function reached(coming: GameEvent[]): { all: TargetId[]; hurt: TargetId[] } {
  const end = coming.findIndex((e) => CAUSES.includes(e.type));
  const [all, hurt] = [new Set<TargetId>(), new Set<TargetId>()];
  for (const event of end < 0 ? coming : coming.slice(0, end)) {
    if (event.type === 'unitDeployed') continue;
    const id = 'unit' in event ? event.unit : (event.type === 'damaged' || event.type === 'restored') ? event.target : null;
    if (id === null) continue;
    all.add(id);
    // Losing Dug In is a hit too.
    if (event.type === 'damaged' || (event.type === 'keywordLost' && event.keyword === 'dugIn') || event.type === 'suppressed' || event.type === 'unitDestroyed') hurt.add(id);
  }
  return { all: [...all], hurt: [...hurt] };
}

const cardOf = (id: string, view: PlayerView): string => [...view.you.units, ...view.opponent.units].find((u) => u.id === id)?.card ?? '';

export const modelPace: Timing = (event, view, coming) => {
  switch (event.type) {
    case 'attacked':
      return HITS_AFTER[attackOf(cardOf(event.unit, view))];
    case 'cardPlayed':
      return isScene(event.card) ? SCENES[event.card] : undefined;
    case 'directiveUsed':
      return SCENES[(event.seat === view.seat ? view.you : view.opponent).leader as SceneName];
    case 'abilityUsed':
      return reached(coming).hurt.length > 0 ? HITS_AFTER[attackOf(event.card)] : undefined;
    case 'unitDeployed': {
      const card = content.cards[event.card];
      return card.kind === 'unit' && card.type === 'air' ? 600 : 420;
    }
    case 'unitDestroyed':
      return 560;
  }
};
