import { useState, type ReactNode } from 'react';
import { content } from '../../content';
import type { PlayerView } from '../../engine';
import { NATION_MARKS } from '../icons';
import { cardInWords, FullCard } from './cards';
import { Dialog } from './Dialog';

/** Who goes first, by the toss of a coin or a battle's own rules, and the one chance to swap opening cards. */
export function Opening({ view, battle, clock, onSwap }: { view: PlayerView; battle?: string; clock?: ReactNode; onSwap: (cards: string[]) => void }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const first = view.first === view.seat;
  const turn = first ? 'You go first' : 'You go second';
  const winner = first ? view.you.leader : view.opponent.leader;
  const toggle = (id: string) => setChosen((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  return (
    <Dialog label="Opening cards" className="opening">
      <header>
        <span className="coin">{NATION_MARKS[winner]}</span>
        <div>
          <h2>{battle ?? turn}</h2>
          <p>{`${battle ? `${turn}. ` : ''}${first ? '' : 'You get an extra card and a Reserve Crate. '}Tap any cards you would rather swap.`}</p>
        </div>
        {clock}
      </header>
      <div className="opening-cards">
        {view.you.hand.map(({ id, card }) => {
          const swap = chosen.includes(id);
          return (
            <button key={id} type="button" className={swap ? 'swap' : ''} aria-pressed={swap} aria-label={`${cardInWords(content.cards[card])}${swap ? ' To be swapped.' : ''}`} onClick={() => toggle(id)}>
              <FullCard card={content.cards[card]} />
              {swap && <strong className="stamp">Swap</strong>}
            </button>
          );
        })}
      </div>
      <button type="button" className="primary" onClick={() => onSwap(chosen)}>
        {chosen.length === 0 ? 'Keep all' : `Swap ${chosen.length} card${chosen.length === 1 ? '' : 's'}`}
      </button>
    </Dialog>
  );
}
