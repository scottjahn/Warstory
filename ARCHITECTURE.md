# Warstory: architecture

Status: agreed 21 December 2026. Read [`DESIGN.md`](DESIGN.md) first.

## 1. Approach

Warstory reuses what already works in your other two games:

| From | What Warstory takes |
| --- | --- |
| **Accord** | TypeScript, Vite, React and Vitest. A pure, seeded rules engine that the screens, the computer player, the test runner and the server all share. Players sent only what they may see. Seats held by a private key, with no accounts. Matches saved to disk. |
| **Frontline1944** | Live play over WebSockets (`/ws`, using the `ws` package). A PWA that works offline. |
| **Both** | One container serving pages and server on port 8080, built by GitHub Actions, published to GHCR, run behind your Caddy. GitHub Pages for the static copy. |

Accord asks the server for news every so often, which suits long turns. A card game needs the opponent's move on screen
at once, so this part follows Frontline1944.

**No PixiJS or canvas.** At most 12 units and 8 cards are on screen, which ordinary page elements with CSS animation
handle well. That also gives sharp text, screen-reader support and simple tests. Milestone 9 adds a 3D layer for the
units and battle effects behind these elements, which keep the numbers, the touch targets and the spoken names.

## 2. The parts

```
                    +-----------------------+
                    |   engine (pure TS)    |   state + command -> new state + events
                    +-----------------------+
                     ^     ^      ^      ^
                     |     |      |      |
                  screens  AI   runner  server
                 (React)       (Node)   (Node + ws)
```

| Folder | Contents | May import |
| --- | --- | --- |
| `src/engine/` | Rules, seeded random numbers, what each player may see | nothing outside itself |
| `src/content/` | Leaders, biographies, cards, keywords, starter decks, campaigns and rule numbers, with checkers | `engine` types |
| `src/ai/` | Computer players | `engine` |
| `src/game/` | Battles on this device, saved decks, autosave, the battle log. `online/` is the browser's side of online play. No React | `engine`, `content`, `ai` |
| `src/ui/` | React screens and styles | `engine`, `content`, `ai`, `game` |
| `src/server/` | Rooms, the clock, WebSocket, storage, page serving | `engine`, `content`, and from `game` the messages, the battle log and the check of old saves |
| `src/runner/` | Headless games, balance reports and the crowd for a running server | `engine`, `content`, `ai`, `game` |
| `art/` | Draws the pictures on the cards and of the leaders from the 3D models. Runs only when asked, never in the game | `content`, and from `ui` the models |
| `pwa/` | Service worker, the build step that fills it in, and the fingerprint of the rules | nothing |
| `server/` | Dockerfile and hosting notes | |
| `tests/` | All tests | anything |

## 3. The engine

### Shape

```ts
type Seat = 0 | 1;

interface GameState {
  rules: number;             // version of the rules, for old saves and matches
  rng: RngState;             // the only source of chance
  phase: 'swap' | 'main' | 'over';
  turn: number;              // counts each player's turn separately
  first: Seat;
  active: Seat;
  players: [PlayerState, PlayerState];
  nextUnit: number;
  result: null | { winner: Seat | 'draw'; reason: 'life' | 'concede' | 'timeout' | 'held' };
  special?: BattleRules;     // a campaign battle's own rules, missing in any other game
}

type Command =
  | { type: 'swap'; cards: CardId[] }
  | { type: 'play'; card: CardId; target?: TargetId; slot?: number }
  | { type: 'attack'; unit: UnitId; target: TargetId }
  | { type: 'directive'; target?: TargetId }
  | { type: 'endTurn' }
  | { type: 'concede'; timeout?: true };     // only the server says that time ran out

createGame({ seed, players, special }, content): { state, events }
apply(state, seat, command, content): { state, events } | { error: RuleError }
validate(view, command, content): RuleError | null   // why a button is disabled
legalCommands(view, content): Command[]     // for the AI and for lighting up targets
preview(view, command, content): Outcome | null   // what it would do, shown before you commit; null if not allowed
viewFor(state, seat): PlayerView            // everything this player may see, and nothing else
eventsFor(events, seat): GameEvent[]        // the same, for what just happened
```

### Rules for the code

