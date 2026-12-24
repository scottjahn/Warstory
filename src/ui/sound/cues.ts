/** Which sounds belong to what is on the screen, and when. Nothing here makes a sound itself. */
import { content } from '../../content';
import { leaderTarget, type GameEvent, type PlayerView, type Seat, type TargetId, type UnitType } from '../../engine';
import { attackOf, HITS_AFTER, isScene, reached, SCENES, type Attack, type SceneName } from '../../game/staging';
import type { SoundName } from './recipes';

export interface Cue {
  sound: SoundName;
  /** Milliseconds from now until the moment the sound is about: the bang, or the aircraft right overhead. */
  at: number;
  /** 1 is as loud as it was made. */
  loud?: number;
}
/** `at` counts from the start, as 0, to the moment it hits, as 1. */
type Part = [sound: SoundName, at: number, loud?: number];

/** How each kind of attack sounds until it hits. The hit itself comes with the damage. */
export const ATTACKS: Record<Attack, Part[]> = {
  charge: [['boots', 0, 0.7], ['rifle', 0.3], ['rifle', 0.52, 0.8], ['rifle', 0.72]],
  burst: [['machineGun', 0.4]],
  snipe: [['sniper', 0.8]],
  throw: [['pin', 0.1], ['boots', 0.05, 0.5]],
  cannon: [['cannon', 0.75]],
  howitzer: [['howitzer', 0.47], ['shellFall', 1, 0.7]],
  mortar: [['mortar', 0.24], ['shellFall', 1]],
  rockets: [['rockets', 0.24]],
  broadside: [['salvo', 0.54], ['shellFall', 1, 0.7]],
  torpedoes: [['torpedo', 0.38]],
  launch: [['fighter', 0.8]],
  dive: [['fighter', 0.92], ['machineGun', 0.6, 0.8]],
  bombs: [['bomber', 0.9], ['bombFall', 1]],
  diveBomb: [['siren', 0.85], ['bombFall', 1, 0.6]],
  airTorpedo: [['fighter', 0.9], ['torpedo', 0.62]],
};

/** The same for operations and Directives. */
export const SCENE_SOUNDS: Record<SceneName, Part[]> = {
  'field-repairs': [['repair', 0.3]],
  'forced-march': [['boots', 0], ['boots', 0.8]],
  fortify: [['spade', 0.05], ['spade', 0.7]],
  'smoke-screen': [['smoke', 0.35], ['smoke', 0.6]],
  'strafing-run': [['fighter', 0.95], ['machineGun', 0.45], ['machineGun', 0.8]],
  'air-strike': [['bomber', 0.95], ['bombFall', 0.98]],
  requisition: [['lorry', 0.6], ['crates', 0.9]],
  'artillery-barrage': [['howitzer', 0.1, 0.6], ['howitzer', 0.3, 0.6], ['shellFall', 0.7], ['blast', 0.62, 0.5], ['blast', 0.82, 0.5]],
  'direct-hit': [['code', 0], ['howitzer', 0.5, 0.7], ['shellFall', 1]],
  'operation-dynamo': [['shipHorn', 0.1], ['boots', 0.7]],
  'their-finest-hour': [['fighter', 0.6], ['fighter', 0.85, 0.7], ['boost', 0.8]],
  'bletchley-park': [['code', 0.1]],
  'captured-fuel': [['lorry', 0.6]],
  'devils-gardens': [['pin', 0.1], ['pin', 0.3], ['blast', 0.95, 0.7]],
  'relentless-advance': [['tracks', 0.1], ['tracks', 0.6, 0.7]],
  'war-bonds': [['coins', 0.3], ['coins', 0.7, 0.6]],
  'production-line': [['repair', 0.1], ['repair', 0.5], ['crates', 0.8]],
  'operation-overlord': [['shipHorn', 0, 0.6], ['salvo', 0.4, 0.6], ['boots', 0.7]],
  ura: [['drums', 0], ['boots', 0.5]],
  'siberian-reserves': [['train', 0.1], ['boots', 0.85]],
  'operation-bagration': [['howitzer', 0.1, 0.5], ['tracks', 0.3], ['drums', 0.2, 0.7]],
  'long-lance-torpedo': [['torpedo', 0.1]],
  'night-action': [['shipHorn', 0, 0.4], ['salvo', 0.6]],
  'decisive-battle': [['salvo', 0.1, 0.7], ['salvo', 0.45, 0.8], ['shellFall', 1], ['splash', 0.4, 0.6], ['splash', 0.7, 0.6]],
  'dawn-raid': [['fighter', 0.75], ['fighter', 0.95, 0.8], ['bombFall', 1]],
  'molotov-cocktail': [['bottle', 1]],
  'motti-tactics': [['wind', 0.3, 0.6], ['boots', 0.3, 0.6], ['rifle', 0.8]],
  'deep-winter': [['wind', 0.6]],
  'reserve-crate': [['crates', 0.8]],
  churchill: [['boost', 0.5]],
  rommel: [['tracks', 0.05, 0.8]],
  roosevelt: [['lorry', 0.6], ['crates', 0.9]],
  zhukov: [['howitzer', 0.35, 0.7], ['shellFall', 1]],
  yamamoto: [['fighter', 0.85], ['bombFall', 1, 0.6]],
  mannerheim: [['wind', 0.6, 0.8]],
};

