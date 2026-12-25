# Warstory: milestones

Status: agreed 21 December 2026. Each milestone ends with something you can run and judge. Sizes are relative to each other:
S, M, L.

| # | Milestone | You get | Size |
| --- | --- | --- | --- |
| 0 | Project setup | An empty Warstory page live on your phone | S |
| 1 | Rules engine | Whole games played by the computer, printed as a readable log | M |
| 2 | **First playable** | Churchill against Rommel on your phone, with simple cards | M |
| 3 | Full card rules | Every keyword, and both leaders' real decks | M |
| 4 | A real opponent | Three difficulty levels, and the first balance report | M |
| 5 | Deck builder | Build decks, keep them and share them | M |
| 6 | **Online play (MVP)** | Play a friend through your server | L |
| 7 | All six leaders | The full 92-card set, balanced | L |
| 8 | WW2 campaign | Solo battles from each leader's war | L |
| 9 | Units in 3D | Models on the board, aircraft that fly in and bomb | L |
| 10 | Polish and release | Art, sound, tutorial, history check | M |

**Why this order.** You play on a phone as early as possible, because fun is the biggest unknown. Online comes before the
other four leaders because hidden information shapes the engine, and it is easier to get right with a small card set.
Milestones 7 and 8 can swap if you would rather have the campaign sooner. Milestone 9 changes only what the battle looks
like, so it can move up to any point after milestone 3.

## How each milestone runs

1. I propose the details and you agree them.
2. I build it with its tests, and check it in a phone-sized browser.
3. You follow the "You test" steps on your own devices.
4. Your notes go into `TODO.md` and are fixed or scheduled before the next milestone starts.

---

## 0. Project setup

*Built 21 December 2026. The page is live.*

**Build**
- Vite, React, TypeScript and Vitest, laid out as in `ARCHITECTURE.md`
- `CLAUDE.md` with the working rules, `TODO.md` for your notes
- GitHub Actions: tests, then publish to GitHub Pages
- A test that fails if `src/engine/` imports anything from outside itself

**You test**
1. Once: in the GitHub repository, set Settings > Pages > Source to "GitHub Actions".
2. Open the Pages address on your phone. You see the Warstory title page.

**Done when** a push to `main` updates the live page by itself, and a failing test stops it.

## 1. Rules engine

*Built 21 December 2026.*

**Build**
- Setup, opening card swap, going second, turns, Supply, drawing, Attrition, hand and board limits
- Units, attacks, damage, destruction, winning, draws, conceding
- Keywords **Blitz** and **Guard**; **Deploy** effects
- Actions `damage`, `restore`, `draw`, `buff`, `giveKeyword`, `gainSupply`
- Churchill's and Rommel's Directives
- The 15 simplest cards, two of each, as both players' deck
- `viewFor` and `eventsFor`, so secrecy is there from the start
- A headless runner, with a player that picks random legal actions

**You test**
1. Run `npm test`. Everything passes.
2. Run `npm run headless -- --seed 1`. Read the log and check that it follows the rules as you meant them.
3. Run it again. The game is identical. Change the seed, and it is different.

**Done when** 10,000 random games finish with no error and no illegal state (`npm run soak`), and the secrecy tests pass.

**Not yet** a screen, or an opponent that tries to win.

## 2. First playable

*Built 21 December 2026. Play tested 22 December: "Overall it's good."*

**Build**
- The battle screen from `DESIGN.md` section 7, portrait first, then tablet and desktop
- Tap and drag to play and attack, lit-up targets, the result shown before you commit
- Card close-up, battle log, coin flip, opening swap, result screen with "Play again"
- Simple animations driven by events: deploy, attack, damage, destroyed
- Skirmish against the simple computer player
- A battle survives closing the browser

**Added after play testing** (22 December 2026)
- An attack on a leader can be dropped anywhere on their bar
- Toughness is red and Strength is green
- Moved here from milestone 5: icons, install, offline play, and "New version ready" on the main menu

**You test**
1. On your phone, play three games as each leader using one thumb.
2. Close the browser during a battle, open it again, and carry on.
3. Play one game on a desktop.
4. Install it on a tablet, switch on airplane mode, and play a whole game.

**What to judge:** Does it feel good to play? Can you read the cards? Is 6 units a side right? Do games run too long at
30 life? Is the computer's turn shown too fast or too slowly?

**Measured so far:** when the simple computer player plays itself, a game lasts about 19 turns each, roughly double the
target of 7 to 10. These 15 cards include no big units, so milestone 3 should shorten that by itself.

**Done when** a whole game can be played at 360 pixels wide without zooming, scrolling or a mis-tap, and an automated
test plays one through the real interface.