1. **Pure and deterministic.** No clock, no `Math.random`, no imports from outside. The same seed and commands always
   give the same game.
2. **State is plain JSON.** It can be saved, sent and compared as it is.
3. **Commands are the only way to change a game**, for people, the computer and the server alike.
4. **Legality is judged on the view**, never on the full state, so a refusal cannot give away anything hidden.
5. **Events tell the whole story.** Every change produces an event (`unitDeployed`, `damaged`, `unitDestroyed`,
   `cardDrawn`...). Following a step's events from the old view gives exactly the new view, and a test checks this.
   Animations, the battle log and online play all run on them.
6. **The screens do no rules maths.** They show what `view`, `legalCommands` and `preview` return.
7. **A preview never knows more than the player.** It runs the command on a game made up from the view, in which every
   hidden card is unknown. Where chance decides, it stops and says so.

### Cards are data

A card is a row of JSON, and its effect is built from a short list of actions. Example:

```json
{
  "id": "stuka", "name": "Stuka", "pool": "rommel", "cost": 4,
  "kind": "unit", "type": "air", "strength": 3, "toughness": 3, "keywords": [],
  "text": "Deploy: Deal 2 damage to an enemy unit.",
  "deploy": { "target": "enemyUnit", "effects": [{ "do": "damage", "amount": 2, "to": "target" }] }
}
```

`target` is what the player chooses, once per card, and `only` narrows it: `{ "type": "tank" }` or `{ "hasAttacked": true }`.
Each effect then says whom it reaches: `"target"`, `"self"`, `"yourLeader"`, everything in a group (`{ "all": "enemyUnit" }`),
the others (`{ "others": "friendlyUnit" }`) or some at random (`{ "random": "enemyUnit", "count": 2 }`). An effect with `if`
happens only when that is true.

An always-on effect (`aura`) is worked out from the row each time a unit's numbers are asked for. Nothing has to be added
or taken away when units come and go.

| Part | Options needed for the first 92 cards |
| --- | --- |
| **Actions** | `damage`, `restore`, `destroy`, `draw`, `deploy`, `buff`, `giveKeyword`, `suppress`, `readyAgain`, `returnToHand`, `discountHand`, `discountNext`, `gainSupply`, `raiseMaxSupply` |
| **When** | played, `deploy`, `lastStand`, `endOfTurn`, always on (`aura`) |
| **Who** | the chosen target, `all`, `random`, itself, a leader; narrowed by side and unit type |
| **How long** | for good, this turn, until your next turn |
| **If** | you have a type in play; an enemy unit was destroyed this turn; the target is a type |

New cards made from these parts need no code. A new part needs a test. The content checker rejects unknown keywords,
missing cards, illegal starter decks, card text that has no matching effect, and effects the text does not mention.

### Battles with rules of their own

A campaign battle is a row in `src/content/campaigns.json`: texts, sources, a place on the map, the enemy's deck, and
`rules`. Those are part of the game's state and of both players' views, so the computer player, previews, saves and copied
games follow them without knowing about campaigns.

```json
"rules": { "first": 1, "sides": [{ "holdsFor": 8, "life": 20 }, { "units": [{ "card": "armored-car" }] }] }
```

`SideRules` in `types.ts` lists what a side can have. The sentences about them on the screen are made by `rulesInWords` from
the same data. `checkCampaigns.ts` rejects unknown rules and cards, illegal decks, missing sources, and buttons that would
be too close together on a phone.

Each campaign says which part of the world its map shows, in degrees. The coasts are drawn by hand in
`src/ui/campaign/coasts.ts`, once for all six maps. Its longitudes go on past 180, so that the Pacific is in one piece.

### Hidden information

The server must never send anything a player should not know, because anyone can read what their browser receives.

- The opponent's hand and both decks are sent as **counts only**.
- The random seed and generator state **never leave the server**. Online games start from 128 random bits, not the
  small whole numbers used elsewhere, or a player could try every seed until one matches their hand.
- **Card ids give nothing away.** Cards in the deck have no id. A card in hand has one that only its owner is told, and a
  unit gets a new public one when it is deployed.
- The computer player receives a `PlayerView` like anyone else, so it cannot cheat by accident.
- Tests change hidden details and confirm the view stays identical.

