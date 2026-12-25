import { content, notes } from '../../content';
import { TERMS, termsOn } from '../../content/keywords';
import { isSuppressed, unitCard, unitStats, type Card, type Unit } from '../../engine';
import { termIcon } from '../icons';
import { Portrait } from '../Portrait';
import { Sources } from '../Sources';
import { FullCard } from './cards';
import { Dialog } from './Dialog';

export type Look = { card: Card; cost?: number } | { card: Card; unit: Unit; row: Unit[]; turn: number } | { leader: string };

/** Everything about one card, unit or leader, including what its special words mean. */
export function CloseUp({ look, onClose }: { look: Look; onClose: () => void }) {
  if ('leader' in look) {
    const { name, nation, directive } = content.leaders[look.leader];
    return (
      <Dialog label={name} className="close-up" onClose={onClose}>
        <header>
          <Portrait leader={look.leader} />
          <div>
            <h2>{name}</h2>
            <p>{nation}</p>
          </div>
        </header>
        <dl>
          <dt>{`Directive: ${directive.name}`}</dt>
          <dd>{`${directive.text} Costs ${directive.cost} Supply, once per turn.`}</dd>
        </dl>
        <button type="button" className="primary" onClick={onClose}>Close</button>
      </Dialog>
    );
  }
  const { card } = look;
  const inPlay = 'unit' in look ? look : null;
  const now = inPlay && unitStats(inPlay.unit, inPlay.row, content);
  const printed = inPlay && unitCard(inPlay.unit, content);
  const changed = now && printed && (now.strength !== printed.strength || now.toughness !== printed.toughness);
  const terms = [...new Set([...(inPlay && isSuppressed(inPlay.unit, inPlay.turn) ? [TERMS.suppressed] : []), ...termsOn(card, now?.keywords)])];
  return (
    <Dialog label={card.name} className="close-up" onClose={onClose}>
      <FullCard card={card} cost={'cost' in look ? look.cost : undefined} />
      <div className="about">
        {changed && <p>{`Now ${now.strength} Strength and ${now.toughness} of ${now.maxToughness} Toughness.`}</p>}
        <dl>
          {terms.map((term) => (
            <div key={term.name}>
              <dt>
                {termIcon(term)}
                {term.name}
              </dt>
              <dd>{term.text}</dd>
            </div>
          ))}
        </dl>
        {notes[card.id] && (
          <section aria-label="History" className="history">
            <p>{notes[card.id].text}</p>
            <Sources of={notes[card.id].sources} />
          </section>
        )}
      </div>
      <button type="button" className="primary" onClick={onClose}>Close</button>
    </Dialog>
  );
}