const FALLS: Record<UnitType, SoundName> = { infantry: 'fall', tank: 'wreck', artillery: 'wreck', air: 'crash', naval: 'sink' };
const ARRIVES: Record<UnitType, Part> = { infantry: ['boots', 0], tank: ['tracks', 0], artillery: ['limber', 0], air: ['fighter', 0.6, 0.6], naval: ['shipHorn', 0, 0.7] };

/** On the flat board a unit is at its target after this long. */
const FLAT_HIT = 260;

const typeOf = (card: string): UnitType => {
  const { [card]: found } = content.cards;
  return found?.kind === 'unit' ? found.type : 'infantry';
};

/** What to play for one frame. `modelled` says whether it is as long as the models need. */
export function cuesFor(events: GameEvent[], coming: GameEvent[], view: PlayerView, modelled: boolean): Cue[] {
  const cues: Cue[] = [];
  const add = (parts: Part[], length: number) => cues.push(...parts.map(([sound, at, loud]) => ({ sound, at: at * length, loud })));
  const units = [...view.you.units, ...view.opponent.units];
  const wet = (id: TargetId) => typeOf(units.find((u) => u.id === id)?.card ?? '') === 'naval';
  const attack = (card: string, targets: TargetId[]) => {
    const style = attackOf(card);
    // Ships only have torpedoes for other ships.
    add(ATTACKS[style === 'torpedoes' && !targets.every(wet) ? 'broadside' : style], modelled ? HITS_AFTER[style] : FLAT_HIT);
  };
  const scene = (name: string) => isScene(name) && add(SCENE_SOUNDS[name], SCENES[name]);
  const mine = (seat: Seat) => seat === view.seat;

  for (const event of events) {
    switch (event.type) {
      case 'turnStarted':
        add([[mine(event.seat) ? 'yourTurn' : 'theirTurn', 0]], 0);
        break;
      case 'cardDrawn':
        if (mine(event.seat)) add([['draw', 0]], 0);
        break;
      case 'cardDiscarded':
      case 'drawMissed':
      case 'returned':
        add([['draw', 0]], 0);
        break;
      case 'cardPlayed':
        // One's own is heard as it leaves the hand.
        if (!mine(event.seat)) add([['lay', 0]], 0);
        scene(event.card);
        break;
      case 'directiveUsed':
        scene((mine(event.seat) ? view.you : view.opponent).leader);
        break;
      case 'unitDeployed':
        add([ARRIVES[typeOf(event.card)]], modelled ? 500 : 300);
        break;
      case 'attacked': {
        const card = units.find((u) => u.id === event.unit)?.card;
        if (card) attack(card, [event.target]);
        break;
      }
      case 'abilityUsed': {
        const { hurt } = reached(coming);
        if (hurt.length > 0) attack(event.card, hurt);
        break;
      }
      case 'ambushed': {
        const type = typeOf(units.find((u) => u.id === event.unit)?.card ?? '');
        add([[type === 'infantry' ? 'machineGun' : 'cannon', 0]], 0);
        break;
      }
      case 'damaged':
        if (event.cause === 'attrition') add([['pinned', 0]], 0);
        else add([[event.amount >= 6 ? 'bigBlast' : event.amount >= 3 ? 'blast' : 'hit', 0], ...(wet(event.target) ? [['splash', 0.1, 0.7] as Part] : [])], 300);
        break;
      case 'keywordLost':
        if (event.keyword === 'dugIn') add([['sandbags', 0]], 0);
        break;
      case 'unitDestroyed':
        add([[FALLS[typeOf(event.card)], 0]], 0);
        break;
      case 'restored':
        add([['repair', 0]], 0);
        break;
      case 'buffed':
        add([[event.toughness > 0 || event.keywords.some((k) => k === 'dugIn' || k === 'guard') ? 'plate' : 'boost', 0]], 0);
        break;
      case 'readied':
        add([['boost', 0]], 0);
        break;
      case 'suppressed':
        add([['pinned', 0]], 0);
        break;
      case 'supplyGained':
      case 'maxSupplyRaised':
        add([['crates', 0]], 0);
        break;
      case 'handDiscounted':
      case 'discountWaiting':
        add([['coins', 0, 0.7]], 0);
        break;
    }
  }
  // Several units hit at once make one big sound and not five.
  const heard = new Map<string, Cue>();
  for (const cue of cues) {
    const key = `${cue.sound} ${Math.round(cue.at)}`;
    const same = heard.get(key);
    heard.set(key, same ? { ...same, loud: Math.min(1.4, (same.loud ?? 1) + 0.15) } : cue);
  }
  return [...heard.values()];
}

/** How long to shake a phone for what this frame does to its owner, or 0. */
export const shakes = (events: GameEvent[], view: PlayerView): number =>
  events.reduce((most, e) => (e.type === 'damaged' && e.target === leaderTarget(view.seat) ? Math.max(most, Math.min(160, 30 + e.amount * 15)) : most), 0);