### From engine to screen

`src/game/battle.ts` holds one battle and is all the screen talks to: `getSnapshot`, `subscribe`, `dispatch`. An online
battle (`src/game/online/onlineBattle.ts`) has the same face, and both show their frames through `src/game/stage.ts`.

1. A command changes the game and saves it at once, so closing the browser at any moment loses nothing.
2. `playback.ts` turns the events into **frames**: a view, what is happening in it, and how long to show it. Things that
   happen together, such as both hits of an attack, share a frame.
3. The screen draws one frame at a time. CSS animates whatever its events mention.
4. The player can act again without waiting for their own animations. The opponent's moves are always shown in full.
   With models on the board the frames last as long as the models need: `src/game/staging.ts` says when each shot arrives.
5. The opponent may answer later instead of at once, so the computer can think in a web worker and online play can use the
   same door. An answer that comes after the player has conceded or left is ignored.

**Models on the board.** `src/ui/battle/models/` draws the units in 3D with three.js, on one canvas between the ground and the
page's own numbers, signs and names. It is a file of its own, loaded when the first battle opens and not at all for the flat
board; the installed game keeps a copy for playing offline.

- **The page decides where everything is.** `board.ts` measures each unit's place on the page and puts the model there, so
  the layout, the touch targets and the spoken names are the same with and without models.
- **It only shows events.** It gets the units and events of a frame and what is still to come of the same step, and never knows
  more than the page does. What is to come tells an aircraft where its bombs will fall. The event `abilityUsed` says which unit
  is behind a Deploy, end-of-turn or Last Stand effect, so that the unit can fire.
- **Attacks and scenes.** `staging.ts` names each unit's way of attacking and says how long every attack, operation and
  Directive takes until it hits; `attacks.ts` and `scenes.ts` act them out in that time.
- **It draws only while something moves.** A resting board costs no battery. When the middle one of 60 pictures takes longer
  than 40 ms, it leaves something out: pixels first, then shadows, then ink lines.
- **Models are code:** `soldiers.ts`, `vehicles.ts`, `aircraft.ts` and `ships.ts` put them together from simple shapes in
  `kit.ts`, so there are no files to load. A unit without a model of its own gets the one for its type. `looks.ts` gives them
  their colours and light.
- **The flat board takes over** when the device cannot draw 3D, takes its graphics memory back, or asks for less motion.

**Pictures.** `npm run art` opens `art/studio.ts` in a browser without a window, sets up the game's own models as
`art/pictures.ts` and `art/leaders.ts` say, and saves `public/art/<card>.webp` and `public/art/leader-<leader>.webp`. The files are kept
in the repository, so building the game needs no browser. They are smaller than 40 KB each and part of the offline copy.

**Sound.** `src/ui/sound/recipes.ts` makes every sound from noise and simple tones, and `music.ts` holds two pieces as notes, so there
are no files to load. `player.ts` works each one out once, after the first tap, since browsers allow no sound before.
`cues.ts` says which sounds belong to a frame and when they are heard, from the same times in `staging.ts` as the models.

**The tutorial** (`src/game/tutorial.ts`) is a battle like any other with the same face as `battle.ts`. It adds a guide: which lesson
is on, and which moves it allows. The screen passes on only those, and `Pointer.tsx` draws a ring around what the lesson is
about. The rules know nothing of it.

**Without a pointer.** Everything that can be done is a button with a name that says what it does now, so Tab, Enter and a screen
reader work by themselves. `useKeys.ts` adds the arrow keys and keeps the focus when what had it goes away. `Announcer` in
`Log.tsx` reads out the battle log line by line as it is shown. `useArrival.ts` moves to the heading of a new screen.

**Copied games.** A battle remembers its seed, both decks and every command. "Copy this game" writes the log for people and
one `Replay:` line from which `npm run headless -- --replay` plays it again exactly, on the same version of the game.

## 4. Computer player

- **Milestone 2:** a simple player that takes the best-looking action, over and over, looking one action past it. Good
  enough to test the screens.
- **Milestone 4:** `src/ai/planner.ts` thinks through its whole turn. After each action it keeps the most promising
  positions and goes on from those, then makes the first move of the best turn it found, and thinks again after it.
