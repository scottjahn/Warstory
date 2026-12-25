# Warstory: working rules

Read `DESIGN.md` for the rules of the game, `ARCHITECTURE.md` for the structure and `MILESTONES.md` for what to build
next. Scott's notes from testing go in `TODO.md`.

## Rules

- **The engine is pure and deterministic.** `src/engine/` imports nothing from outside itself and never reads a clock or
  `Math.random`. All chance goes through `rng.ts`, whose state lives in `GameState.rng`. `tests/purity.test.ts` checks.
- **State is plain JSON,** and `apply` never changes the state it is given. Functions in `play.ts` do change theirs;
  only `game.ts` calls them, with a copy. That copy is written out by hand in `copy.ts` for speed, so a new list or object
  in the state has to be added there.
- **Commands are the only way to change a game,** for screens, computer players and the server alike.
- **Legality is judged on a `PlayerView`.** `validate` and `legalCommands` never see the full state, so a refusal cannot
  give away a hidden card. The two are built from the same helpers, and a test checks by brute force that they agree.
- **Hidden information leaves only through `viewFor` and `eventsFor`.** Anything new in the state or the events that a
  player should not see must be left out there, and the scramble test in `tests/randomPlay.test.ts` must cover it.
- **Every change to a unit or leader makes an event.** Animations, the log and online play depend on it.
- **Cards are data.** A card is JSON in `src/content/cards.json`, built from the effects in `types.ts`. A new kind of
  effect needs a rule test; a new card needs a test that it does what its text says. Keep `CARDS.md` in step.
- **A new fine-print rule in `DESIGN.md`** needs a test in `tests/keywords.test.ts`, and a case in `BENCH_CASES` if it is easy
  to get wrong.
- **A save from an older version must still load.** Fill in new state fields in `saves.ts`; a battle may be waiting on a
  tablet that updates itself. The same goes for saved decks.
- **A new card needs a picture and a note.** The picture: `npm run art -- <id>`, for an operation with a scene of its own in
  `art/pictures.ts`; look at it before keeping it. The note in `notes.json` is a sentence or two, and every fact in it is in its source.
- **A new card, leader or battle goes at the end of its list in `src/content/codeNumbers.json`.** Never move or remove one there:
  codes that people have sent each other depend on the places in those lists.
- **A campaign battle is data** in `src/content/campaigns.json`. It needs a source for every fact in its scene and note, its id at
  the end of `battles` in `codeNumbers.json`, a line in `CAMPAIGN.md`, and `npm run campaign` has to meet the target. A new kind
  of rule goes into `SideRules`, `rulesInWords`, `checkCampaigns.ts` and `check.ts`, with a test in `tests/campaign.test.ts`.
- **A new leader** also needs a biography with sources, a starter deck, a mark in `icons.tsx`, a colour in `styles.css` and
  `battle.css`, a table in `tables.css`, a bust in `art/leaders.ts`, and `npm run learn`. `tests/decks.test.ts` checks that none is missing.
- **Rule tests use `tests/fixture.ts`,** so balance changes to real cards never break them.
- **`src/runner/check.ts` works out the rules for itself** instead of asking the engine. Extend it with each new rule.
- **Following a step's events from the old view must give the new view.** `applyEvent` in `src/game/playback.ts` does
  this for the animations, so a new event needs a case there. `tests/battle.test.ts` checks it.
- **The screens do no rules maths.** They ask `legalCommands`, `validate`, `preview` and `unitStats`.
- **The battle screen never scrolls and must fit 360 x 560** with 6 units a side and 8 cards in hand, each at least 44
  pixels from the next. Check that size, a phone on its side, a tablet and a desktop after changing it.
- **Models never decide anything.** `src/ui/battle/models/` shows the units and events it is given at the places the page has
  for them. The flat board has to keep working without it, and nothing outside that folder may import three.js: it is
  fetched only when wanted. A frame's length with models is in `src/game/staging.ts`.
- **A new unit needs a model** in `soldiers.ts`, `vehicles.ts`, `aircraft.ts` or `ships.ts` and, if its type's attack does not suit it,
  a style in `staging.ts`. **A new operation or leader needs a scene:** its time in `SCENES` in `staging.ts` and its show in `SHOWS` in
  `scenes.ts`. Add either to `showcases` in `bench.ts`. Tests check that none is missing and that each leaves nothing behind.
- **A new way to attack or a new scene needs a sound** in `src/ui/sound/cues.ts`. Sounds are recipes in `recipes.ts`, never files.
- **The tutorial's deal and script are fixed** in `src/game/tutorial.ts`. After a change to a card in it, or to the rules, its tests say
  whether the lessons can still be played.
- **Interface tests get the flat board** from `tests/setupBoard.ts`; `tests/ui/board.test.ts` runs the board of models with a
  stand-in for the graphics card.
- **The computer player counts steps, never time,** so it plays the same on every device and in every test.
- **Interface tests find things by accessible name,** so every button needs one that says what it does right now.
- **Everything works without a pointer.** A new group of buttons on the battle screen has to be added to `GROUPS` in `useKeys.ts`, and
  what happens has to be a line in the log, because that is what a screen reader says. Text needs a contrast of 4.5 to 1.
