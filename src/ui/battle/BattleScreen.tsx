import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { content } from '../../content';
import { rulesInWords, type CampaignBattle } from '../../content/campaigns';
import { attackBar, costOf, directiveDamage, isSuppressed, leaderTarget, legalCommands, otherSeat, preview, sideRules, turnsToHold, unitCard, unitStats, validate, type Card, type Command, type GameEvent, type Outcome, type PlayerView, type TargetId, type Unit } from '../../engine';
import type { Battle } from '../../game/battle';
import type { Room } from '../../game/online/protocol';
import type { Guide, Lesson, Spot } from '../../game/tutorial';
import { TYPE_NAMES } from '../../content/keywords';
import { History } from '../campaign/History';
import { ICONS, TYPE_ICONS } from '../icons';
import { Portrait } from '../Portrait';
import { Clock, TimeWarning } from '../online/Clock';
import { Bubble, TalkButton, type Talk } from '../online/Phrases';
import { SettingsButton } from '../SettingsDialog';
import { wantsStillness } from '../settings';
import { hush, play } from '../sound/player';
import { useBattleSound } from '../sound/useSound';
import { useBoard } from './currentBoard';
import { cardSummary, cardText, Forecast, HandCard, Hits, targetLabel, typeName, unitSummary, UnitTile } from './cards';
import { CloseUp, type Look } from './CloseUp';
import { CopyGame } from './CopyGame';
import { Dialog } from './Dialog';
import { HoverCard, useHover } from './HoverCard';
import { Announcer, LogLines, LogSheet } from './Log';
import { Models } from './models/Models';
import { Opening } from './Opening';
import { Pointer } from './Pointer';
import { useKeys } from './useKeys';
import { useGestures, type Drop, type Source } from './useGestures';

/** What the player has picked up or is reading about. */
type Selection = { kind: 'card' | 'unit' | 'enemy'; id: string } | { kind: 'directive' } | { kind: 'leader'; mine: boolean } | null;

const toSource = (s: Selection): Source | null => (s?.kind === 'card' || s?.kind === 'unit' ? `${s.kind}:${s.id}` : s?.kind === 'directive' ? 'directive' : null);
function fromSource(source: Source): Selection {
  const [kind, id] = source.split(':');
  return kind === 'directive' ? { kind } : { kind: kind as 'card' | 'unit', id };
}

/** The commands that use one card, unit or the Directive. */
const commandsFor = (source: Source | null, commands: Command[]): Command[] =>
  commands.filter((c) => (c.type === 'play' ? source === `card:${c.card}` : c.type === 'attack' ? source === `unit:${c.unit}` : c.type === 'directive' && source === 'directive'));

const lastName = (leader: string): string => content.leaders[leader].name.split(' ').at(-1)!;
/** Some enemies in a campaign were not led by the leader whose cards they use. */
const enemyName = (view: PlayerView): string => sideRules(view, otherSeat(view.seat)).name ?? lastName(view.opponent.leader);

/** Moves an attacking unit to its target and back. */
function lunge(root: HTMLElement | null, events: GameEvent[]): void {
  const attack = events.find((e) => e.type === 'attacked');
  if (!root || attack?.type !== 'attacked' || wantsStillness()) return;
  const unit = root.querySelector<HTMLElement>(`[data-id="${attack.unit}"]`);
  const target = root.querySelector<HTMLElement>(`[data-target="${attack.target}"]`);
  if (!unit?.animate || !target) return;
  const [a, b] = [unit.getBoundingClientRect(), target.getBoundingClientRect()];
  const x = (b.left + b.width / 2 - a.left - a.width / 2) * 0.75;
  const y = (b.top + b.height / 2 - a.top - a.height / 2) * 0.75;
  unit.animate([{ transform: 'none', zIndex: 5 }, { transform: `translate(${x}px, ${y}px) scale(1.08)`, zIndex: 5, offset: 0.5, easing: 'ease-out' }, { transform: 'none', zIndex: 5 }], { duration: 520, easing: 'ease-in' });
}

