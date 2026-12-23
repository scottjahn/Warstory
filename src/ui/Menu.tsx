import { version } from '../../package.json';
import { content } from '../content';
import { campaignName, campaigns, findBattle } from '../content/campaigns';
import { deckProblems } from '../engine';
import { chosenDeck, type SavedDeck } from '../game/decks';
import type { Progress } from '../game/progress';
import { leading, type Choices, type SavedBattle } from '../game/saves';
import { open } from './address';
import { install, takeUpdate, useInstall } from './install';
import { DeckPick, lastName, LeaderPick, LEVEL_NAMES, LevelPick } from './Picks';

interface Props {
  saved: SavedBattle | null;
  /** There is an online game to go back to. */
  seated: boolean;
  /** What is picked now: at first, what was picked last time. */
  choices: Choices;
  decks: SavedDeck[];
  progress: Progress;
  onChoose: (choices: Choices) => void;
  onContinue: () => void;
  onStart: () => void;
}

/** Who is fighting whom, or where, how hard and for how long. */
export function describeSaved({ state, human, level, campaign }: SavedBattle): string {
  const [you, enemy] = [human, human === 0 ? 1 : 0].map((seat) => lastName(state.players[seat].leader));
  const battle = findBattle(campaign)?.battle.name;
  return `${battle ? `${you}: ${battle}` : `${you} against ${enemy}`} (${LEVEL_NAMES[level]}), turn ${Math.max(1, state.turn)}`;
}

export function Menu({ saved, seated, choices, decks, progress, onChoose, onContinue, onStart }: Props) {
  const { you, opponent, level } = choices;
  const device = useInstall();

  const { directive } = content.leaders[you];
  const deck = chosenDeck(you, choices.decks[you], decks);
  const problems = deckProblems(deck.cards, you, content);

  return (
    <main className="menu-page">
      <h1>Warstory</h1>
      {device.update && (
        <button type="button" className="news" onClick={takeUpdate}>
          New version ready
          <small>Tap to update</small>
        </button>
      )}
      {seated && (
        <button type="button" className="primary" onClick={() => open('#online')}>
          Back to your online game
          <small>The clock keeps running without you</small>
        </button>
      )}
      {saved && (
        <button type="button" className="primary" onClick={onContinue}>
          Carry on your battle
          <small>{describeSaved(saved)}</small>
        </button>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onStart();
        }}
      >
        <LeaderPick label="You lead" value={you} onPick={(id) => onChoose(leading(choices, id))} />
        <p className="directive-text">
          <b>{directive.name}</b> {directive.text}
        </p>
        <DeckPick leader={you} value={'id' in deck ? deck.id : ''} decks={decks} problems={problems} onPick={(id) => onChoose({ ...choices, decks: { ...choices.decks, [you]: id } })}>
          <button type="button" onClick={() => open(`#leader/${you}`)}>Leader and decks</button>
        </DeckPick>
        <LeaderPick label="Against" value={opponent} onPick={(id) => onChoose({ ...choices, opponent: id })} />
        <LevelPick value={level} onPick={(level) => onChoose({ ...choices, level })} />
        <button type="submit" className={saved ? '' : 'primary'} disabled={problems.length > 0} aria-describedby={problems.length > 0 ? 'deck-problems' : undefined}>
          Start battle
          {saved && <small>Gives up the battle in progress</small>}
        </button>
      </form>
      {campaigns.map((campaign) => {
        const won = campaign.battles.filter(({ id }) => progress[id]).length;
        return (
          <button key={campaign.leader} type="button" onClick={() => open(`#campaign/${campaign.leader}`)}>
            {`Campaign: ${campaignName(campaign, content)}`}
            <small>{won === 0 ? `${campaign.battles.length} battles, each with rules of its own` : `${won} of ${campaign.battles.length} battles won`}</small>
          </button>
        );
      })}
      {!seated && (
        <button type="button" onClick={() => open('#online')}>
          Play online
          <small>Against a friend, or whoever is waiting</small>
        </button>
      )}
      <footer>
        <span>{`Version ${version}`}</span>
        <a href="#bench">Test bench</a>
        {device.install && (
          <button type="button" onClick={install}>
            Install on this device
          </button>
        )}
      </footer>
    </main>
  );
}
