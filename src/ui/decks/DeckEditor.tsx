import { useState } from 'react';
import { content } from '../../content';
import { TYPE_NAMES } from '../../content/keywords';
import { canAdd, canUse, copiesAllowed, deckProblems, isOfType, type Card, type UnitType } from '../../engine';
import { deckCode, deckText } from '../../game/deckCode';
import { NAME_LENGTH, type SavedDeck } from '../../game/decks';
import type { Deck } from '../../content';
import { goUp } from '../address';
import { Art, cardText, typeName } from '../battle/cards';
import { CloseUp } from '../battle/CloseUp';
import { CopyText } from '../CopyText';
import { TYPE_ICONS } from '../icons';

type Kind = UnitType | 'operation';
const KINDS: Kind[] = ['infantry', 'tank', 'artillery', 'air', 'naval', 'operation'];
const kindOf = (card: Card): Kind => (card.kind === 'unit' ? card.type : 'operation');
const kindName = (kind: Kind): string => (kind === 'operation' ? 'Operation' : TYPE_NAMES[kind]);

/** The columns of the cost curve. The last one holds everything from there up. */
const COSTS = [1, 2, 3, 4, 5, 6, 7];
const columnOf = (card: Card): number => Math.min(COSTS.at(-1)!, Math.max(COSTS[0], card.cost));

/** Everything the search looks through. */
const wordsOn = (card: Card): string => `${card.name} ${typeName(card)} ${card.kind === 'unit' && isOfType(card, 'land') ? TYPE_NAMES.land : ''} ${cardText(card)}`.toLowerCase();

