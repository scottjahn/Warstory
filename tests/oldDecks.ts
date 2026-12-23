/** Two decks that stay the same however the starter decks are tuned. */
import type { PlayerSetup } from '../src/engine';

/** The starter decks of version 0.5. Never change these: they are codes that people may have sent each other. */
export const FIRST = {
  churchill: { code: 'WS-0400C10G2MFJCA8C0C2GW70Y40GJ69154WM690G', cards: 'home-guard*2 commandos*2 spitfire-squadron*2 desert-rats*2 matilda-ii*2 their-finest-hour*1 bletchley-park*2 lancaster-bomber*2 hms-warspite*1 machine-gun-nest*1 field-medic*2 veteran-infantry*2 air-strike*2 artillery-barrage*2 direct-hit*1 cruiser*1 flak-battery*2 anti-tank-gun*1' },
  rommel: { code: 'WS-040GG0G7104H261F6C5GM3RV58NJRB9E60RK5011', cards: 'armored-car*2 panzergrenadiers*2 captured-fuel*2 devils-gardens*2 panzer-iii*2 relentless-advance*1 88-mm-gun*2 stuka*2 afrika-korps*2 tiger-i*1 motorcycle-scout*1 fighter-patrol*1 light-tank*2 medium-tank*2 field-officer*1 forced-march*1 strafing-run*2 sharpshooter*1 torpedo-boat*1' },
};

export const cardsOf = (list: string): string[] => list.split(' ').flatMap((part) => Array<string>(Number(part.split('*')[1])).fill(part.split('*')[0]));

export const oldDeck = (leader: keyof typeof FIRST): PlayerSetup => ({ leader, deck: cardsOf(FIRST[leader].cards) });
