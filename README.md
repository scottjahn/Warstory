# Warstory

A card battle game between leaders from history, for phones and browsers. The first set covers the Second World War:
Churchill, Roosevelt, Zhukov, Rommel, Yamamoto and Mannerheim.

**Status:** you can play Churchill against Rommel in the browser with their starter decks and every keyword, against
a computer opponent that is Easy, Normal or Hard, or build your own decks and share them as a short code. It installs on a
phone or tablet and plays offline. Online play is next; see milestone 6.

| Read | For |
| --- | --- |
| [`DESIGN.md`](DESIGN.md) | Rules, leaders, modes and screens |
| [`CARDS.md`](CARDS.md) | All 92 cards, starter decks, and how cards are priced |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | How it is built, hosted and tested |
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
| `npm run learn` | Teaches the computer player from its own games, after cards or rules change |
| `npm run build` | Typecheck and build into `dist/` |