**Not yet** a clever opponent, or art.

## 3. Full card rules

**Build**
- The other keywords: Ambush, Bombard, Overrun, Armor, Dug In, Concealed, Last Stand, Suppressed
- The remaining actions, end-of-turn effects, always-on effects and conditions, for the cards in this milestone
- All 28 common cards, and Churchill's and Rommel's 10 each (48 cards)
- Card content read from data, with the content checker
- Icons and tap-to-explain for every keyword
- Both starter decks
- The test bench: ready-made odd cases, any board you like, and every card on one page

**You test**
1. Play both starter decks against the computer.
2. Open the test bench (the link at the bottom of the main menu), put any cards on the board, and try the odd cases from "Fine print".
3. Read ten cards at random. Each does exactly what it says.

**What to judge:** Do Churchill and Rommel feel different? Is any card confusing?

**Measured so far:** when the simple computer player plays itself with the starter decks, a game lasts about 11 to 12
turns each, down from 19. The target is 7 to 10. Churchill wins about 60% of these games and going first wins about 54%.
Milestone 4 tunes both, once there is a computer player good enough to judge by.

**Done when** each of the 48 cards has a test, every fine print rule has a test, and 10,000 random games with these decks
finish cleanly.

## 4. A real opponent

**Build**
- The turn-planning computer player, with Easy, Normal and Hard
- Weights per leader; runs in a web worker
- `npm run balance`: thousands of games across all processor cores, reporting win rates, going first, game length and
  how each card performs
- First tuning of life, card costs and the Reserve Crate
- "Copy this game" on the result screen and in the battle log, and a replay of a copied game

**You test**
1. Play each difficulty. Easy should lose to a beginner, and Hard should beat you some of the time.
2. Watch for silly moves. Use "Copy this game" on the result screen and paste it into `TODO.md`.
3. Read the balance report with me and agree the changes.

**Done when** Normal beats the milestone 2 player at least 80% of the time, Hard beats Normal at least 60% of the time,
no move takes more than 1 second on your phone, and Churchill against Rommel is between 45/55 and 55/45.

**Measured** (22 December 2026, details in `BALANCE.md`): Hard beats Normal 65%. Churchill against Rommel is 49/51. The
slowest move took 0.7 seconds in a browser slowed down 6 times. **Not reached:** Normal beats the milestone 2 player 55%
and not 80%. Even the strongest player tried got only about 70%, because the cards drawn decide the rest. Starting life came
down from 30 to 25 and the 88 mm Gun from 4/3 to 4/2. Games are still a little long (12 turns each), and going first wins 54%.

## 5. Deck builder

*Built 22 December 2026.*

**Build**
- Leader screen with biography and Directive
- Deck builder: filter by cost, type and text; card counts; cost curve; clear reasons when a deck is not legal
- Several saved decks per leader; deck codes to copy and paste
- The device's Back button goes back a screen

**You test**
1. On the main menu tap "Leader and decks", then "Build a new deck", or open the starter deck and tap "Change a copy".
   Build a deck on your phone in under five minutes, tap "Play with this deck", and win with it.
2. Tap "Copy deck code", send it to another device, and load it there with "Load a deck code".
3. Read both biographies. Is the tone right for the people you will show the game to?

**Done when** an illegal deck can never start a game, and an installed copy updates itself without losing decks or a
battle in progress.

**Measured** (22 December 2026): five kinds of illegal deck are refused with the reason. In a desktop browser an installed
copy went from version 0.4.1 to 0.5.0 and on to a later one, and the decks and the battle in progress stayed exactly as
they were. A deck code is about 42 letters long.

## 6. Online play (MVP)

*Built 22 December 2026. The container and real phones are still to be tested, by you.*

**Build**
- The server from `ARCHITECTURE.md` sections 5 and 6: rooms, invite links, turn timer, reconnecting, saved matches,
  rematch, quick match
- Online session in the browser with the same battle screen, plus connection and opponent status
- Dockerfile, GitHub Action to publish the image, hosting notes for Caddy

**You test**
1. Add the service to your compose file and Caddyfile (`server/README.md`), and open its address.
2. Tap "Play online", then "Make a game", and send yourself the link. Play a full game: phone on mobile data against a
   computer on Wi-Fi. Then ask for a rematch.
3. Lock the phone for 30 seconds during a turn, then carry on.
4. Restart the container during a game. The game carries on.
5. Let the timer run out twice. That player loses.

**Done when** all five work, and automated tests show that nothing sent to a player reveals hidden cards, altered or
repeated messages change nothing, and 50 games can run at once on your server.

