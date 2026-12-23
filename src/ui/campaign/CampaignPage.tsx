import { useState } from 'react';
import { content } from '../../content';
import { campaignName, rulesInWords, type Campaign, type CampaignBattle } from '../../content/campaigns';
import { deckProblems } from '../../engine';
import { chosenDeck, type SavedDeck } from '../../game/decks';
import { nextBattle, progressText, readProgress, type Progress } from '../../game/progress';
import type { Choices, SavedBattle } from '../../game/saves';
import { goUp, open, swap } from '../address';
import { CopyText } from '../CopyText';
import { NATION_MARKS } from '../icons';
import { PasteCode } from '../PasteCode';
import { DeckPick, LEVEL_NAMES, LevelPick } from '../Picks';
import { describeSaved } from '../Menu';
import { CampaignMap } from './CampaignMap';
import { History } from './History';

interface Props {
  campaign: Campaign;
  /** The id of the battle in the address. */
  picked: string | undefined;
  progress: Progress;
  saved: SavedBattle | null;
  choices: Choices;
  decks: SavedDeck[];
  onChoose: (choices: Choices) => void;
  onStart: (battle: CampaignBattle) => void;
  onContinue: () => void;
  onProgress: (progress: Progress) => void;
}

/** The map of a leader's war, and below it the battle that is picked: what is going on, its rules, and the way in. */
export function CampaignPage({ campaign, picked, progress, saved, choices, decks, onChoose, onStart, onContinue, onProgress }: Props) {
  const { leader, battles } = campaign;
  const [pasting, setPasting] = useState(false);
  const underWay = battles.find(({ id }) => id === saved?.campaign);
  const battle = battles.find(({ id }) => id === picked) ?? underWay ?? nextBattle(campaign, progress) ?? battles[0];
  const deck = chosenDeck(leader, choices.decks[leader], decks);
  const problems = deckProblems(deck.cards, leader, content);
  const won = battles.filter(({ id }) => progress[id]).length;
  const carryOn = saved && underWay === battle;

  return (
    <main className={`menu-page leader-page campaign-page you-${leader}`}>
      <header>
        <button type="button" className="back" aria-label="Back to the main menu" onClick={() => goUp('')}>‹</button>
        <span className="mark">{NATION_MARKS[leader]}</span>
        <div>
          <h1>{campaignName(campaign, content)}</h1>
          <p>{won === battles.length ? 'Every battle won' : `${won} of ${battles.length} battles won`}</p>
        </div>
      </header>

      <CampaignMap campaign={campaign} progress={progress} chosen={battle} onChoose={({ id }) => swap(`#campaign/${leader}/${id}`)} />

      <section aria-label="Battle">
        <h2>{battle.name}</h2>
        <p className="when">{`${battle.when}${progress[battle.id] ? ` · Won on ${LEVEL_NAMES[progress[battle.id]]}` : ''}`}</p>
        {battle.scene.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        <h3>Rules of this battle</h3>
        <ul className="battle-rules">
          {rulesInWords(battle, content).map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
      </section>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onStart(battle);
        }}
      >
        <DeckPick leader={leader} value={'id' in deck ? deck.id : ''} decks={decks} problems={problems} onPick={(id) => onChoose({ ...choices, decks: { ...choices.decks, [leader]: id } })}>
          <button type="button" onClick={() => open(`#leader/${leader}`)}>Leader and decks</button>
        </DeckPick>
        <LevelPick value={choices.level} onPick={(level) => onChoose({ ...choices, level })} />
        {carryOn && (
          <button type="button" className="primary" onClick={onContinue}>
            Carry on this battle
            <small>{describeSaved(saved)}</small>
          </button>
        )}
        <button type="submit" className={carryOn ? '' : 'primary'} disabled={problems.length > 0} aria-describedby={problems.length > 0 ? 'deck-problems' : undefined}>
          {carryOn ? 'Start it again' : 'Start battle'}
          {saved && <small>Gives up the battle in progress</small>}
        </button>
      </form>

      {progress[battle.id] && <History battle={battle} />}

      <div className="actions">
        <CopyText label="Copy progress" name="Progress code" text={() => progressText(progress)} />
        <button type="button" onClick={() => setPasting(true)}>Load progress</button>
      </div>
      {pasting && (
        <PasteCode
          title="Load progress"
          hint="Paste the code from your other device here. Battles you have won on this one stay won."
          action="Load it"
          onClose={() => setPasting(false)}
          onRead={(text) => {
            const read = readProgress(text);
            if ('problem' in read) return read.problem;
            onProgress(read.progress);
            setPasting(false);
          }}
        />
      )}
    </main>
  );
}
