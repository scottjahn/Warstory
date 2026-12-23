import { useState } from 'react';
import { biographies, content, starterDecks } from '../../content';
import { deckProblems, type Leader } from '../../engine';
import { deckText, readDeckCode, type SharedDeck } from '../../game/deckCode';
import { freeName, type DeckBox, type SavedDeck } from '../../game/decks';
import { goUp, open } from '../address';
import { Dialog } from '../battle/Dialog';
import { CopyText } from '../CopyText';
import { NATION_MARKS } from '../icons';

const SIDES: Record<Leader['side'], string> = { allies: 'Allies', axis: 'Axis', coBelligerent: 'Co-belligerent' };
const { deckSize } = content.rules;

/** Who a leader is, what they can do, and the decks there are for them. */
export function LeaderPage({ leader, decks, box }: { leader: string; decks: SavedDeck[]; box: DeckBox }) {
  const [sheet, setSheet] = useState<'starter' | 'code' | null>(null);
  const { name, nation, side, directive } = content.leaders[leader];
  const { years, role, style, text } = biographies[leader];
  const mine = decks.filter((deck) => deck.leader === leader);

  /** Keeps a new deck and opens it. */
  const build = (cards: string[], wanted?: string, whose = leader) => open(`#deck/${whose}/${box.add({ leader: whose, name: freeName(whose, decks, wanted), cards })}`);
  function buildNew(): void {
    // Pressing this twice should not leave a trail of empty decks behind.
    const empty = mine.find((deck) => deck.cards.length === 0);
    if (empty) open(`#deck/${leader}/${empty.id}`);
    else build([]);
  }

  return (
    <main className={`menu-page leader-page you-${leader}`}>
      <header>
        <button type="button" className="back" aria-label="Back to the main menu" onClick={() => goUp('')}>‹</button>
        <span className="mark">{NATION_MARKS[leader]}</span>
        <div>
          <h1>{name}</h1>
          <p>{`${nation} · ${SIDES[side]} · ${years}`}</p>
        </div>
      </header>

      <section aria-label="Decks">
        <h2>Decks</h2>
        <ul className="deck-list">
          <li>
            <button type="button" onClick={() => setSheet('starter')}>
              {starterDecks[leader].name}
              <small>Starter deck, ready to play</small>
            </button>
          </li>
          {mine.map((deck) => (
            <li key={deck.id}>
              <button type="button" onClick={() => open(`#deck/${leader}/${deck.id}`)}>
                {deck.name || 'No name'}
                {deckProblems(deck.cards, leader, content).length === 0 ? <small>Ready to play</small> : <small className="unfinished">{deck.cards.length === deckSize ? 'Needs changes' : `Not finished: ${deck.cards.length} of ${deckSize} cards`}</small>}
              </button>
            </li>
          ))}
        </ul>
        <div className="actions">
          <button type="button" className="primary" onClick={buildNew}>Build a new deck</button>
          <button type="button" onClick={() => setSheet('code')}>Load a deck code</button>
        </div>
      </section>

      <section aria-label="Directive">
        <h2>{`Directive: ${directive.name}`}</h2>
        <p>{`${directive.text} Costs ${directive.cost} Supply, once per turn.`}</p>
        <p><b>Style</b> {style}</p>
      </section>

      <section aria-label="Biography" className="biography">
        <h2>Biography</h2>
        <p><b>{role}</b></p>
        {text.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </section>

      {sheet === 'starter' && <StarterSheet leader={leader} onClose={() => setSheet(null)} onCopy={() => build(starterDecks[leader].cards, starterDecks[leader].name)} />}
      {sheet === 'code' && <CodeSheet onClose={() => setSheet(null)} onLoad={(shared) => build(shared.cards, shared.name, shared.leader)} />}
    </main>
  );
}

/** What is in the starter deck, and a way to change it: as a copy, since the deck itself always stays as it is. */
function StarterSheet({ leader, onClose, onCopy }: { leader: string; onClose: () => void; onCopy: () => void }) {
  const { name, cards } = starterDecks[leader];
  const held = [...new Set(cards)].map((id) => content.cards[id]).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  return (
    <Dialog label={name} className="deck-sheet" onClose={onClose}>
      <h2>{name}</h2>
      <ul className="short-list">
        {held.map((card) => (
          <li key={card.id}>
            <span className="cost">{card.cost}</span>
            {card.name}
            <span>{`× ${cards.filter((id) => id === card.id).length}`}</span>
          </li>
        ))}
      </ul>
      <footer>
        <button type="button" className="primary" onClick={onCopy}>Change a copy</button>
        <CopyText label="Copy deck code" name="Deck code" text={() => deckText(name, leader, cards)} />
        <button type="button" onClick={onClose}>Close</button>
      </footer>
    </Dialog>
  );
}

function CodeSheet({ onClose, onLoad }: { onClose: () => void; onLoad: (deck: SharedDeck) => void }) {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  return (
    <Dialog label="Load a deck code" className="deck-sheet" onClose={onClose}>
      <h2>Load a deck code</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const read = readDeckCode(text);
          if ('problem' in read) setProblem(read.problem);
          else onLoad(read.deck);
        }}
      >
        <label htmlFor="deck-code">Paste the code here. It can be for any leader.</label>
        <textarea id="deck-code" className="code-box" autoCapitalize="characters" autoComplete="off" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
        {problem && <p role="alert" className="problem">{problem}</p>}
        <footer>
          <button type="submit" className="primary">Load this deck</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </footer>
      </form>
    </Dialog>
  );
}
