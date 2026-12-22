import { content } from '../../content';
import { KEYWORDS } from '../../content/keywords';
import { unitCard, unitStats, type Card, type Unit } from '../../engine';
import { FullCard } from './cards';
import { Dialog } from './Dialog';

export type Look = { card: Card; unit?: Unit } | { leader: string };

/** Everything about one card, unit or leader, including what its keywords mean. */
export function CloseUp({ look, onClose }: { look: Look; onClose: () => void }) {
  if ('leader' in look) {
    const { name, nation, directive } = content.leaders[look.leader];
    return (
      <Dialog label={name} className="close-up" onClose={onClose}>
        <h2>{name}</h2>
        <p>{nation}</p>
        <dl>
          <dt>{`Directive: ${directive.name}`}</dt>
          <dd>{`${directive.text} Costs ${directive.cost} Supply, once per turn.`}</dd>
        </dl>
        <button type="button" className="primary" onClick={onClose}>Close</button>
      </Dialog>
    );
  }
  const { card, unit } = look;
  const now = unit && unitStats(unit, content);
  const printed = unit ? unitCard(unit, content) : null;
  const keywords = now?.keywords ?? (card.kind === 'unit' ? card.keywords : []);
  const changed = now && printed && (now.strength !== printed.strength || now.toughness !== printed.toughness);
  return (
    <Dialog label={card.name} className="close-up" onClose={onClose}>
      <FullCard card={card} />
      <div>
        {changed && <p>{`Now ${now.strength} Strength and ${now.toughness} of ${now.maxToughness} Toughness.`}</p>}
        <dl>
          {keywords.map((k) => (
            <div key={k}>
              <dt>{KEYWORDS[k].name}</dt>
              <dd>{KEYWORDS[k].text}</dd>
            </div>
          ))}
        </dl>
        <button type="button" className="primary" onClick={onClose}>Close</button>
      </div>
    </Dialog>
  );
}
