import type { Campaign } from '../../content/campaigns';
import type { Progress } from '../../game/progress';

/** How far along these campaigns are: "2 of 5 battles won". */
export function wonOf(campaigns: Campaign[], progress: Progress): string {
  const battles = campaigns.flatMap((campaign) => campaign.battles);
  const won = battles.filter(({ id }) => progress[id]).length;
  return won === battles.length ? 'Every battle won' : `${won} of ${battles.length} battles won`;
}
