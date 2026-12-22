/** How cards and units look. Nothing here knows the rules; it shows the numbers the engine gives. */
import { content } from '../../content';
import { KEYWORDS } from '../../content/keywords';
import { unitCard, unitStats, type Card, type GameEvent, type Outcome, type TargetId, type Unit } from '../../engine';
import { ICONS, KEYWORD_ICONS, TYPE_ICONS } from '../icons';

const TYPE_NAMES = { infantry: 'Infantry', tank: 'Tank', artillery: 'Artillery', air: 'Air', naval: 'Naval' };

/** Where the long words in card names may break on a narrow card. Browsers do not hyphenate capitalised words. */
const BREAKS = ['Ma-chine', 'Motor-cycle', 'Engi-neers', 'Quarter-master', 'Artil-lery', 'Requi-sition', 'Infan-try', 'De-stroyer', 'Vet-eran'];

/** A card's name on a small card. A word moves to the next line whole, and only breaks when it is wider than the card. */
const BreakableName = ({ name }: { name: string }) => (
  <span className="name">
    {BREAKS.reduce((text, word) => text.replace(word.replace('-', ''), word.replace('-', '\u00ad')), name)
      .split(' ')
      .flatMap((word, i) => [i > 0 ? ' ' : '', <span key={i}>{word}</span>])}
  </span>
);

export const typeName = (card: Card): string => (card.kind === 'unit' ? TYPE_NAMES[card.type] : 'Operation');
const typeIcon = (card: Card) => TYPE_ICONS[card.kind === 'unit' ? card.type : 'operation'];

/** What a card does, keywords first, in one line. */
export function cardText(card: Card): string {
  const keywords = card.kind === 'unit' ? card.keywords.map((k) => `${KEYWORDS[k].name}.`) : [];
  return [...keywords, card.text].filter(Boolean).join(' ');
}

/** A card with room for its text: opening cards and close-ups. */
export function FullCard({ card }: { card: Card }) {
  return (
    <span className="full-card">
      <span className="cost">{card.cost}</span>
      <span className="art">{typeIcon(card)}</span>
      <span className="name">{card.name}</span>
      <span className="type">{typeName(card)}</span>
      <span className="text">{cardText(card)}</span>
      {card.kind === 'unit' && (
        <>
          <span className="strength">{card.strength}</span>
          <span className="toughness">{card.toughness}</span>
        </>
      )}
    </span>
  );
}

interface HandCardProps {
  id: string;
  card: Card;
  playable: boolean;
  selected: boolean;
  isNew: boolean;
  onTap: () => void;
}

export function HandCard({ id, card, playable, selected, isNew, onTap }: HandCardProps) {
  const stats = card.kind === 'unit' ? `, ${card.strength} Strength, ${card.toughness} Toughness` : '';
  return (
    <button
      type="button"
      className={['hand-card', playable && 'usable', selected && 'selected', isNew && 'new'].filter(Boolean).join(' ')}
      aria-label={`${card.name}, costs ${card.cost}${stats}${playable ? ', can be played' : ''}`}
      aria-pressed={selected}
      data-source={`card:${id}`}
      data-look={`card:${id}`}
      onClick={onTap}
    >
      <span className="cost">{card.cost}</span>
      <span className="art">{typeIcon(card)}</span>
      <BreakableName name={card.name} />
      {card.kind === 'unit' && (
        <>
          <span className="strength">{card.strength}</span>
          <span className="toughness">{card.toughness}</span>
        </>
      )}
    </button>
  );
}

/** The numbers that float up when something is hit, repaired or strengthened. */
export function Hits({ id, events, frame }: { id: TargetId; events: GameEvent[]; frame: number }) {
  return events.map((e, i) => {
    if (e.type === 'damaged' && e.target === id) return <span key={`${frame}-${i}`} className="hit hurt">{`−${e.amount}`}</span>;
    if (e.type === 'restored' && e.target === id) return <span key={`${frame}-${i}`} className="hit healed">{`+${e.amount}`}</span>;
    return null;
  });
}

