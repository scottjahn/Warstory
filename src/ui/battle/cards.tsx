/** How cards and units look. Nothing here knows the rules; it shows the numbers the engine gives. */
import { content } from '../../content';
import { KEYWORDS, TYPE_NAMES } from '../../content/keywords';
import { isOfType, isSuppressed, unitCard, unitStats, type Card, type GameEvent, type Keyword, type Outcome, type TargetId, type Unit } from '../../engine';
import { ICONS, KEYWORD_ICONS, TYPE_ICONS } from '../icons';

/** Where the long words in card names may break on a narrow card. Browsers do not hyphenate capitalised words. */
const BREAKS = [
  'Ma-chine', 'Motor-cycle', 'Engi-neers', 'Quar-ter-master', 'Artil-lery', 'Requi-sition', 'Infan-try', 'De-stroyer', 'Vet-eran', 'Panzer-grena-diers', 'Entren-ched', 'Battle-ship', 'Com-mandos', 'Relent-less', 'Ad-vance', 'Re-serve', 'Arm-ored', 'Gar-dens', 'War-spite', 'Bletch-ley', 'Lan-caster', 'Squad-ron', 'Oper-ation', 'Sharp-shooter', 'Tor-pedo', 'Straf-ing', 'Bat-tery', 'Cap-tured', 'Bar-rage',
  'Pro-duc-tion', 'Lib-erty', 'Sher-man', 'Mus-tang', 'Air-borne', 'Ma-rines', 'Fly-ing', 'For-tress', 'Over-lord', 'Enter-prise', 'Con-script', 'Par-tisans', 'Wit-ches', 'Sibe-rian', 'Katyu-sha', 'Bagra-tion',
  'Pav-lov', 'Bom-ber', 'Sub-marine', 'Yuki-kaze', 'Yama-to', 'Deci-sive', 'Car-rier', 'Pa-trol', 'Molo-tov', 'Cock-tail', 'Man-ner-heim', 'Ran-gers', 'Tac-tics', 'Brew-ster'];

/** A card's name on a small card. A word moves to the next line whole, and only breaks when it is wider than the card. */
const BreakableName = ({ name }: { name: string }) => (
  <span className="name">
    {BREAKS.reduce((text, word) => text.replace(word.replaceAll('-', ''), word.replaceAll('-', '\u00ad')), name)
      .split(' ')
      .flatMap((word, i) => [i > 0 ? ' ' : '', <span key={i}>{word}</span>])}
  </span>
);

export const typeName = (card: Card): string => `${card.elite ? 'Elite ' : ''}${card.kind === 'unit' ? TYPE_NAMES[card.type] : 'Operation'}`;
const isLand = (card: Card): boolean => card.kind === 'unit' && isOfType(card, 'land');

/**
 * A card's picture, with the sign for its type in the corner. `npm run art` draws them from the models. Until one is there
 * the colour of sky, land or sea is behind the sign.
 */
export function Art({ card }: { card: Card }) {
  const ground = card.kind !== 'unit' ? '' : isLand(card) ? ' land' : ` ${card.type}`;
  return (
    <span className={`art${ground}`}>
      <img src={`art/${card.id}.webp`} alt="" loading="lazy" decoding="async" draggable={false} />
      <i>{TYPE_ICONS[card.kind === 'unit' ? card.type : 'operation']}</i>
    </span>
  );
}

const named = (keywords: Keyword[]): string[] => keywords.map((k) => `${KEYWORDS[k].name}.`);

/** What a card does, keywords first, in one line. */
export const cardText = (card: Card): string => [...named(card.kind === 'unit' ? card.keywords : []), card.text].filter(Boolean).join(' ');

/** All that is on a card, for someone who hears it. */
export const cardInWords = (card: Card): string =>
  `${card.name}, costs ${card.cost}, ${typeName(card)}${card.kind === 'unit' ? `, ${card.strength} Strength, ${card.toughness} Toughness` : ''}.${cardText(card) ? ` ${cardText(card)}` : ''}`;

/** The same with room to spare: a keyword with nothing else beside it is explained at once. */
export function cardSummary(card: Card): string {
  const alone = card.kind === 'unit' && card.text === '' && card.keywords.length === 1 ? KEYWORDS[card.keywords[0]] : null;
  return alone ? `${alone.name}: ${alone.text}` : cardText(card);
}

/** What a unit in play does now. Its Deploy effect is over, so that is left out. */
export function unitSummary(unit: Unit, row: Unit[], turn: number): string {
  const card = unitCard(unit, content);
  const { keywords } = unitStats(unit, row, content);
  const ongoing = card.lastStand || card.endOfTurn || card.aura ? card.text : '';
  const suppressed = isSuppressed(unit, turn);
  if (keywords.length === 1 && !ongoing && !suppressed) return `${KEYWORDS[keywords[0]].name}: ${KEYWORDS[keywords[0]].text}`;
  return [...(suppressed ? ['Suppressed.'] : []), ...named(keywords), ongoing].filter(Boolean).join(' ') || 'No special rules.';
}

