/** The test bench, at `#bench`. It has no part in the game itself and never touches the saved battle. */
import { useState } from 'react';
import { content } from '../content';
import type { Card } from '../engine';
import { openBattle, type Battle, type BattleOptions } from '../game/battle';
import { BOARDS, loadBoard, saveBoard, type Board } from '../game/board';
import { BENCH_CASES, benchGame, emptyBench, modelBench, passes, setupFor, type BenchCase, type BenchSetup, type BenchSide } from '../game/bench';
import { opponentAt } from '../game/opponent';
import { browserStorage } from '../game/saves';
import { BattleScreen } from './battle/BattleScreen';
import { FullCard } from './battle/cards';
import { paceFor } from './battle/currentBoard';

const { boardLimit, handLimit, maxSupply, startingLife } = content.rules;
const byName = (a: Card, b: Card) => a.name.localeCompare(b.name);
const allCards = Object.values(content.cards).sort(byName);
const unitCards = allCards.filter((c) => c.kind === 'unit');
const POOLS = [...Object.values(content.leaders).map((l) => ({ id: l.id, name: l.name })), { id: 'common', name: 'Common' }, { id: 'token', name: 'Made by the game' }];

const BOARD_NAMES: Record<Board, string> = { flat: 'Flat, as before', poster: 'Poster models', painted: 'Painted models', pieces: 'Game pieces' };

export function Bench({ pace = 'normal' }: { pace?: BattleOptions['pace'] }) {
  const [setup, setSetup] = useState<BenchSetup>(emptyBench);
  const [trying, setTrying] = useState<BenchCase | null>(null);
  const [board, setBoard] = useState(() => loadBoard(browserStorage()));
  const [battle, setBattle] = useState<{ id: number; battle: Battle } | null>(null);

  function start(from: BenchSetup): void {
    battle?.battle.leave();
    const next = openBattle({ state: benchGame(from, content), human: 0, log: [], level: 'normal' }, { content, opponent: from.enemyPlays ? opponentAt('normal') : passes, storage: null, pace: paceFor(pace) });
    setBattle({ id: (battle?.id ?? 0) + 1, battle: next });
  }
  function leave(): void {
    battle?.battle.leave();
    setBattle(null);
  }
  if (battle) return <BattleScreen key={battle.id} battle={battle.battle} onAgain={() => start(setup)} onLeave={leave} exit="Back to the bench" />;

  function change(who: 'you' | 'enemy', part: Partial<BenchSide>): void {
    setTrying(null);
    setSetup({ ...setup, [who]: { ...setup[who], ...part } });
  }

  const cardList = (label: string, cards: string[], options: Card[], limit: number, onChange: (at: number, card: string | null) => void) => (
    <div className="bench-cards" role="group" aria-label={label}>
      <h3>{label}</h3>
      {cards.map((id, i) => (
        <button key={i} type="button" aria-label={`Remove ${content.cards[id].name} from ${label.toLowerCase()}`} onClick={() => onChange(i, null)}>
          {content.cards[id].name} <span aria-hidden="true">×</span>
        </button>
      ))}
      {cards.length < limit && (
        <select aria-label={`Add to ${label.toLowerCase()}`} value="" onChange={(e) => onChange(cards.length, e.target.value)}>
          <option value="">Add a card</option>
          {options.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      )}
    </div>
  );
  const number = (label: string, value: number, max: number, onChange: (n: number) => void) => (
    <label>
      {label}
      <input type="number" min={1} max={max} value={value} onChange={(e) => onChange(Math.max(1, Math.min(max, Math.floor(Number(e.target.value)) || 1)))} />
    </label>
  );
  const sideForm = (who: 'you' | 'enemy', title: string) => {
    const side = setup[who];
    const edited = <T,>(list: T[], at: number, item: T | null) => (item === null ? list.filter((_, i) => i !== at) : [...list, item]);
    return (
      <section aria-label={title}>
        <h2>{title}</h2>
        <div className="bench-numbers">
          <label>
            Leader
            <select value={side.leader} onChange={(e) => change(who, { leader: e.target.value })}>
              {Object.values(content.leaders).map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </label>
          {number('Life', side.life, startingLife, (life) => change(who, { life }))}
          {number('Supply', side.supply, maxSupply, (supply) => change(who, { supply }))}
        </div>
        {cardList(who === 'you' ? 'Your units' : 'Enemy units', side.units.map((u) => u.card), unitCards, boardLimit, (at, card) => change(who, { units: edited(side.units, at, card === null ? null : { card }) }))}
        {cardList(who === 'you' ? 'Your hand' : 'Enemy hand', side.hand, allCards, handLimit, (at, card) => change(who, { hand: edited(side.hand, at, card) }))}
      </section>
    );
  };

  return (
    <main className="menu-page bench">
      <h1>Test bench</h1>
      <p>Try a ready-made case, or put any cards on the table yourself. Your saved battle is not touched.</p>
      <section aria-label="Board">
        <h2>Units in 3D</h2>
        <p>Three looks to choose from. Your choice counts for every battle on this device.</p>
        <div className="bench-cases">
          {BOARDS.map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={board === b}
              onClick={() => {
                saveBoard(b, browserStorage());
                setBoard(b);
              }}
            >
              {BOARD_NAMES[b]}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => {
            setTrying(null);
            setSetup(modelBench());
            start(modelBench());
          }}
        >
          Try all the models
        </button>
      </section>
      <section aria-label="Cases">
        <h2>Cases</h2>
        <div className="bench-cases">
          {BENCH_CASES.map((c) => (
            <button
              key={c.name}
              type="button"
              aria-pressed={trying === c}
              onClick={() => {
                setTrying(c);
                setSetup(setupFor(c));
              }}
            >
              {c.name}
            </button>
          ))}
        </div>
      </section>
      {trying && (
        <section className="bench-case" aria-label="This case">
          <p><b>Do this:</b> {trying.doThis}</p>
          <p><b>Expect:</b> {trying.expect}</p>
        </section>
      )}
      <button type="button" className="primary" onClick={() => start(setup)}>
        {trying ? `Try "${trying.name}"` : 'Start'}
      </button>
      {sideForm('you', 'You')}
      {sideForm('enemy', 'Enemy')}
      <label className="bench-check">
        <input type="checkbox" checked={setup.enemyPlays} onChange={(e) => setSetup({ ...setup, enemyPlays: e.target.checked })} />
        The computer plays the enemy's turns
      </label>
      <a href="#">Back to the main menu</a>
      <section aria-label="Every card">
        <h2>Every card</h2>
        {POOLS.map((pool) => (
          <div key={pool.id}>
            <h3>{pool.name}</h3>
            <div className="bench-all">
              {allCards.filter((c) => c.pool === pool.id).map((c) => <FullCard key={c.id} card={c} />)}
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