- It plays on a made-up game: what it can see is real, and its own next cards stay unknown, so it never plans with them.
  An effect that chance decides is tried with several dice and counted as the average.
- Before settling, it looks separately for any way to win this turn.
- `src/ai/judge.ts` says how good a position is: 25 measures of each side (life, what would be left of it after the next
  attacks, Strength, Toughness, each keyword, cards in hand), each times a weight.
- **The weights are learned.** `npm run learn` plays thousands of games of the computer against itself, notes every turn's
  position, and finds the weights that best tell who went on to win. There is one set per leader in `src/ai/weights.json`,
  and an average one for a leader it has never played.
- **Hard** keeps 16 positions after each action, and tries its best 6 turns against two guessed hands of the opponent.
  **Normal** keeps 3 positions. **Easy** keeps 1, and more often than not does the first useful thing that comes to mind.
- It runs in a web worker, so the screen never freezes, and on the screen's own thread where there is none. It counts
  steps, never time, so it plays the same everywhere. With every slot full, in a browser slowed down 6 times, Hard needs at most
  0.7 seconds for an action; the budget is 1 second.

What was tried and gave nothing: a small neural network as the judge, playing each turn several turns onward, and even
letting it see the opponent's real hand (54% against the same player without). One turn planned well is about as good as
it gets with these cards; the rest is the luck of the draw.

## 5. Online play

### How a game runs

1. A player picks a leader and deck and creates a room, or presses Quick Match.
2. The server returns a six-character code and a **private seat key**, which the browser stores. The page makes the invite link.
3. The second player joins with the code. The server checks both decks, and shuffles and starts once both are connected.
4. Each command goes to the server. The server applies it, saves the match, and sends each player their own events and
   view.
5. After the game either player can ask for a rematch.

### Messages on `/ws`

`src/game/online/protocol.ts` has them all.

| From the browser | From the server |
| --- | --- |
| `hello` (build, seat key if there is one) | `hello`, or `reload` when the server has other rules |
| `create`, `join`, `quickMatch` | `seat` (private key), `room` (code, who is here) |
| | `welcome` (the whole view, the log, time left), when a game begins and after every new connection |
| `command` (game, number, command) | `update` (events, view, time left) to both players |
| `rematch`, `leave` | `room`, `gone` (the seat is no more) |
| `say` (one of the fixed phrases) | `said` to both players; muting happens in the browser |
| `ping` | `pong`; `rejected` (reason); `replaced` (the seat was opened in a newer window) |

- Commands are numbered, so one sent twice after a dropped connection counts once, and one meant for the last game does
  nothing in the next.
- The server answers from `viewFor` and `eventsFor` alone, so nothing hidden can be in a message.
- `build` is a fingerprint of the engine, the cards and the messages (`pwa/rulesPrint.ts`). A change to a screen does not
  part a page from a server; a change to a card does.

`match.ts` holds two seats and a game and knows nothing of time or networks. `lobby.ts` has the rooms, the keys and the clock, and
talks to things it can send messages to, so tests play whole evenings without a network. `app.ts` joins it to real sockets.

### Staying connected

Phones cut connections whenever the screen locks, so this must be routine:

- The browser reconnects by itself with its seat key and receives a full view. There is nothing to catch up on.
- Everything the browser sends gets an answer. Without one for 6 seconds it connects again, whatever the browser believes, and
  it asks at once when the screen is unlocked. The server checks every connection each 15 seconds.
- The newest connection holds the seat, so nothing still on its way over an old one can do anything.
- The turn timer belongs to the server. If it runs out, the turn ends. Two in a row lose the game. It runs one second longer
  than the screen shows, for moves made at the last moment.
- Every match is written to disk after each command, so a server restart or an update does not end games in progress.
- A match saved under rules the new version no longer supports ends as a draw, with a message.

### Fair use

Messages are checked for shape and size, copied field by field, and limited to 60 in 10 seconds per connection. Codes and keys
cannot be guessed at speed: 30 wrong ones a minute per address, after which not even a right one is looked at. The server
keeps only a fingerprint of each seat key. Player names are limited in length and shown as plain text. There is no chat. The
fixed phrases are sent by name, so nobody can send words of their own, and at most one every four seconds.