**Measured** (22 December 2026), with the built server and desktop browsers, not in the container: 50 games at once, 5,400
moves, half answered within 3 ms and the slowest in 12 ms, using 59 MB. A page frozen for 30 seconds was back in play 0.7
seconds after waking. A game went on after the server was restarted, and after it was updated to a version with a changed
card. Of 56 mistakes planted in the online code, the tests catch all 56.

**This is the MVP:** two complete leaders, a real opponent, deck building, and online play.

## 7. All six leaders

*Built 23 December 2026.*

**Build**
- Roosevelt, Zhukov, Yamamoto and Mannerheim: Directives and 10 cards each
- The last actions they need: `discountHand` and `discountNext`, `raiseMaxSupply`, Strength lost until your next turn, and
  units that add to a Directive's damage
- Starter decks and computer weights for each
- Balance across all 15 pairings and 6 mirror matches

Leaders are added one at a time, in that order, and each is playable as soon as it is done.

**You test**
1. Play each new leader's starter deck twice: once as them, once against them.
2. Tell me in a sentence what each leader is about. If it does not match the "Style" column in `DESIGN.md`, we change
   the cards.

**Done when** 1,000 games per pairing meet every target in `DESIGN.md` section 8.

**Measured** (23 December 2026, details in `BALANCE.md`), in 15,000 games of the Hard computer player against itself:
every leader wins 47% to 53%, the most one-sided pairing is Yamamoto against Mannerheim at 59/41, going first wins 49%,
the middle game lasts 10 turns each, and 0.2% of games reach Attrition. This took 22 life and not 25, another Reserve
Crate, two stronger cards for Mannerheim and new starter decks for everyone. Of 46 mistakes planted in the new rules,
the tests catch all 44 that change anything. An installed copy went from version 0.6.0 to 0.7.0 with its deck and its
battle in progress as they were.

## 8. WW2 campaign

*Built 23 December 2026, in two parts: Churchill's five battles first, then the other 25.*

**Build**
- Campaign map, short scenes, and a history note after each battle
- Battle rules as data: starting units, changed Supply or life, other ways to win
- Five battles for each leader, 30 in all, starting with Churchill
- Progress saved on the device; copy it to another as a code

**You test**
1. Play Churchill's five battles. *(The format, described in `CAMPAIGN.md`, was agreed on 23 December 2026.)*
2. Then try the first and last battle of each other leader.

**Done when** every battle can be won, Normal difficulty wins against a starter deck 30% to 60% of the time in test runs,
and every history note has a source.

**Measured for the first part** (23 December 2026, version 0.7.1): Normal wins 36% to 47% of Churchill's battles against his
starter deck, 1,000 games each; Hard wins 50% to 66% and Easy 3% to 17%. In 10,000 random games, a quarter of them campaign
battles, no rule was broken. Of 63 mistakes planted in the new code, the tests catch all 63. An installed copy went from
version 0.7.0 to 0.7.1 with its deck and its battle in progress as they were, and battles were won in it without a
connection.

**Measured for the second part** (23 December 2026, version 0.8.0): Normal wins 33% to 58% of the other 25 battles against the
leader's starter deck, 1,000 games each; Hard wins 43% to 78% and Easy 2% to 29%, 240 games each. In 10,000 random games no
rule was broken, and each of the 30 battles was copied and played again to the same end. Of 21 mistakes planted in the new code,
the tests catch all 21. Every number and date in the scenes and notes was looked up in its source. The overview and all six maps
fit 360 x 560, a phone on its side, a tablet and a desktop. An installed copy went from version 0.7.1 to 0.8.0 with its deck,
its campaign battle in progress and its progress as they were, and a progress code from 0.7.1 still loads.

**Balanced again before publishing** (24 December 2026, still version 0.8.0): the starter decks had been tuned with the Hard
computer player alone, and on Normal Yamamoto won only 40% against Roosevelt. 11 cards were swapped, and now every target is met
on both levels, in 30,000 games on Normal and 15,000 on Hard. That made Khalkhin Gol and Tali-Ihantala too easy, so their
enemies and the one at Suomussalmi are a little stronger. With the new decks Normal wins 32% to 59% of the 30 battles, Hard 37% to
80% and Easy 1% to 27% (`BALANCE.md`, `CAMPAIGN.md`).

## 9. Units in 3D

*Asked for by the play testers, 22 December 2026.*

