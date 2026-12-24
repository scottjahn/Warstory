import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { content } from '../../content';
import { deckProblems } from '../../engine';
import type { BattleOptions } from '../../game/battle';
import { chosenDeck, type SavedDeck } from '../../game/decks';
import { BUILD } from '../../game/online/build';
import { PLAYER_NAME_LENGTH, readCode, type Room } from '../../game/online/protocol';
import { loadOnlineSettings, loadSeat, saveOnlineSettings, type OnlineSettings } from '../../game/online/seat';
import { askServer, inviteLink, readServer } from '../../game/online/server';
import { openSession, type OnlineSnapshot, type Session } from '../../game/online/session';
import { browserStorage, leading, loadChoices, saveChoices, type Choices } from '../../game/saves';
import { goUp, open } from '../address';
import { BattleScreen } from '../battle/BattleScreen';
import { boardTiming } from '../battle/currentBoard';
import { CopyText } from '../CopyText';
import { updateNow } from '../install';
import { DeckPick, lastName, LeaderPick } from '../Picks';

/** Where this page came from, which is the server itself when the game was opened from one. */
const here = (): string => new URL('.', location.href.split('#')[0]).href;
const hostOf = (server: string): string => new URL(server).host;

interface Props {
  /** From an invite link. */
  code: string | null;
  pace: BattleOptions['pace'];
  decks: SavedDeck[];
}

/** Finds the server, then plays on it. */
export function OnlinePage({ code, pace, decks }: Props) {
  const [storage] = useState(browserStorage);
  const [settings, setSettings] = useState(() => loadOnlineSettings(storage));
  // A seat belongs to the server it was taken on.
  const [server, setServer] = useState(() => loadSeat(storage)?.server || settings.server || null);
  const [trouble, setTrouble] = useState<'none' | 'silent' | null>(null);
  const [asked, setAsked] = useState(0);

  useEffect(() => {
    if (server) return;
    let gone = false;
    setTrouble(null);
    void askServer(here()).then((answer) => {
      if (gone) return;
      if (answer === 'yes') setServer(here());
      else setTrouble(answer);
    });
    return () => {
      gone = true;
    };
  }, [server, asked]);

  function change(next: OnlineSettings): void {
    setSettings(next);
    saveOnlineSettings(next, storage);
  }

  if (server) {
    const elsewhere = server === settings.server ? () => (change({ ...settings, server: '' }), setServer(null)) : undefined;
    return <Connected key={server} server={server} code={code} pace={pace} decks={decks} settings={settings} onSettings={change} onOtherServer={elsewhere} />;
  }
  return (
    <Page>
      {!trouble && <p role="status">Looking for the server…</p>}
      {trouble === 'silent' && (
        <section>
          <p role="alert">The server does not answer. Check that you are online, or try again in a moment.</p>
          <button type="button" className="primary" onClick={() => setAsked(asked + 1)}>Try again</button>
        </section>
      )}
      {trouble && <ServerForm known={trouble === 'none'} onServer={(address) => (change({ ...settings, server: address }), setServer(address))} />}
    </Page>
  );
}

function Page({ leader = 'churchill', children }: { leader?: string; children: ReactNode }) {
  return (
    <main className={`menu-page leader-page online-page you-${leader}`}>
      <header>
        <button type="button" className="back" aria-label="Back to the main menu" onClick={() => goUp('')}>‹</button>
        <h1>Play online</h1>
      </header>
      {children}
    </main>
  );
}

/** For copies of the game that did not come from a server, such as the one on GitHub Pages. */
function ServerForm({ known, onServer }: { known: boolean; onServer: (address: string) => void }) {
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const address = readServer(typed);
        if (address) onServer(address);
        else setProblem('That is not an address. It looks like warstory.example.com.');
      }}
    >
      <p>{known ? 'This copy of the game has no server of its own. Type the address of one, or open the game from there.' : 'Or use another server.'}</p>
      <label className="field">
        Server address
        <input type="text" inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="warstory.example.com" value={typed} onChange={(e) => setTyped(e.target.value)} />
      </label>
      {problem && <p role="alert" className="problem">{problem}</p>}
      <button type="submit" className={known ? 'primary' : ''}>Connect</button>
    </form>
  );
}