/** What would happen to a target, and to the attacker in return, shown before the player commits. */
export function Forecast({ outcome, target, attacker }: { outcome: Outcome; target: TargetId; attacker: string | null }) {
  const there = outcome.changes[target];
  const back = attacker ? outcome.changes[attacker] : undefined;
  return (
    <span className="forecast">
      {there && there.damage > 0 && (
        <span className="dealt">
          {`−${there.damage}`}
          {(there.destroyed || outcome.wins) && ICONS.destroyed}
        </span>
      )}
      {there && there.restored > 0 && <span className="gained">{`+${there.restored}`}</span>}
      {back && (
        <span className="returned">
          {`you −${back.damage}`}
          {back.destroyed && ICONS.destroyed}
        </span>
      )}
    </span>
  );
}

function forecastText(outcome: Outcome, target: TargetId, attacker: string | null): string {
  const there = outcome.changes[target];
  const back = attacker ? outcome.changes[attacker] : undefined;
  return [
    there?.damage ? `takes ${there.damage}${there.destroyed ? ' and is destroyed' : ''}` : '',
    there?.restored ? `is restored by ${there.restored}` : '',
    back ? `your unit takes ${back.damage}${back.destroyed ? ' and is destroyed' : ''}` : '',
    outcome.wins ? 'wins the game' : '',
  ].filter(Boolean).join(', ');
}

/** The spoken version of the forecast. */
export function targetLabel(name: string, aimed: boolean, outcome: Outcome | undefined, target: TargetId, attacker: string | null): string {
  const forecast = outcome ? forecastText(outcome, target, attacker) : '';
  return `${aimed ? 'Target ' : ''}${name}${forecast ? `: ${forecast}` : ''}`;
}

interface UnitTileProps {
  unit: Unit;
  mine: boolean;
  /** Can attack now. */
  usable: boolean;
  selected: boolean;
  /** Can be chosen as the target of what the player has picked up. */
  aimed: boolean;
  /** What would happen to it. */
  outcome: Outcome | undefined;
  attacker: string | null;
  /** The opponent is acting on this unit. */
  marked: boolean;
  events: GameEvent[];
  frame: number;
  onTap: () => void;
}

export function UnitTile({ unit, mine, usable, selected, aimed, outcome, attacker, marked, events, frame, onTap }: UnitTileProps) {
  const card = unitCard(unit, content);
  const { strength, toughness, maxToughness, keywords } = unitStats(unit, content);
  const happening = events.flatMap((e) => {
    if (e.type === 'unitDestroyed' && e.unit === unit.id) return ['falling'];
    if (e.type === 'unitDeployed' && e.unit === unit.id) return ['arriving'];
    if (e.type === 'buffed' && e.unit === unit.id) return ['buffed'];
    if (e.type === 'damaged' && e.target === unit.id) return ['shaken'];
    return [];
  });
  const label = [
    `${mine ? 'Your' : 'Enemy'} ${card.name}`,
    `${strength} Strength`,
    `${toughness}${toughness < maxToughness ? ` of ${maxToughness}` : ''} Toughness`,
    ...keywords.map((k) => KEYWORDS[k].name),
    ...(usable ? ['ready to attack'] : []),
  ].join(', ');
  const classes = ['unit', mine ? 'mine' : 'theirs', usable && 'usable', selected && 'selected', aimed && 'aim', marked && 'marked', keywords.includes('guard') && 'guard', ...happening];
  return (
    <button
      type="button"
      className={classes.filter(Boolean).join(' ')}
      aria-label={targetLabel(label, aimed, outcome, unit.id, attacker)}
      aria-pressed={selected}
      data-id={unit.id}
      data-target={unit.id}
      data-look={`unit:${unit.id}`}
      {...(mine ? { 'data-source': `unit:${unit.id}` } : {})}
      onClick={onTap}
    >
      <span className="keywords">{keywords.map((k) => <i key={k}>{KEYWORD_ICONS[k]}</i>)}</span>
      <span className="art">{typeIcon(card)}</span>
      <BreakableName name={card.name} />
      <span className={`strength${strength > card.strength ? ' raised' : ''}`}>{strength}</span>
      <span className={`toughness${toughness < maxToughness ? ' hurt' : maxToughness > card.toughness ? ' raised' : ''}`}>{toughness}</span>
      {outcome && <Forecast outcome={outcome} target={unit.id} attacker={attacker} />}
      <Hits id={unit.id} events={events} frame={frame} />
    </button>
  );
}
