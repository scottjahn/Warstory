# Warstory

A card battle game between leaders from history, for phones and browsers. The first set covers the Second World War:
Churchill, Roosevelt, Zhukov, Rommel, Yamamoto and Mannerheim.

**Status:** you can lead any of the six, with a starter deck or one you build and share as a short code, against a computer
opponent that is Easy, Normal or Hard, or against a friend online through a server you run. Every leader has a campaign
of five battles with rules of their own, and a note on what really happened. A first battle teaches the game. It installs on a phone or tablet and plays offline.

| Read | For |
| --- | --- |
| [`DESIGN.md`](DESIGN.md) | Rules, leaders, modes and screens |
| [`CARDS.md`](CARDS.md) | All 92 cards, starter decks, and how cards are priced |
| [`CAMPAIGN.md`](CAMPAIGN.md) | The 30 battles of the campaign, their rules and sources |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | How it is built, hosted and tested |
| [`server/README.md`](server/README.md) | Running the server for online play |
| [`MILESTONES.md`](MILESTONES.md) | The build order, and how each step is tested |
| [`BALANCE.md`](BALANCE.md) | How fair the game is, measured, and what to change |

## Develop

Needs Node 24. Run `npm install` once.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server at http://localhost:5173 |
| `npm test` | All tests (a few seconds) |
| `npm run headless -- --seed 1` | Plays one game and prints it. `--players hard,normal` picks who plays, `--replay file` plays a copied game again |
| `npm run soak` | Plays 10,000 random games and checks every step |
| `npm run balance` | Plays 2,000 games between computer players and reports how fair the game is |
| `npm run campaign` | Plays every campaign battle 400 times and reports how hard each one is |
| `npm run learn` | Teaches the computer player from its own games, after cards or rules change |
| `npm run art` | Draws the pictures of all cards and leaders again, from the 3D models. Needs Chrome or Edge |
| `npm run server` | The game server on port 8080, for online play beside `npm run dev` |
| `npm run crowd` | Plays 50 games at once against a running server and reports how fast it answers |
| `npm run build` | Typecheck and build into `dist/` |
| `npm run build:server` | Builds the server into `dist-server/`; `npm run serve` starts it, pages included |
