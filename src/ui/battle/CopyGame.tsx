import { version } from '../../../package.json';
import { content } from '../../content';
import { findBattle } from '../../content/campaigns';
import type { Battle } from '../../game/battle';
import { gameText } from '../../game/record';
import { CopyText } from '../CopyText';
import { LEVEL_NAMES } from '../Picks';

/** The whole battle so far as text, to paste into a note or a message. */
function textOf(battle: Battle): string {
  const { view, log } = battle.getSnapshot();
  const name = (leader: string) => content.leaders[leader].name.split(' ').at(-1)!;
  const end = !view.result ? 'Not finished.' : view.result.winner === 'draw' ? 'A draw.' : view.result.winner === view.seat ? 'Won.' : 'Lost.';
  const place = findBattle(battle.campaign)?.battle.name;
  return gameText(`Warstory ${version}: ${name(view.you.leader)}${place ? `, ${place}` : ` against ${name(view.opponent.leader)}`} (${battle.level ? LEVEL_NAMES[battle.level] : 'online'}), turn ${view.turn}. ${end}`, log, battle.record());
}

export const CopyGame = ({ battle }: { battle: Battle }) => <CopyText label="Copy this game" name="This game as text" text={() => textOf(battle)} />;
