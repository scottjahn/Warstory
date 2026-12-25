import { useEffect, useState, useSyncExternalStore } from 'react';
import { content, starterDecks } from '../content';
import { campaigns, enemySetup, findBattle, type Campaign, type CampaignBattle } from '../content/campaigns';
import type { Level } from '../ai/planner';
import { deckProblems } from '../engine';
import { newBattle, openBattle, type Battle, type BattleOptions } from '../game/battle';
import { chosenDeck, deckBox, type SavedDeck } from '../game/decks';
import { readCode } from '../game/online/protocol';
import { loadSeat } from '../game/online/seat';
import { opponentAt } from '../game/opponent';
import { addProgress, loadProgress, nextBattle } from '../game/progress';
import { hasLearned } from '../game/tutorial';
import { browserStorage, clearBattle, hasChosen, loadBattle, leading, loadChoices, saveChoices, type Choices, type SavedBattle } from '../game/saves';
import { goUp, open, swap, useAddress } from './address';
import { BattleScreen } from './battle/BattleScreen';
import { boardTiming } from './battle/currentBoard';
import { Bench } from './Bench';
import { CampaignPage } from './campaign/CampaignPage';
import { CampaignsPage } from './campaign/CampaignsPage';
import { Learn } from './Learn';
import { DeckEditor } from './decks/DeckEditor';
import { LeaderPage } from './decks/LeaderPage';
import { Menu } from './Menu';
import { OnlinePage } from './online/OnlinePage';
import { useArrival } from './useArrival';

interface Props {
  /** Tests play at once and with a known seed. */
  pace?: BattleOptions['pace'];
  seed?: () => number;
}

const anySeed = () => Math.floor(Math.random() * 2 ** 31);

/** Goes to the screen in the address, or to the main menu when it names nothing there is. */
export function App({ pace = 'normal', seed = anySeed }: Props) {
  const address = useAddress();
  const [storage] = useState(browserStorage);
  const [box] = useState(() => deckBox(storage));
  const { decks, kept } = useSyncExternalStore(box.subscribe, box.getSnapshot);
  const [, setLoaded] = useState(0);
  const [screen, leader, id] = address.slice(1).split('/');
  useEffect(() => {
    document.documentElement.scrollTop = 0;
  }, [screen, leader]);
  useArrival(screen, leader);

  if (screen === 'bench') return <Bench pace={pace} />;
  if (screen === 'learn') return <Learn pace={pace} />;
  // In the address of an invitation the code stands where a leader does for the other screens.
  if (screen === 'online' || screen === 'join') return <OnlinePage code={screen === 'join' ? readCode(leader ?? '') : null} pace={pace} decks={decks} />;
  const campaign = screen === 'campaign' ? campaigns.find((c) => c.leader === leader) : undefined;
  if (screen === 'campaign' && !campaign) return <CampaignsPage progress={loadProgress(storage)} onProgress={(won) => { addProgress(won, storage); setLoaded((n) => n + 1); }} />;
  // A key of its own, so that the device's Back button leaves a battle that was begun on the map.
  if (!['leader', 'deck'].includes(screen) || !content.leaders[leader]) return <Game key={campaign?.leader ?? ''} campaign={campaign} place={id} pace={pace} seed={seed} decks={decks} />;
  const deck = screen === 'deck' && decks.find((d) => d.id === id && d.leader === leader);
  if (deck) {
    return (
      <DeckEditor
        key={id}
        deck={deck}
        kept={kept}
        onChange={(part) => box.change(id, part)}
        onDelete={() => {
          goUp(`#leader/${leader}`);
          box.remove(id);
        }}
        onPlay={() => {
          const choices = loadChoices(content, storage);
          saveChoices({ ...leading(choices, leader), decks: { ...choices.decks, [leader]: id } }, storage);
          open('');
        }}
      />
    );
  }
  // Also where a deck was that has since been deleted.
  return <LeaderPage key={leader} leader={leader} decks={decks} box={box} />;
}

/** The main menu or a campaign's map, and the battles begun there. */
function Game({ campaign, place, pace, seed, decks }: Required<Props> & { campaign: Campaign | undefined; place: string | undefined; decks: SavedDeck[] }) {
  const storage = browserStorage();
  const options = (level: Level): BattleOptions => ({ content, opponent: opponentAt(level), storage, pace, timing: boardTiming });
  const [choices, setChoices] = useState(() => loadChoices(content, storage));
  const [battle, setBattle] = useState<{ id: number; battle: Battle } | null>(null);
  // Leaving in any way, such as the device's Back button, stops the battle. It is saved, so it can be carried on.
  useEffect(() => () => battle?.battle.leave(), [battle]);
  useArrival(battle?.id);

  const show = (next: Battle) => setBattle({ id: (battle?.id ?? 0) + 1, battle: next });
  function choose(next: Choices): void {
    setChoices(next);
    saveChoices(next, storage);
  }
  /** Begins a battle from the menu, or one of a campaign. */
  function start(story?: { campaign: Campaign; battle: CampaignBattle }): void {
    const { opponent, level } = choices;
    const you = story?.campaign.leader ?? choices.you;
    const players: Parameters<typeof newBattle>[0]['players'] = [
      { leader: you, deck: chosenDeck(you, choices.decks[you], decks).cards },
      story ? enemySetup(story.battle) : { leader: opponent, deck: starterDecks[opponent].cards },
    ];
    // Back to the menu, which says what is wrong with the deck.
    if (deckProblems(players[0].deck, you, content).length > 0) return setBattle(null);
    clearBattle(storage);
    saveChoices(choices, storage);
    show(newBattle({ seed: seed(), players, human: 0, level, ...(story ? { campaign: { id: story.battle.id, rules: story.battle.rules } } : {}) }, options(level)));
  }
  function carryOn(saved: SavedBattle): void {
    const [you, opponent] = [saved.human, saved.human === 0 ? 1 : 0].map((seat) => saved.state.players[seat].leader);
    // Who fights in a campaign is not a choice to be offered again.
    choose({ ...choices, ...(saved.campaign ? {} : { you, opponent }), level: saved.level });
    show(openBattle(saved, options(saved.level)));
  }

  if (battle) {
    const story = findBattle(battle.battle.campaign);
    const leave = () => {
      setBattle(null);
      if (!story) return;
      // On to the next battle after a victory, or back to this one. It may have been carried on from the main menu.
      const won = battle.battle.getSnapshot().view.result?.winner === 0;
      (campaign ? swap : open)(`#campaign/${story.campaign.leader}${won ? '' : `/${story.battle.id}`}`);
    };
    return <BattleScreen key={battle.id} battle={battle.battle} story={story && { ...story, next: () => nextBattle(story.campaign, loadProgress(storage)) }} onAgain={() => start(story)} onLeave={leave} />;
  }
  const saved = loadBattle(content, storage);
  const progress = loadProgress(storage);
  if (campaign) {
    return (
      <CampaignPage
        campaign={campaign}
        picked={place}
        progress={progress}
        saved={saved}
        choices={choices}
        decks={decks}
        onChoose={choose}
        onStart={(chosen) => start({ campaign, battle: chosen })}
        onContinue={() => saved && carryOn(saved)}
      />
    );
  }
  return (
    <Menu
      saved={saved}
      seated={loadSeat(storage) !== null}
      choices={choices}
      decks={decks}
      progress={progress}
      learned={hasLearned(storage) || hasChosen(storage)}
      onChoose={choose}
      onStart={() => start()}
      onContinue={() => saved && carryOn(saved)}
    />
  );
}