interface ConnectedProps extends Props {
  server: string;
  settings: OnlineSettings;
  onSettings: (settings: OnlineSettings) => void;
  /** Missing when the page came from this server, or there is a game to go back to on it. */
  onOtherServer?: () => void;
}

function Connected({ server, code, pace, decks, settings, onSettings, onOtherServer }: ConnectedProps) {
  const [session] = useState(() => openSession({ server, build: BUILD, content, storage: browserStorage(), pace, timing: boardTiming }));
  const online = useSyncExternalStore(session.subscribe, session.getSnapshot);
  useEffect(() => {
    session.open();
    return () => session.close();
  }, [session]);

  const { link, room, battle, seated, notice } = online;
  const playing = battle !== null && online.deadline !== null;
  // An invitation to another game counts for more than one that is over, or that nobody has joined.
  const invited = code !== null && room !== null && room.code !== code;
  useEffect(() => {
    if (invited && !playing && link === 'on') session.leave();
  }, [invited, playing, link, session]);

  function leave(): void {
    // A game that is still going on waits for this player, as long as the clock lets it.
    if (!playing) session.leave();
    open('');
  }

  if (link === 'outdated') return <Outdated version={online.version} own={server === here()} />;
  if (link === 'replaced') {
    return (
      <Page>
        <p>Your game is open in another window or on another tab.</p>
        <button type="button" className="primary" onClick={() => session.open()}>Play here instead</button>
      </Page>
    );
  }
  if (battle && room && !invited) {
    return (
      <BattleScreen
        key={battle.id}
        battle={battle.battle}
        online={{ connected: link === 'on', deadline: online.deadline, warned: online.warned, room, onRematch: session.rematch, talk: { said: online.said, muted: online.muted, onSay: session.say, onMute: session.mute } }}
        onAgain={session.rematch}
        onLeave={leave}
        exit="Main menu"
      />
    );
  }
  if (invited && playing) {
    return (
      <Page>
        <p>You are invited to a game, but you are still playing another one.</p>
        <button type="button" className="primary" onClick={() => open('#online')}>Go back to my game</button>
        <button type="button" onClick={() => session.leave()}>Concede it and join the new one</button>
      </Page>
    );
  }
  if (link !== 'on' || (seated && !room)) {
    return (
      <Page>
        <p role="status">{link === 'lost' ? `No connection to ${hostOf(server)}. Trying again…` : 'Connecting…'}</p>
        {onOtherServer && !seated && <button type="button" onClick={onOtherServer}>Use another server</button>}
      </Page>
    );
  }
  if (room) return <Waiting room={room} server={server} onCancel={() => session.leave()} />;
  return <Lobby session={session} online={online} code={code} notice={notice} decks={decks} settings={settings} onSettings={onSettings} server={server} onOtherServer={onOtherServer} />;
}

function Outdated({ version, own }: { version: string; own: boolean }) {
  const [working, setWorking] = useState(false);
  return (
    <Page>
      {own ? (
        <>
          <p>There is a new version of the game. Your decks and any game you are in are kept.</p>
          <button
            type="button"
            className="primary"
            disabled={working}
            onClick={() => {
              setWorking(true);
              void updateNow();
            }}
          >
            {working ? 'Updating…' : 'Update and go on'}
          </button>
        </>
      ) : (
        <p>{`That server runs another version of the game (${version}). Open the game from the server's own address, or update whichever of the two is older.`}</p>
      )}
    </Page>
  );
}