const { deckSize } = content.rules;
const byCost = (a: Card, b: Card) => a.cost - b.cost || a.name.localeCompare(b.name);
const toggled = <T,>(list: T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

interface Props {
  deck: SavedDeck;
  /** The device is keeping the changes. */
  kept: boolean;
  onChange: (part: Partial<Deck>) => void;
  onDelete: () => void;
  onPlay: () => void;
}

export function DeckEditor({ deck, kept, onChange, onDelete, onPlay }: Props) {
  const { leader, cards } = deck;
  const [costs, setCosts] = useState<number[]>([]);
  const [kinds, setKinds] = useState<Kind[]>([]);
  const [search, setSearch] = useState('');
  /** The cards that were in the deck when "In this deck" was switched on, so that none moves away under a finger. */
  const [only, setOnly] = useState<string[] | null>(null);
  const [look, setLook] = useState<Card | null>(null);
  const [sure, setSure] = useState(false);

  const problems = deckProblems(cards, leader, content);
  const count = (id: string) => cards.filter((card) => card === id).length;
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const fits = (card: Card): boolean =>
    (costs.length === 0 || costs.includes(columnOf(card))) &&
    (kinds.length === 0 || kinds.includes(kindOf(card))) &&
    (!only || only.includes(card.id)) &&
    words.every((word) => wordsOn(card).includes(word));
  const usable = Object.values(content.cards).filter((card) => canUse(leader, card)).sort(byCost);
  const shown = usable.filter(fits);
  // A card this version no longer has, or that another leader's deck brought along, can only be taken out.
  const strays = [...new Set(cards)].filter((id) => !usable.some((card) => card.id === id));
  const curve = COSTS.map((cost) => cards.filter((id) => content.cards[id] && columnOf(content.cards[id]) === cost).length);
  const lastName = content.leaders[leader].name.split(' ').at(-1)!;

  function change(next: string[]): void {
    setSure(false);
    onChange({ cards: next });
  }
  const add = (id: string) => change([...cards, id]);
  const remove = (id: string) => change(cards.filter((_, i) => i !== cards.lastIndexOf(id)));

  const list = (title: string, some: Card[]) =>
    some.length > 0 && (
      <section aria-label={title}>
        <h2>{title}</h2>
        <ul className="card-rows">
          {some.map((card) => (
            <CardRow key={card.id} card={card} count={count(card.id)} canAdd={canAdd(cards, leader, card, content)} onAdd={() => add(card.id)} onRemove={() => remove(card.id)} onLook={() => setLook(card)} />
          ))}
        </ul>
      </section>
    );

  return (
    <main className={`menu-page deck-page you-${leader}`}>
      <header>
        <h1 className="sr-only">{`Deck for ${lastName}`}</h1>
        <button type="button" className="back" aria-label={`Back to ${lastName}`} onClick={() => goUp(`#leader/${leader}`)}>‹</button>
        <input aria-label="Deck name" value={deck.name} maxLength={NAME_LENGTH} placeholder="Name this deck" autoComplete="off" onChange={(e) => onChange({ name: e.target.value })} />
        <span className={`total${problems.length === 0 ? ' ready' : ''}`} aria-label={`${cards.length} of ${deckSize} cards`}>{`${cards.length}/${deckSize}`}</span>
      </header>

      <div role="status" className="verdict">
        {problems.length === 0 ? <p>Ready to play. To put in another card, take one out first.</p> : problems.map((problem) => <p key={problem} className="problem">{problem}</p>)}
        {!kept && <p className="problem">This device did not save the last change. The deck is lost when you close the game, so copy its code.</p>}
      </div>
      <div className="actions">
        <button type="button" className="primary" disabled={problems.length > 0} onClick={onPlay}>Play with this deck</button>
        <CopyText key={`${deck.name} ${deckCode(leader, cards)}`} label="Copy deck code" name="Deck code" text={() => deckText(deck.name, leader, cards)} />
      </div>

      <div className="filters" role="group" aria-label="Show only">
        <div className="curve">
          {COSTS.map((cost, i) => (
            <button key={cost} type="button" aria-pressed={costs.includes(cost)} aria-label={`Cost ${cost}${cost === COSTS.at(-1) ? ' or more' : ''}: ${curve[i]} in this deck`} onClick={() => setCosts(toggled(costs, cost))}>
              <span className="column">
                <i style={{ height: `${(curve[i] / Math.max(8, ...curve)) * 100}%` }} />
                <b>{curve[i] || ''}</b>
              </span>
              <span className="cost">{cost === COSTS.at(-1) ? `${cost}+` : cost}</span>
            </button>
          ))}
        </div>
        <div className="kinds">
          {KINDS.map((kind) => (
            <button key={kind} type="button" aria-pressed={kinds.includes(kind)} onClick={() => setKinds(toggled(kinds, kind))}>
              {TYPE_ICONS[kind]}
              {kindName(kind)}
            </button>
          ))}
        </div>
        <div className="search">
          <input type="search" aria-label="Search cards" placeholder="Search names and text" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button type="button" aria-pressed={only !== null} onClick={() => setOnly(only ? null : [...new Set(cards)])}>In this deck</button>
        </div>
      </div>

      {strays.length > 0 && (
        <section aria-label="Cards that do not belong here">
          <h2>Cards that do not belong here</h2>
          <div className="actions">
            {strays.map((id) => (
              <button key={id} type="button" onClick={() => change(cards.filter((card) => card !== id))}>{`Take out ${content.cards[id]?.name ?? id}`}</button>
            ))}
          </div>
        </section>
      )}
      {list(`${lastName}'s own cards`, shown.filter((card) => card.pool === leader))}
      {list('Cards for every leader', shown.filter((card) => card.pool !== leader))}
      {shown.length === 0 && (
        <p className="nothing">
          No card fits all of that.
          <button
            type="button"
            onClick={() => {
              setCosts([]);
              setKinds([]);
              setSearch('');
              setOnly(null);
            }}
          >
            Show all cards
          </button>
        </p>
      )}
      <button type="button" className="danger" onClick={() => (sure ? onDelete() : setSure(true))}>{sure ? 'Tap again to delete' : 'Delete this deck'}</button>
      {look && <CloseUp look={{ card: look }} onClose={() => setLook(null)} />}
    </main>
  );
}

interface RowProps {
  card: Card;
  /** How many of it are in the deck. */
  count: number;
  canAdd: boolean;
  onAdd: () => void;
  onRemove: () => void;
  onLook: () => void;
}

function CardRow({ card, count, canAdd, onAdd, onRemove, onLook }: RowProps) {
  const stats = card.kind === 'unit' ? `, ${card.strength} Strength, ${card.toughness} Toughness` : '';
  return (
    <li className={count > 0 ? 'in' : ''}>
      <button type="button" className="about" aria-label={`About ${card.name}: costs ${card.cost}, ${typeName(card)}${stats}. ${cardText(card)}`} onClick={onLook}>
        <span className="cost">{card.cost}</span>
        <Art card={card} />
        <span className="name">{card.name}</span>
        <span className="type">
          {typeName(card)}
          {card.kind === 'unit' && (
            <>
              <span className="strength">{card.strength}</span>
              <span className="toughness">{card.toughness}</span>
            </>
          )}
        </span>
        <span className="text">{cardText(card)}</span>
      </button>
      <button type="button" aria-label={`Take out ${card.name}`} disabled={count === 0} onClick={onRemove}>−</button>
      <span className="count" aria-label={`${count} of ${copiesAllowed(card, content)} in this deck`}>{`${count}/${copiesAllowed(card, content)}`}</span>
      <button type="button" aria-label={`Add ${card.name}`} disabled={!canAdd} onClick={onAdd}>+</button>
    </li>
  );
}