## 6. Hosting

Same as your other games: one image, one Caddy entry. [`server/README.md`](server/README.md) has the steps.

```yaml
services:
  warstory:
    image: ghcr.io/<owner>/warstory:latest
    container_name: warstory
    restart: unless-stopped
    volumes:
      - warstory-data:/data

volumes:
  warstory-data:
```

```caddy
warstory.example.com {
    reverse_proxy warstory:8080
}
```

| Setting | Default | |
| --- | --- | --- |
| `PORT` | 8080 | |
| `DATA_DIR` | `/data` | Matches in progress |
| `MAX_ROOMS` | 50 | Games at once |
| `TURN_SECONDS` | 90 | Turn timer |
| `CREATE_KEY` | none | If set, making a room takes this key |

- `/api/hello` answers health checks.
- The image is built for amd64 and arm64.
- The GitHub Pages copy plays offline modes. For online play it asks for the server's address, as
  Frontline1944 does. The repository is public, so no real host name goes in it.

## 7. PWA

- Installs to the home screen and opens full screen, upright or on its side. The main menu offers to install where the
  browser allows it; on an iPhone or iPad it is Share > Add to Home Screen.
- `pwa/sw.js` is the service worker. It stores the whole game, so everything but online play works offline.
  `pwa/offlineCopy.ts` gives it the list of files during `npm run build`, each with a fingerprint. A server or proxy that
  rewrites files on the way would therefore stop the game from installing.
- A new version is fetched in the background. It takes over when the player taps "New version ready" on the main menu, or
  the next time the game is opened after being closed. It never reloads during a battle.
- Decks, settings and a battle in progress are stored on the device, and every version must read what older ones stored.
  Tests keep a deck list and deck codes from version 0.5 for this.
- `src/game/decks.ts` keeps the decks. It changes the stored list and not its own copy, so two open windows do not lose each
  other's decks, and it leaves alone anything in the list it does not understand.
- **Deck codes** (`src/game/deckCode.ts`) hold a version, the leader, the cards by number and a check for typing mistakes.
  The numbers are the places in `src/content/codeNumbers.json`, so that list only ever grows at the end.
- **Campaign progress** (`src/game/progress.ts`) is the hardest level each battle was won at. Its codes share the letters and
  the check of deck codes (`codeLetters.ts`), with two bits for each battle in the order of `codeNumbers.json`. A code ends at
  the last battle won, and codes from version 0.7.1 still work.
- `src/ui/address.ts` keeps the open screen in the page's address (`#leader/rommel`, `#deck/rommel/<id>`,
  `#campaign`, `#campaign/churchill/tobruk`).

## 8. Testing

| Test | What it proves |
| --- | --- |
| **Rule tests** | Each rule and keyword, on a small fixed set of test cards, so changing real cards never breaks them |
| **Card tests** | Every real card does what its text says |
| **Random play** | 10,000 games of random legal commands, every fourth one a campaign battle: no crash, no illegal state, every game ends |
| **Replay** | A recorded game replays to exactly the same end |
| **Secrecy** | Changing hidden cards never changes what the opponent receives |
| **Screens** | A whole game played through the real interface in jsdom |
| **Server** | Whole games on a pretend network and over real sockets: every message searched for hidden cards, repeated and altered messages, cut and frozen connections, restarts, 50 games at once |
| **Balance** | Computer against computer, against the targets in `DESIGN.md` section 8 |

GitHub Actions runs everything except the long balance report on each push. A failing test stops both the Pages deploy
and the server image.

## 9. Main risks

| Risk | What we do about it |
| --- | --- |
| Card effects interact in ways nobody planned | Small list of actions, fine print written down, random play from milestone 1 |
| The game is correct but not fun | Playable on your phone in milestone 2, before most cards exist |
| Too much on a small screen | Limits of 6 units and 8 cards chosen to fit; every screen checked at 360 pixels wide |
| Going first wins too often | Extra card and Reserve Crate; measured from milestone 4 |
| Phones drop connections | Full view on every reconnect; tested by cutting connections on purpose |
| Subject matter | The rules in `DESIGN.md` section 5, and a source check before release |
