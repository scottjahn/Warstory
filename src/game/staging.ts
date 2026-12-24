/** How long the models take over what happens. The battle waits this long, and the board moves its models in step. */
import { content } from '../content';
import type { GameEvent, PlayerView, UnitType } from '../engine';

/** From the order to attack until it hits. */
export const HITS_AFTER: Record<UnitType, number> = { infantry: 520, tank: 480, artillery: 720, air: 760, naval: 720 };

/** Operations that are acted out on the board, and how long until they strike. */
export const ACTED_OUT: Partial<Record<string, number>> = { 'air-strike': 1050 };

/** How long a frame that begins with this event takes with models, or undefined if it is as long as on the flat board. */
export function modelPace(event: GameEvent, view: PlayerView): number | undefined {
  switch (event.type) {
    case 'attacked': {
      const unit = [...view.you.units, ...view.opponent.units].find((u) => u.id === event.unit);
      const card = unit && content.cards[unit.card];
      return card?.kind === 'unit' ? HITS_AFTER[card.type] : undefined;
    }
    case 'cardPlayed':
      return ACTED_OUT[event.card];
    case 'unitDeployed':
      return 420;
    case 'unitDestroyed':
      return 560;
  }
}
