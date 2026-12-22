# Warstory

A card battle game between leaders from history, for phones and browsers. The first set covers the Second World War:
Churchill, Roosevelt, Zhukov, Rommel, Yamamoto and Mannerheim.

**Status:** you can play Churchill against Rommel in the browser with their full starter decks and every keyword, against
a simple computer opponent. It installs on a phone or tablet and plays offline. A better opponent is next; see milestone 4.

| Read | For |
| --- | --- |
| [`DESIGN.md`](DESIGN.md) | Rules, leaders, modes and screens |
| [`CARDS.md`](CARDS.md) | All 88 cards, starter decks, and how cards are priced |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | How it is built, hosted and tested |
| [`MILESTONES.md`](MILESTONES.md) | The build order, and how each step is tested |

## Develop

Needs Node 24. Run `npm install` once.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server at http://localhost:5173 |
| `npm test` | All tests (a few seconds) |
| `npm run headless -- --seed 1` | Plays one game between two random players and prints it |
| `npm run soak` | Plays 10,000 random games and checks every step |
| `npm run build` | Typecheck and build into `dist/` |