/** What an online battle has besides the game itself. */
export interface OnlineStatus {
  connected: boolean;
  /** When time runs out for whoever is to move, or null when the game is over. */
  deadline: number | null;
  /** This player's time ran out last turn. */
  warned: boolean;
  room: Room;
  talk: Talk;
  onRematch: () => void;
}

/** Someone playing online, by name if they gave one. */
const nameOf = ({ opponent }: Room): string => opponent?.name || 'The other player';

/** There is somebody to hear it. */
const canTalk = ({ connected, room: { opponent } }: OnlineStatus): boolean => connected && !!opponent?.here && !opponent.left;

/** What a campaign battle has besides the game itself. */
export interface Story {
  battle: CampaignBattle;
  /** The battle to go on to, or undefined when all have been won. */
  next: () => CampaignBattle | undefined;
}

const noLesson = () => null;
const neverChanges = () => () => {};

interface Props {
  battle: Battle;
  online?: OnlineStatus;
  story?: Story;
  /** Teaches the game while it is played. */
  guide?: Guide;
  onLeave: () => void;
  onAgain: () => void;
  /** Where leaving goes, for a battle that is not saved. */
  exit?: string;
}

export function BattleScreen({ battle, online, story, guide, onLeave, onAgain, exit }: Props) {
  const snapshot = useSyncExternalStore(battle.subscribe, battle.getSnapshot);
  const { view, events, coming, frame, ready, log } = snapshot;
  const lesson = useSyncExternalStore(guide?.subscribe ?? neverChanges, guide?.getSnapshot ?? noLesson);
  const [selection, setSelection] = useState<Selection>(null);
  /** One of the player's own units, about to be hit by their own card if they tap it again. */
  const [friendlyFire, setFriendlyFire] = useState<TargetId | null>(null);
  const [look, setLook] = useState<Look | null>(null);
  const [sheet, setSheet] = useState<'log' | null>(null);
  const [resultSeen, setResultSeen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const board = useBoard();
  /** The models can be seen, so the units need no pictures of their own. */
  const [modelled, setModelled] = useState(false);
  const modelsReady = useCallback((ready: boolean) => setModelled(ready), []);
  const { you, opponent } = view;
  const over = view.phase === 'over' && events.length === 0;
  useBattleSound(snapshot, modelled, over);

  // Everything stays lit while the player's own action is being shown. Touching the screen hurries that along, and the
  // battle checks every command again anyway.
  const myTurn = view.phase === 'main' && view.active === view.seat && (online?.connected ?? true);
  const commands = useMemo(() => {
    const legal = myTurn ? legalCommands(view, content) : [];
    // During a lesson only what it asks for can be done, and nothing before the last action has been shown.
    return lesson ? legal.filter((c) => ready && guide!.allows(c)) : legal;
  }, [view, myTurn, lesson, guide, ready]);
  const source = toSource(selection);
  const chosen = useMemo(() => commandsFor(source, commands), [source, commands]);
  /** Each thing the selection can be used on, with the command that does it and what would come of it. */
  const aims = useMemo(() => {
    const map = new Map<TargetId, { command: Command; outcome: Outcome }>();
    for (const command of chosen) if ('target' in command && command.target) map.set(command.target, { command, outcome: preview(view, command, content)! });
    return map;
  }, [chosen, view]);
  const plain = chosen.find((c) => !('target' in c && c.target));
  /** With no target to choose, what playing the card would do to everything it reaches. */
  const expected = useMemo(() => (plain && aims.size === 0 ? preview(view, plain, content) : null), [plain, aims, view]);
  const outcomeFor = (id: TargetId): Outcome | undefined => aims.get(id)?.outcome ?? (expected?.changes[id] ? expected : undefined);
  const attacker = selection?.kind === 'unit' ? selection.id : null;
  const canAttack = (unit: Unit) => myTurn && !attackBar(unit, view, content) && (!lesson || commandsFor(`unit:${unit.id}`, commands).length > 0);

  /** What to do now in a lesson, once what happened before has been shown. */
  const teaching = lesson && ready && view.phase === 'main' ? lesson : null;
  const pickedUp = teaching?.then && chosen.length > 0;
  function find(spot: Spot): string | null {
    const [first] = commands;
    if (spot === 'ready') return first?.type === 'attack' ? `[data-id="${first.unit}"]` : null;
    if (typeof spot === 'string') return { supply: '.bar.mine .supply', endTurn: '.end-turn', directive: '.bar.mine .directive', play: '.play', enemyLeader: '.bar.theirs .leader' }[spot];
    if ('card' in spot) return `[data-source="card:${you.hand.find((c) => c.card === spot.card)?.id}"]`;
    return `[data-id="${[...you.units, ...opponent.units].find((u) => u.card === spot.unit)?.id}"]`;
  }

  useEffect(() => {
    if (!modelled) lunge(root.current, events);
  }, [frame, events, modelled]);

  function select(next: Selection): void {
    setSelection(next);
    setFriendlyFire(null);
  }

  function hurry(): void {
    hush();
    battle.hurry();
  }

  function act(command: Command): void {
    select(null);
    // The rest of the board has been told by the events, but a card of one's own leaves the hand at once.
    if (command.type === 'play') play([{ sound: 'lay', at: 0 }]);
    battle.dispatch(command);
  }

  /** Carries out an aimed command, but asks for a second tap before a player's card hurts their own unit. */
  function aimAt(target: TargetId, command: Command): void {
    const ownUnit = command.type !== 'attack' && you.units.some((u) => u.id === target);
    const hurts = ownUnit && (preview(view, command, content)?.changes[target]?.damage ?? 0) > 0;
    if (hurts && friendlyFire !== target) setFriendlyFire(target);
    else act(command);
  }

  function tap(target: TargetId | null, otherwise: Selection): void {
    const aim = target && aims.get(target);
    if (aim) aimAt(target, aim.command);
    else select(JSON.stringify(otherwise) === JSON.stringify(selection) ? null : otherwise);
  }

  function drop({ source: dropped, target, onBoard, slot }: Drop): void {
    const mine = commandsFor(dropped, commands);
    const aimed = target && mine.find((c) => 'target' in c && c.target === target);
    if (aimed) return aimAt(target, aimed);
    // Let go over the board: play it, unless it still has a target to choose.
    const [only] = mine;
    if (!onBoard || mine.length !== 1 || only.type !== 'play') return;
    act(content.cards[you.hand.find((c) => c.id === only.card)!.card].kind === 'unit' ? { ...only, slot } : only);
  }

  function lookAt(what: string): void {
    const [kind, id] = what.split(':');
    const unit = [...you.units, ...opponent.units].find((u) => u.id === id);
    if (kind === 'leader') setLook({ leader: id });
    else if (unit) setLook({ card: unitCard(unit, content), unit, row: you.units.includes(unit) ? you.units : opponent.units, turn: view.turn });
    else {
      const held = you.hand.find((c) => c.id === id);
      if (held) setLook({ card: content.cards[held.card], cost: costOf(held, you.discounts, content) });
    }
  }

  const { drag, handlers } = useGestures({
    canDrag: (s) => commandsFor(s, commands).length > 0,
    onPick: (s) => select(fromSource(s)),
    onDrop: drop,
    onLook: lookAt,
  });

  const hover = useHover();
  const keys = useKeys(root, source, () => select(null));

  const targeted = events.find((e) => e.type === 'cardPlayed' || e.type === 'directiveUsed');
  const marked = targeted && 'target' in targeted && targeted.seat !== view.seat ? targeted.target : null;
  const cheaper = events.flatMap((e) => (e.type === 'handDiscounted' && e.cards ? e.cards : []));
  const drawn = events.flatMap((e) => (e.type === 'cardDrawn' && e.card ? [e.card.id] : []));

  /** The same as the units on the page, for the models that stand for them. */
  const onBoard = (units: Unit[], mine: boolean) =>
    units.map((unit) => {
      const { type } = unitCard(unit, content);
      const { keywords } = unitStats(unit, units, content);
      const selected = selection !== null && 'id' in selection && selection.id === unit.id;
      return {
        id: unit.id,
        card: unit.card,
        type,
        mine,
        ring: aims.has(unit.id) || marked === unit.id ? ('aim' as const) : selected ? ('selected' as const) : mine && canAttack(unit) ? ('usable' as const) : null,
        state: isSuppressed(unit, view.turn) ? ('suppressed' as const) : keywords.includes('concealed') ? ('concealed' as const) : ('plain' as const),
        guard: keywords.includes('guard'),
        dugIn: keywords.includes('dugIn'),
      };
    });

  const row = (units: Unit[], mine: boolean) => (
    <div className={`row ${mine ? 'mine' : 'theirs'}${mine && plain?.type === 'play' ? ' open' : ''}`} aria-label={mine ? 'Your units' : 'Enemy units'} role="group" onClick={(e) => e.target === e.currentTarget && (mine && plain?.type === 'play' && aims.size === 0 ? act(plain) : select(null))}>
      {units.map((unit) => (
        <UnitTile
          key={unit.id}
          unit={unit}
          row={units}
          turn={view.turn}
          mine={mine}
          usable={mine && canAttack(unit)}
          selected={selection !== null && 'id' in selection && selection.id === unit.id}
          aimed={aims.has(unit.id)}
          outcome={outcomeFor(unit.id)}
          attacker={attacker}
          marked={marked === unit.id}
          events={events}
          frame={frame}
          onTap={() => tap(unit.id, { kind: mine ? 'unit' : 'enemy', id: unit.id })}
        />
      ))}
    </div>
  );

  const bar = (mine: boolean) => {
    const side = mine ? you : opponent;
    const seat = mine ? view.seat : otherSeat(view.seat);
    const id = leaderTarget(seat);
    const aimed = aims.has(id);
    const outcome = outcomeFor(id);
    const { directive } = content.leaders[side.leader];
    const name = mine ? lastName(side.leader) : enemyName(view);
    const canUse = mine && commands.some((c) => c.type === 'directive');
    const hurt = events.some((e) => e.type === 'damaged' && e.target === id);
    const using = events.some((e) => e.type === 'directiveUsed' && e.seat === seat);
    return (
      <div className={`bar ${mine ? 'mine' : 'theirs'}${aimed ? ' aim' : ''}`} data-leader={id} onClick={(e) => aimed && !(e.target as Element).closest('button') && tap(id, null)}>
        <button
          type="button"
          className={['leader', aimed && 'aim', marked === id && 'marked', hurt && 'shaken'].filter(Boolean).join(' ')}
          aria-label={targetLabel(`${mine ? 'You' : 'Enemy leader'}, ${name}, ${side.life} life`, aimed, outcome, id, attacker)}
          data-target={id}
          data-look={`leader:${side.leader}`}
          onClick={() => tap(id, { kind: 'leader', mine })}
        >
          <Portrait leader={side.leader} />
          <span className="who">{name}</span>
          <span className="life">
            {ICONS.life}
            {side.life}
          </span>
          {outcome && <Forecast outcome={outcome} target={id} attacker={attacker} />}
          <Hits id={id} events={events} frame={frame} />
        </button>
        <div className="counts">
          <span className={`supply${events.some((e) => (e.type === 'maxSupplyRaised' || e.type === 'supplyGained') && e.seat === seat) ? ' buffed' : ''}`} aria-label={`Supply ${side.supply} of ${side.maxSupply}`}>
            {ICONS.supply}
            <b>{side.supply}</b>/{side.maxSupply}
          </span>
          {side.discounts.length > 0 && (
            <span className="waiting">
              {side.discounts.map(({ amount, type, always }) => (
                <span
                  key={`${type ?? 'any'}${always ? ', always' : ''}`}
                  className={!always && events.some((e) => e.type === 'discountWaiting' && e.seat === seat && e.discount.type === type) ? 'buffed' : ''}
                  aria-label={always ? `${TYPE_NAMES[type!]} units cost ${amount} less` : `Next ${type ? TYPE_NAMES[type] : 'unit'} costs ${amount} less`}
                >
                  {type && TYPE_ICONS[type]}
                  {`−${amount}`}
                </span>
              ))}
            </span>
          )}
          {!mine && <span aria-label={`${side.handCount} cards in hand`}>{ICONS.hand}{side.handCount}</span>}
          <span aria-label={`${side.deckCount} cards in deck`}>{ICONS.deck}{side.deckCount}</span>
        </div>
        {mine ? (
          <button
            type="button"
            className={['directive', canUse && 'usable', side.directiveUsed && 'used', selection?.kind === 'directive' && 'selected', using && 'using'].filter(Boolean).join(' ')}
            aria-label={`Directive: ${directive.name}, costs ${directive.cost}${side.directiveUsed ? ', used this turn' : canUse ? ', can be used' : ''}`}
            aria-pressed={selection?.kind === 'directive'}
            data-source="directive"
            data-look={`leader:${side.leader}`}
            onClick={() => tap(null, { kind: 'directive' })}
          >
            <span className="cost">{directive.cost}</span>
            <span>{directive.name}</span>
          </button>
        ) : (
          <button type="button" className="menu" aria-label="Battle log and menu" onClick={() => setSheet('log')}>
            {ICONS.menu}
          </button>
        )}
      </div>
    );
  };

  const finished = ready && commands.length === 1 && commands[0].type === 'endTurn';

  return (
    <main
      ref={root}
      className={`battle you-${you.leader} against-${opponent.leader}${drag ? ' dragging' : ''}${modelled ? ' modelled' : ''}`}
      {...handlers}
      {...(modelled ? hover.handlers : {})}
      onPointerDownCapture={() => {
        keys.onPointerDown();
        hurry();
      }}
      onFocus={(e) => keys.onFocus(e.target)}
      onKeyDown={keys.onKeyDown}
    >
      <h1 className="sr-only">{`${lastName(you.leader)} against ${enemyName(view)}`}</h1>
      {board !== 'flat' && (
        <Models battle={root} nations={{ mine: you.leader, theirs: opponent.leader }} seat={view.seat} units={[...onBoard(opponent.units, false), ...onBoard(you.units, true)]} events={events} coming={coming} frame={frame} onReady={modelsReady} />
      )}
      {bar(false)}
      {row(opponent.units, false)}
      <section className="desk" aria-label="Orders" tabIndex={-1}>
        <Desk lesson={teaching} pickedUp={!!pickedUp} online={online} view={view} events={events} myTurn={myTurn} selection={selection} aims={aims.size} plain={plain} friendlyFire={friendlyFire !== null} random={expected?.random ?? false} onPlay={() => plain && act(plain)} onLook={lookAt} />
        {over ? (
          <button type="button" className="end-turn" onClick={() => setResultSeen(false)}>
            Show result
          </button>
        ) : teaching && !teaching.move ? (
          <button type="button" className="end-turn usable" onClick={() => guide!.next()}>
            Go on
          </button>
        ) : (
          <button type="button" className={`end-turn${finished ? ' usable' : ''}${online ? ' timed' : ''}`} disabled={!myTurn || (!!lesson && !finished)} aria-label="End turn" onClick={() => act({ type: 'endTurn' })}>
            <span>End turn</span>
            {online && <Clock deadline={online.deadline} />}
          </button>
        )}
      </section>
      {row(you.units, true)}
      {bar(true)}
      <div className="hand" role="group" aria-label="Your hand">
        {you.hand.map(({ id, card, ...rest }) => (
          <HandCard
            key={id}
            id={id}
            card={content.cards[card]}
            cost={costOf({ id, card, ...rest }, you.discounts, content)}
            playable={commandsFor(`card:${id}`, commands).length > 0}
            selected={selection?.kind === 'card' && selection.id === id}
            isNew={drawn.includes(id)}
            changed={cheaper.includes(id)}
            onTap={() => tap(null, { kind: 'card', id })}
          />
        ))}
      </div>
      <aside className="log-panel">
        <h2>Battle log</h2>
        <LogLines log={log} />
      </aside>

      {modelled && !drag && hover.at && <HoverCard units={[...you.units, ...opponent.units]} at={hover.at} />}
      {drag && <DragLine drag={drag} card={drag.source.startsWith('card:') ? content.cards[you.hand.find((c) => `card:${c.id}` === drag.source)?.card ?? ''] : undefined} aiming={aims.size > 0} />}
      {teaching && <Pointer at={find(pickedUp ? teaching.then!.spot : teaching.spot)} within={root} />}
      <Announcer log={log} />

      {online && <Bubble said={online.talk.said} name={nameOf(online.room)} />}
      {online && <TimeWarning deadline={myTurn ? online.deadline : null} />}

      {view.phase === 'swap' && !you.swapped && (online?.connected ?? true) && <Opening view={view} battle={story?.battle.name} clock={online && <Clock deadline={online.deadline} />} onSwap={(cards) => act({ type: 'swap', cards })} />}
      {look && <CloseUp look={look} onClose={() => setLook(null)} />}
      {sheet === 'log' && (
        <LogSheet
          log={log}
          over={over}
          onClose={() => setSheet(null)}
          onConcede={() => {
            setSheet(null);
            act({ type: 'concede' });
          }}
          onLeave={onLeave}
          exit={exit}
          copy={
            <>
              {online && <TalkButton talk={online.talk} disabled={!canTalk(online)} />}
              <SettingsButton />
              <CopyGame battle={battle} />
            </>
          }
          home={story ? 'Campaign map' : undefined}
          title={story?.battle.name}
          about={story ? rulesInWords(story.battle, content).join(' ') : online && `${nameOf(online.room)} leads ${enemyName(view)}.${over ? '' : ' The clock keeps running.'}`}
          offline={online && !online.connected}
        />
      )}
      {over && !resultSeen && sheet === null && <ResultDialog view={view} story={story} taught={!!guide} copy={<CopyGame battle={battle} />} again={online ? <Rematch online={online} /> : <button type="button" className={story && view.result?.winner === view.seat ? '' : 'primary'} onClick={onAgain}>Play again</button>} onLeave={onLeave} exit={exit} onLook={() => setResultSeen(true)} />}
    </main>
  );
}

interface DeskProps {
  /** What the player is asked to do now. */
  lesson: Lesson | null;
  /** They have picked up what they were asked to. */
  pickedUp: boolean;
  online?: OnlineStatus;
  view: PlayerView;
  events: GameEvent[];
  myTurn: boolean;
  selection: Selection;
  aims: number;
  plain: Command | undefined;
  friendlyFire: boolean;
  /** Chance decides what the selected card reaches. */
  random: boolean;
  onPlay: () => void;
  onLook: (what: string) => void;
}

/** The strip between the two rows: what is happening, or what the player has picked up and can do with it. */
function Desk({ lesson, pickedUp, online, view, events, myTurn, selection, aims, plain, friendlyFire, random, onPlay, onLook }: DeskProps) {
  /** `about` makes the text a button that opens the close-up, where every special word is explained. */
  const note = (title: ReactNode, text: ReactNode, extra: { hint?: string; big?: boolean; action?: ReactNode; about?: { name: string; what: string } } = {}) => {
    const words = (
      <>
        <span className="title">
          {title}
          {extra.about && <i className="more" aria-hidden="true">?</i>}
        </span>
        {text && <span id="desk-text">{text}</span>}
        {extra.hint && <span className="hint">{extra.hint}</span>}
      </>
    );
    const { about } = extra;
    return (
      <div className={`note${extra.big ? ' big' : ''}`}>
        {about ? (
          <button type="button" className="words" aria-label={`About ${about.name}`} aria-describedby="desk-text" onClick={() => onLook(about.what)}>
            {words}
          </button>
        ) : (
          <div className="words">{words}</div>
        )}
        {extra.action}
      </div>
    );
  };
  const cardTitle = (card: Card, now?: { strength: number; toughness: number }) => (
    <>
      {card.name} <small>{[typeName(card), card.kind === 'unit' ? `${(now ?? card).strength}/${(now ?? card).toughness}` : ''].filter(Boolean).join(' ')}</small>
    </>
  );
  const enemy = enemyName(view);
  /** In a battle that only has to be held, how much longer. */
  const left = turnsToHold(view, view.seat);
  const holding = left === undefined ? null : left === 1 ? `Hold out for 1 more enemy turn.` : `Hold out for ${left} more enemy turns.`;

  if (online && !online.connected && view.phase !== 'over') return note('No connection', 'Trying again. The game waits for you until your time runs out.');
  const played = events.find((e) => e.type === 'cardPlayed');
  if (played?.type === 'cardPlayed' && played.seat !== view.seat) {
    const card = content.cards[played.card];
    return note(cardTitle(card), cardText(card), { hint: `${enemy} plays this` });
  }
  const used = events.find((e) => e.type === 'directiveUsed');
  if (used?.type === 'directiveUsed' && used.seat !== view.seat) {
    const { directive } = content.leaders[view.opponent.leader];
    return note(directive.name, directive.text, { hint: `${enemy} uses a Directive` });
  }
  const discarded = events.find((e) => e.type === 'cardDiscarded');
  if (discarded?.type === 'cardDiscarded') {
    const whose = discarded.seat === view.seat ? 'Your hand is full' : `${enemy}'s hand is full`;
    return note(content.cards[discarded.card].name, `${whose}, so this card is discarded.`);
  }
  if (events.some((e) => e.type === 'turnStarted')) return note(view.active === view.seat ? 'Your turn' : `${enemy}'s turn`, null, { big: true });
  const missed = events.find((e) => e.type === 'drawMissed');
  if (missed?.type === 'drawMissed') return note(missed.seat === view.seat ? 'No card this turn' : `${enemy} draws no card`, "One of this battle's own rules.");

  if (selection?.kind === 'card') {
    const held = view.you.hand.find((c) => c.id === selection.id);
    if (held) {
      const card = content.cards[held.card];
      const refused = myTurn && !plain && aims === 0 ? validate(view, { type: 'play', card: held.id }, content)?.message : undefined;
      const skipping = plain && aims > 0;
      return note(cardTitle(card), cardSummary(card), {
        about: { name: card.name, what: `card:${held.id}` },
        hint: refused ?? (lesson ? (pickedUp ? lesson.then!.text : 'Not now. Tap it again to go back.') : friendlyFire ? 'That is your own unit. Tap it again to go ahead.' : aims > 0 ? 'Choose a target.' : random ? 'Chance decides which.' : undefined),
        action: plain && (
          <button type="button" className="primary play" aria-describedby="desk-text" onClick={onPlay}>
            {skipping ? 'No target' : 'Play'}
          </button>
        ),
      });
    }
  }
  if (selection?.kind === 'unit' || selection?.kind === 'enemy') {
    const side = selection.kind === 'unit' ? view.you : view.opponent;
    const unit = side.units.find((u) => u.id === selection.id);
    if (unit) {
      const card = unitCard(unit, content);
      const stats = unitStats(unit, side.units, content);
      const hint = lesson ? (pickedUp ? lesson.then!.text : 'Tap it again to go back.') : selection.kind === 'enemy' ? undefined : aims > 0 ? 'Choose what to attack.' : myTurn ? attackBar(unit, view, content)?.message : undefined;
      return note(cardTitle(card, stats), unitSummary(unit, side.units, view.turn), { hint, about: { name: card.name, what: `unit:${unit.id}` } });
    }
  }
  if (selection?.kind === 'directive' || selection?.kind === 'leader') {
    const mine = selection.kind === 'directive' || selection.mine;
    const side = mine ? view.you : view.opponent;
    const { directive } = content.leaders[side.leader];
    const extra = directiveDamage(side.units, content);
    const refused = selection.kind === 'directive' && myTurn && aims === 0 && !plain ? validate(view, { type: 'directive' }, content)?.message : undefined;
    return note(
      <>
        {directive.name} <small>{`Directive, ${directive.cost} Supply`}</small>
      </>,
      `${directive.text}${extra > 0 ? ` ${mine ? 'Your' : 'Their'} units add ${extra} damage.` : ''}`,
      {
        hint: refused ?? (pickedUp ? lesson!.then!.text : aims > 0 ? 'Choose a target.' : undefined),
        action: plain?.type === 'directive' ? <button type="button" className="primary play" aria-describedby="desk-text" onClick={onPlay}>Use</button> : online && selection.kind === 'leader' && mine && <TalkButton talk={online.talk} disabled={!canTalk(online)} />,
      },
    );
  }

  if (view.phase === 'over') return note('The battle is over', null);
  if (lesson) return <div className="lesson" role="status">{note(lesson.title, lesson.text)}</div>;
  const away = online?.room.opponent?.here === false ? 'They have lost the connection. The game goes on when they are back or their time runs out.' : null;
  if (view.phase === 'swap') return note(`Waiting for ${enemy}`, away ?? 'They are still choosing their opening cards.');
  if (view.active !== view.seat) return note(`${enemy}'s turn`, away ?? holding);
  return note(<>Your turn <small>{`Turn ${view.turn}`}</small></>, online?.warned ? 'Your time ran out last turn. If it does again, you lose.' : holding ?? 'Tap a card or a unit to see what it can do.');
}

function DragLine({ drag, card, aiming }: { drag: { from: { x: number; y: number }; x: number; y: number }; card: Card | undefined; aiming: boolean }) {
  if (card && !aiming) {
    return (
      <span className="drag-card" style={{ left: drag.x, top: drag.y }}>
        {card.name}
      </span>
    );
  }
  return (
    <svg className="drag-line" aria-hidden="true">
      <line x1={drag.from.x} y1={drag.from.y} x2={drag.x} y2={drag.y} />
      <circle cx={drag.x} cy={drag.y} r="16" />
    </svg>
  );
}

/** Both have to want a rematch, so the button also says what the other player has done about it. */
function Rematch({ online }: { online: OnlineStatus }) {
  const { connected, room, onRematch } = online;
  const { opponent } = room;
  if (!opponent || opponent.left) return <p role="status">{`${nameOf(room)} has left.`}</p>;
  if (room.rematch) {
    return (
      <>
        <p role="status">{`Waiting for ${opponent.name || 'the other player'} to accept a rematch…`}</p>
        <TalkButton talk={online.talk} disabled={!canTalk(online)} />
      </>
    );
  }
  return (
    <>
      {opponent.rematch && <p role="status">{`${nameOf(room)} wants a rematch.`}</p>}
      <button type="button" className="primary" disabled={!connected} onClick={onRematch}>{opponent.rematch ? 'Accept the rematch' : 'Ask for a rematch'}</button>
      <TalkButton talk={online.talk} disabled={!canTalk(online)} />
    </>
  );
}

function ResultDialog({ view, story, taught = false, copy, again, onLeave, exit = 'Main menu', onLook }: { view: PlayerView; story?: Story; taught?: boolean; copy: ReactNode; again: ReactNode; onLeave: () => void; exit?: string; onLook: () => void }) {
  const { winner, reason } = view.result!;
  const won = winner === view.seat;
  const next = story && won ? story.next() : undefined;
  const [title, text] =
    winner === 'draw'
      ? ['A draw', 'Both leaders fell at the same moment.']
      : won
        ? ['Victory', reason === 'held' ? 'You held out long enough.' : `${enemyName(view)} ${{ life: 'was eliminated', concede: 'conceded', timeout: 'ran out of time twice in a row' }[reason]}.`]
        : ['Defeat', reason === 'concede' ? 'You conceded.' : reason === 'timeout' ? 'Your time ran out twice in a row.' : reason === 'held' ? `${enemyName(view)} held out long enough.` : `${enemyName(view)} won with ${view.opponent.life} life left.`];
  return (
    <Dialog label={title} className={`result ${won ? 'won' : 'lost'}`}>
      <h2>{title}</h2>
      <p>{text}</p>
      <p>{view.turn === 1 ? 'Over in 1 turn.' : `${view.turn} turns between you.`}</p>
      {taught && <p>{won ? 'You know the game now. In a real battle you first swap the opening cards you do not want, and both leaders have 22 life.' : 'It takes a few tries. Clear away what can hurt you first, then go for Rommel.'}</p>}
      {story && <History battle={story.battle} />}
      <footer className={story ? 'pairs' : ''}>
        {next && <button type="button" className="primary" onClick={onLeave}>{`On to ${next.name}`}</button>}
        {again}
        <button type="button" onClick={onLook}>Look at the board</button>
        {copy}
        {!next && <button type="button" onClick={onLeave}>{story ? 'Campaign map' : exit}</button>}
      </footer>
    </Dialog>
  );
}