- **The server believes nothing a browser says.** `readClientMessage` in `protocol.ts` copies out the fields it knows, so a new
  field has to be added there. What goes out is made only from `viewFor` and `eventsFor`.
- **A match is on disk before anyone is told of a move,** so the server can stop at any moment and lose nothing.
- **A new screen state for online play** must fit the sizes above too: no connection, the other player away, a missed turn.
- **Units are cleared away in `settle`,** after a whole effect or attack, never in the middle of one.
- **Never put a real host name in the repository;** it is public.

## Commands

- `npm test`: all tests, a few seconds
- `npm run headless -- --seed 1 --leaders churchill,rommel`: one random game as a readable log
- `npm run soak -- --games 10000`: random games with every step checked, on half the machine's cores (about 25 seconds)
- `npm run headless -- --replay TODO.md`: plays a game again from "Copy this game" text pasted into any file. Only works on
  the version it was played on
- `npm run balance -- --games 2000`: computer against computer, as a report against the targets in `DESIGN.md` section 8.
  `--set rules.startingLife=25` tries a change without editing a file; `--players hard,normal` compares two levels;
  `--mirrors` plays every leader against the same leader, to see what going first is worth. The targets have to be met with
  `--players normal` and with `--players hard`: decks tuned on one alone were not fair on the other
- After a change to a starter deck, run `npm run campaign` too: you play the battles with those decks
- `npm run campaign -- --games 1000 --levels normal`: how often the enemy wins each campaign battle. `--battles dunkirk,tobruk`
  picks some, and `npm run headless -- --battle dunkirk --players normal,hard` prints one
- `npm run learn`: works out `src/ai/weights.json` again from self-played games. Run it, twice over, after cards or rules
  change much
- `npm run server` beside `npm run dev`: online play while developing. `npm run build && npm run build:server && npm run serve`
  is what the container runs
- `npm run crowd -- --server localhost:8080 --games 50`: that many games at once against a running server of the same version
- `npm run art`: draws the pictures of all cards and leaders again; `npm run art -- t-34 leader-zhukov` draws only those. It needs
  Chrome or Edge, and `BROWSER` can say where
- `npm run dev`, `npm run build`, `npm run typecheck`

## Layout

- `src/engine/`: `types.ts` all shapes, `legal.ts` what is allowed, `play.ts` what happens, `view.ts` what each player
  sees, `preview.ts` what a command would do, `game.ts` the way in
- `src/content/`: leaders, biographies, cards, notes on the cards, starter decks, keywords, campaigns and rule numbers; `check.ts` and
  `checkCampaigns.ts` find mistakes in them
- `src/ai/`: computer players. `planner.ts` plans a whole turn (Easy, Normal, Hard), `judge.ts` says how good a position is
  with the learned numbers in `weights.json`, `simplePlayer.ts` is the milestone 2 player, kept to measure against
- `src/game/`: client logic with no React. `battle.ts` one battle as the screen sees it, `playback.ts` events into
  animation frames, `stage.ts` shows them one after another, `saves.ts` the battle kept in the browser, `decks.ts` the player's own decks, `deckCode.ts` a deck as a
  short code, `progress.ts` which campaign battles were won, `log.ts` the battle log, `record.ts` a game as text and
  back, `opponent.ts` the computer player in its web worker,
  `bench.ts` the test bench and its odd cases, `board.ts` the chosen board, `staging.ts` how long models take, `tutorial.ts` the first battle and its lessons, `settings.ts` volumes,
  vibration and motion. `online/`: `protocol.ts` every message, `session.ts` the connection and the seat,
  `onlineBattle.ts` a battle on a server with the same face as `battle.ts`
- `src/server/`: `match.ts` two seats and a game, `lobby.ts` rooms, keys and the clock, `store.ts` matches on disk, `app.ts`
  pages and sockets, `main.ts` the settings. `server/` has the Dockerfile and the hosting notes
- `src/runner/`: headless games, the balance report, learning and the crowd
- `src/ui/`: React screens; `battle/` is the battle screen, `battle/models/` the units in 3D (`board.ts` the canvas and arrivals, `attacks.ts`, `scenes.ts`,
  `effects.ts` smoke and sparks, `props.ts` things that only come by), `battle/useKeys.ts` the arrow keys, `battle/Pointer.tsx` the ring of the tutorial, `battle/tables.css` each leader's table,
  `sound/` recipes, music and what is heard when, `decks/` the leader screen and deck builder, `campaign/` the overview of
  all six wars, the maps and their coasts, `online/` making and joining games and the phrases, `Learn.tsx` the tutorial's screen, `SettingsDialog.tsx`, `Portrait.tsx`, `Sources.tsx`, `useArrival.ts`
  where a new screen begins, `Picks.tsx` choosing a leader and deck, `address.ts` which
  screen is open, `Bench.tsx` the test bench (`#bench`), `install.ts` installing
  and updating
- `art/`: draws `public/art/` from the 3D models. `pictures.ts` what is on each picture, `things.ts` props, `leaders.ts` busts, `studio.ts`
  the page that draws, `make.ts` the command
- `pwa/`: the service worker, the build step that lists the files for it, and `rulesPrint.ts`, the fingerprint a page and a
  server must share. Check changes with `npm run build` and
  `npm run preview`; the dev server does not use it
- Raise `version` in `package.json` with each milestone; the main menu shows it