/** A card with room for its text: opening cards and close-ups. */
export function FullCard({ card, cost = card.cost }: { card: Card; cost?: number }) {
  return (
    <span className="full-card">
      <span className={`cost${cost < card.cost ? ' cheaper' : ''}`}>{cost}</span>
      <Art card={card} />
      <span className="name">{card.name}</span>
      <span className="type">{`${typeName(card)}${isLand(card) ? ` · ${TYPE_NAMES.land}` : ''}`}</span>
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
  /** What it costs now. */
  cost: number;
  playable: boolean;
  selected: boolean;
  isNew: boolean;
  /** It has just become cheaper. */
  changed: boolean;
  onTap: () => void;
}

export function HandCard({ id, card, cost, playable, selected, isNew, changed, onTap }: HandCardProps) {
  const stats = card.kind === 'unit' ? `, ${typeName(card)}, ${card.strength} Strength, ${card.toughness} Toughness` : '';
  return (
    <button
      type="button"
      className={['hand-card', playable && 'usable', selected && 'selected', isNew && 'new', changed && 'buffed'].filter(Boolean).join(' ')}
      aria-label={`${card.name}, costs ${cost}${stats}${playable ? ', can be played' : ''}`}
      aria-pressed={selected}
      data-source={`card:${id}`}
      data-look={`card:${id}`}
      onClick={onTap}
    >
      <span className={`cost${cost < card.cost ? ' cheaper' : ''}`}>{cost}</span>
      <Art card={card} />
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
    if (e.type === 'keywordLost' && e.keyword === 'dugIn' && e.unit === id) return <span key={`${frame}-${i}`} className="hit blocked">{KEYWORD_ICONS.dugIn}0</span>;
    if (e.type === 'restored' && e.target === id) return <span key={`${frame}-${i}`} className="hit healed">{`+${e.amount}`}</span>;
    return null;
  });
}

/** What would happen to a target, and to the attacker in return, shown before the player commits. */
export function Forecast({ outcome, target, attacker, strength }: { outcome: Outcome; target: TargetId; attacker: string | null; strength?: number }) {
  const there = outcome.changes[target];
  const back = attacker ? outcome.changes[attacker] : undefined;
  return (
    <span className="forecast">
      {there && (there.damage > 0 || there.blocked || there.destroyed || there.suppressed) && (
        <span className="dealt">
          {there.blocked && KEYWORD_ICONS.dugIn}
          {there.damage > 0 ? `−${there.damage}` : there.blocked && '0'}
          {(there.destroyed || outcome.wins) && ICONS.destroyed}
          {there.suppressed && !there.destroyed && ICONS.suppressed}
        </span>
      )}
      {there && there.weakened > 0 && strength !== undefined && <span className="weaker">{`${strength}→${strength - there.weakened}`}</span>}
      {there && there.restored > 0 && <span className="gained">{`+${there.restored}`}</span>}
      {back && (
        <span className="returned">
          {`you ${back.damage > 0 ? '−' : ''}${back.damage}`}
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
    there?.damage ? `takes ${there.damage}${there.destroyed ? ' and is destroyed' : ''}` : there?.destroyed ? 'is destroyed' : '',
    there?.blocked && !there.damage ? 'is Dug In and takes nothing' : '',
    there?.suppressed && !there.destroyed ? 'is Suppressed' : '',
    there?.weakened ? `loses ${there.weakened} Strength` : '',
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
  /** Every unit on its side, itself included. */
  row: Unit[];
  turn: number;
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

export function UnitTile({ unit, row, turn, mine, usable, selected, aimed, outcome, attacker, marked, events, frame, onTap }: UnitTileProps) {
  const card = unitCard(unit, content);
  const { strength, toughness, maxToughness, keywords } = unitStats(unit, row, content);
  const suppressed = isSuppressed(unit, turn);
  const happening = events.flatMap((e) => {
    if (e.type === 'unitDestroyed' && e.unit === unit.id) return ['falling'];
    if (e.type === 'unitDeployed' && e.unit === unit.id) return ['arriving'];
    if (e.type === 'returned' && e.unit === unit.id) return ['leaving'];
    if (e.type === 'buffed' && e.unit === unit.id && e.strength < 0) return ['shaken'];
    if ((e.type === 'buffed' || e.type === 'readied' || e.type === 'ambushed') && e.unit === unit.id) return ['buffed'];
    if ((e.type === 'damaged' && e.target === unit.id) || ((e.type === 'suppressed' || e.type === 'keywordLost') && e.unit === unit.id)) return ['shaken'];
    return [];
  });
  const label = [
    `${mine ? 'Your' : 'Enemy'} ${card.name}`,
    TYPE_NAMES[card.type],
    `${strength} Strength`,
    `${toughness}${toughness < maxToughness ? ` of ${maxToughness}` : ''} Toughness`,
    ...keywords.map((k) => KEYWORDS[k].name),
    ...(suppressed ? ['Suppressed'] : []),
    ...(usable ? ['ready to attack'] : []),
  ].join(', ');
  const classes = ['unit', mine ? 'mine' : 'theirs', usable && 'usable', selected && 'selected', aimed && 'aim', marked && 'marked', keywords.includes('guard') && 'guard', keywords.includes('concealed') && 'concealed', suppressed && 'suppressed', ...happening];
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
      <span className="keywords">
        {keywords.map((k) => <i key={k}>{KEYWORD_ICONS[k]}</i>)}
        {(card.lastStand || card.endOfTurn || card.aura) && <i>{ICONS.special}</i>}
      </span>
      {suppressed && <span className="pinned">{ICONS.suppressed}</span>}
      <Art card={card} />
      <BreakableName name={card.name} />
      <span className={`strength${strength > card.strength ? ' raised' : strength < card.strength ? ' lowered' : ''}`}>{strength}</span>
      <span className={`toughness${toughness < maxToughness ? ' hurt' : maxToughness > card.toughness ? ' raised' : ''}`}>{toughness}</span>
      {outcome && <Forecast outcome={outcome} target={unit.id} attacker={attacker} strength={strength} />}
      <Hits id={unit.id} events={events} frame={frame} />
    </button>
  );
}