function Lobby({ session, online, code, notice, decks, settings, onSettings, server, onOtherServer }: Omit<ConnectedProps, 'pace'> & { session: Session; online: OnlineSnapshot; notice: string }) {
  const [choices, setChoices] = useState(() => loadChoices(content, browserStorage()));
  const [typed, setTyped] = useState(code ?? '');
  const [problem, setProblem] = useState('');
  const { you } = choices;
  const deck = chosenDeck(you, choices.decks[you], decks);
  const problems = deckProblems(deck.cards, you, content);
  const setup = { leader: you, deck: deck.cards };
  const barred = problems.length > 0 || online.asking;
  const why = problems.length > 0 ? 'deck-problems' : undefined;

  function choose(next: Choices): void {
    setChoices(next);
    saveChoices(next, browserStorage());
  }

  const withFriend = (
    <section aria-label="With a friend">
      <h2>{code ? 'You are invited to a game' : 'With a friend'}</h2>
      <label className="field">
        Your name, for your friend to see
        <input type="text" autoComplete="nickname" maxLength={PLAYER_NAME_LENGTH} value={settings.name} onChange={(e) => onSettings({ ...settings, name: e.target.value })} />
      </label>
      {!code && <button type="button" className="primary" disabled={barred} aria-describedby={why} onClick={() => session.create(settings.name, setup, settings.createKey)}>Make a game</button>}
      <form
        className="join"
        onSubmit={(e) => {
          e.preventDefault();
          const wanted = readCode(typed);
          setProblem(wanted ? '' : 'A code has six letters and digits.');
          if (wanted) session.join(wanted, settings.name, setup);
        }}
      >
        <label className="field">
          {code ? 'Code' : 'Or join with a code'}
          <input type="text" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={12} value={typed} onChange={(e) => setTyped(e.target.value)} />
        </label>
        <button type="submit" className={code ? 'primary' : ''} disabled={barred} aria-describedby={why}>Join</button>
      </form>
      {problem && <p role="alert" className="problem">{problem}</p>}
    </section>
  );

  return (
    <Page leader={you}>
      {notice && <p role="alert" className="notice">{notice}</p>}
      <LeaderPick label="You lead" value={you} onPick={(id) => choose(leading(choices, id))} />
      <DeckPick leader={you} value={'id' in deck ? deck.id : ''} decks={decks} problems={problems} onPick={(id) => choose({ ...choices, decks: { ...choices.decks, [you]: id } })} />
      {online.needsKey && (
        <label className="field">
          Key for making games on this server
          <input type="password" autoComplete="off" value={settings.createKey} onChange={(e) => onSettings({ ...settings, createKey: e.target.value })} />
        </label>
      )}
      {withFriend}
      <section aria-label="Quick match">
        <h2>Against anyone</h2>
        <button type="button" disabled={barred} aria-describedby={why} onClick={() => session.quickMatch(setup, settings.createKey)}>
          Quick match
          <small>Plays the next person who is waiting. They do not see your name.</small>
        </button>
      </section>
      {onOtherServer && (
        <footer>
          <span>{`Server: ${hostOf(server)}`}</span>
          <button type="button" onClick={onOtherServer}>Change</button>
        </footer>
      )}
    </Page>
  );
}

/** Until the other player is there. */
function Waiting({ room, server, onCancel }: { room: Room; server: string; onCancel: () => void }) {
  const link = inviteLink(server, room.code);
  const cancel = <button type="button" onClick={onCancel}>Cancel this game</button>;
  if (room.opponent) {
    const { name, leader, here: connected } = room.opponent;
    return (
      <Page>
        <p role="status">{`${name || 'The other player'} leads ${lastName(leader)}. ${connected ? 'The game is about to begin.' : 'They are not connected right now. The game begins as soon as they are.'}`}</p>
        {cancel}
      </Page>
    );
  }
  if (room.kind === 'quick') {
    return (
      <Page>
        <p role="status">Waiting for another player…</p>
        <p>The game begins as soon as someone else presses Quick match. Keep this page open.</p>
        {cancel}
      </Page>
    );
  }
  return (
    <Page>
      <section aria-label="Invite">
        <h2>Invite your friend</h2>
        <p>Send them this link, or read them the code.</p>
        <p className="invite">{link}</p>
        <div className="actions">
          {'share' in navigator && (
            <button type="button" className="primary" onClick={() => void navigator.share({ title: 'Warstory', text: 'Play Warstory with me', url: link }).catch(() => {})}>
              Send the link
            </button>
          )}
          <CopyText label="Copy the link" name="Invite link" text={() => link} />
        </div>
        <p className="code" aria-label={`Code ${[...room.code].join(' ')}`}>{`${room.code.slice(0, 3)} ${room.code.slice(3)}`}</p>
      </section>
      <p role="status">Waiting for your friend to join…</p>
      <p>You can use another app meanwhile. The game does not begin until you are both here.</p>
      {cancel}
    </Page>
  );
}