**Build**
- A unit becomes a 3D model on the board when it is deployed. Its Strength, Toughness and keywords stay readable beside it
- Its original card appears when the mouse rests on it, or when it is held on a touch screen
- Attacks to suit the unit: tanks and guns fire, aircraft dive, ships fire broadsides, infantry charge
- Operations and Directives happen on the board: for Air Strike an aircraft flies in and drops its bomb, for Artillery
  Barrage shells land along the enemy row
- Hits, destroyed units, repairs and new keywords in the same style
- One model for each unit type first, then its own for each famous unit (Tiger I, Spitfire, HMS Warspite). Frontline1944
  already has tanks, aircraft, ships and soldiers to start from
- The flat board stays, for slow devices and for people who turn motion off

**You test**
1. Play three games on the tablet and one on the oldest phone you have.
2. Hand it to the play testers again.

**Decided 24 December 2026:** the Poster look, out of three samples on a real board: each side in its leader's colour, with ink
lines, like the cards.

*Built 24 December 2026 (0.9.0), and waiting for your tests:*
- Every unit in the game has a model of its own, and all 29 operations and six Directives are acted out on the board
- 15 ways to attack, from a rifle squad's charge to rockets, torpedoes, dive bombers and aircraft from a carrier's deck
- Units arrive in their own way. Deploy effects, end-of-turn effects and Last Stands are fired by the unit they belong to
- Plates go up for Guard, sandbags drop for Dug In, a Concealed unit turns to glass, and repairs give off sparks
- Units in 3D are the standard. "Show flat cards" in the main menu and in the battle log menu brings the flat board back, and
  people who turn motion off always have it
- The test bench has a battle for each leader under "Units in 3D". Together they show every card

*Measured:* the 3D part is 0.67 MB (0.18 MB to download) and works offline. On a computer slowed to a sixth of its processor
speed it held 50 pictures a second or more with 12 units, but only a real phone can say how it does there. A device that
falls behind draws fewer pixels, then no shadows, then no ink lines.

**Done when** every card in the game has its own attack or effect, a battle holds 30 pictures a second on your phone with
12 units in play, the numbers can still be read at 360 pixels wide, and the 3D part is under 2 MB and works offline.

## 10. Polish and release

**Build**
- A playable tutorial of about five minutes
- Card art in one style, leader portraits, table design per leader (the 3D models can be the source for the card art)
- Sound, music, volume and mute; phone vibration where supported
- Fixed phrases online, instead of chat
- Accessibility pass, including reduced motion and screen readers
- Source check on every name, biography and note

**You test**
1. Hand it to someone who has never seen it. They finish a game without your help.
2. Try it on the oldest phone you can find.

*Built 24 December 2026 (0.10.0), and waiting for your tests. It becomes 1.0.0 once they are passed:*
- **Tutorial:** "Learn to play" in the main menu is a real battle with a chosen deal. Each lesson lets you make only the move it is
  about, and then you finish the battle on your own
- **Pictures:** all 95 cards and the six leaders, drawn by the game's own 3D models with `npm run art`. Each leader's side of
  the table has its own colours and pattern
- **Sound:** every attack, operation and Directive, two pieces of music, and a settings box with volumes, vibration, 3D and
  motion. All of it is made by the program, so there are no files to load and no licences to check
- **Online:** eight fixed phrases, and a button that mutes the other player
- **Accessibility:** a whole battle can be played with a keyboard, and a screen reader says what happens. Text meets a contrast of
  4.5 to 1. All pages work down to 280 pixels wide, which is also a phone with everything enlarged
- **History:** every card has a short note, shown when you look at it closely. Every note, biography and battle names its
  sources, and the tests fail if one is missing

*Measured:* the first load is 0.22 MB, and 1.5 MB with everything the installed game keeps, before 1.2 MB of pictures. 10,000
random games broke no rule. The rules, cards and decks are the same as in 0.9.0, so the balance is too.

**Done when** a new player can start alone, the first load is under 2 MB before art, and no card or note is unchecked.

---

## Later

Not planned in detail, in rough order of value:

- Turn-a-day online games with notifications, as in Accord
- More cards per leader (10 to 15), then leaders from the bench
- Watching a friend's game, and replays
- Draft mode: build a deck from random picks, then play it
- The Cold War Story, and games between eras

## When decisions become expensive to change

The numbers refer to `DESIGN.md` section 2.

| Decide before | Decisions |
| --- | --- |
| Milestone 1 | 1 to 4 (names, because they end up in the code), 8 (Guard) |
| Milestone 3 | 5 and 6 only if you want to replace Churchill or Rommel |
| Milestone 6 | 11 (live or turn-a-day) |
| Milestone 7 | 5 and 6 (the other four leaders) |
| Any time | 7, 9, 10 (rule numbers in a data file), 12 |
