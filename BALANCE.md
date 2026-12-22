# How balanced is it?

Version 0.4.0, 22 December 2026. Churchill against Rommel with their starter decks, played by the Hard computer player.
No card or rule has been changed yet. ± is the range that holds the true number 19 times out of 20.

## In short

- **The two leaders are even** (50.2%), and so is going first (50.9%).
- **Games are too long:** 13 turns each in the middle game, against a target of 7 to 10. 3.0% reach Attrition; the target is
  under 2%.
- **The 88 mm Gun is the strongest card in the game.** Rommel wins 16.6 points more often when he draws it early.
- **Ambush by itself is not the problem.** Spitfire Squadron has it too and is only average (−0.4). Taking either Ambush or
  Bombard away from the 88 weakens Rommel about as much as making the gun more fragile.

## What was tried

| Change | Churchill wins | Going first wins | Turns each | Reach Attrition | Games |
| --- | --- | --- | --- | --- | --- |
| None | 50.2% ± 2.4 | 50.9% ± 2.4 | 13 | 3.0% | 1,600 |
| 88 mm Gun 4/2 | 54.1% ± 3.1 | 51.1% ± 3.1 | 13 | 3.7% | 1,000 |
| 25 life | 41.8% ± 3.4 | 52.3% ± 3.5 | 11 | 0.9% | 800 |
| **25 life and 88 mm Gun 4/2** | 47.4% ± 2.3 | 53.8% ± 2.3 | 12 | 1.1% | 1,800 |
| 22 life, 88 mm Gun 4/2, Reserve Crate gives 2 | 43.9% ± 3.4 | 48.1% ± 3.5 | 11 | 0.5% | 800 |

Less life helps Rommel, because his deck is the faster one. Weakening his best card gives that back.

## Proposed

1. **Starting life 25, down from 30.** Shorter games, and far fewer end in Attrition.
2. **88 mm Gun 4/2, down from 4/3.** It needs the first change beside it: on its own it pushes Churchill to 54%.

Leave the Reserve Crate alone for now. At 2 Supply it helps when Churchill meets Churchill (going first falls from 60% to 57%
with Normal players), but overdoes it when Rommel meets Rommel (59% to 44%). Look again when there are more leaders, in milestone 7.

Games would still be a little longer than the target. Going much lower than 25 life needs bigger changes to both decks, so
it is worth playing at 25 first.

## The levels

| | Against the milestone 2 player | Against Normal |
| --- | --- | --- |
| **Easy** | wins 13.5% ± 2.7 | wins 9.7% ± 2.4 |
| **Normal** | wins 53.8% ± 4.0 | |
| **Hard** | wins 70.9% ± 3.4 | wins 63.2% ± 3.9 |

Milestone 4 asked for Normal to beat the milestone 2 player 80% of the time. No player reached that, however hard it
thought: the best got about 70%, and the cards drawn decide the rest. Normal was therefore set to sit halfway between
Easy and Hard.

## Full report

1600 games between computer players: hard, with starter decks.

### Against the targets

| What | Measured | Target |  |
| --- | --- | --- | --- |
| Churchill against Rommel | 50.2% ± 2.4 | 45% to 55% | on target |
| Going first | 50.9% ± 2.4 | 47% to 53% | on target, but too close to be sure |
| Turns each, middle game | 13 | 7 to 10 | off target |
| Games that reach Attrition | 3.0% | under 2% | off target |

Four games in five last 9 to 18 turns each. Draws: 0.

### Cards

How much more often a leader wins when they have drawn the card within their first 6 turns, in percentage points. A card far from 0 is worth a look.

| Card | Leader | Cost | Gain when drawn | Won when drawn | Won when played | Played if drawn |
| --- | --- | --- | --- | --- | --- | --- |
| 88 mm Gun | Rommel | 4 | +16.6 ± 4.8 | 58% | 58% | 100% |
| Stuka | Rommel | 4 | +11.5 ± 4.9 | 56% | 55% | 99% |
| Medium Tank | Rommel | 4 | +10.9 ± 4.9 | 55% | 55% | 99% |
| Air Strike | Churchill | 3 | +10.4 ± 5.1 | 54% | 54% | 99% |
| Bletchley Park | Churchill | 5 | +10.3 ± 4.9 | 56% | 57% | 96% |
| Panzer III | Rommel | 3 | +8.6 ± 5.0 | 53% | 53% | 100% |
| Captured Fuel | Rommel | 2 | +8.5 ± 4.9 | 53% | 53% | 99% |
| Tiger I | Rommel | 7 | +7.2 ± 5.2 | 55% | 53% | 96% |
| Afrika Korps | Rommel | 5 | +7.1 ± 4.9 | 53% | 53% | 100% |
| Matilda II | Churchill | 4 | +6.6 ± 4.9 | 54% | 54% | 98% |
| Direct Hit | Churchill | 5 | +5.9 ± 5.2 | 54% | 52% | 91% |
| Lancaster Bomber | Churchill | 6 | +5.9 ± 4.9 | 53% | 54% | 98% |
| Panzergrenadiers | Rommel | 2 | +3.7 ± 5.0 | 51% | 51% | 100% |
| HMS Warspite | Churchill | 8 | +3.2 ± 5.4 | 52% | 60% | 86% |
| Artillery Barrage | Churchill | 4 | +2.4 ± 4.9 | 51% | 49% | 90% |
| Light Tank | Rommel | 3 | +1.6 ± 5.0 | 50% | 50% | 99% |
| Field Officer | Rommel | 4 | +1.3 ± 5.4 | 51% | 51% | 99% |
| Mortar Team | Churchill | 3 | +1.1 ± 5.1 | 51% | 51% | 99% |
| Commandos | Churchill | 2 | +0.4 ± 5.1 | 50% | 51% | 99% |
| Spitfire Squadron | Churchill | 3 | -0.4 ± 5.0 | 50% | 51% | 99% |
| Field Medic | Churchill | 2 | -1.2 ± 5.1 | 50% | 50% | 98% |
| Forced March | Rommel | 1 | -2.9 ± 5.0 | 48% | 48% | 99% |
| Cruiser | Churchill | 6 | -3.5 ± 5.4 | 48% | 53% | 90% |
| Their Finest Hour | Churchill | 4 | -3.9 ± 5.4 | 47% | 71% | 60% |
| Veteran Infantry | Churchill | 2 | -4.8 ± 5.1 | 48% | 50% | 98% |
| Desert Rats | Churchill | 4 | -4.9 ± 4.9 | 48% | 52% | 93% |
| Air Strike | Rommel | 3 | -5.9 ± 5.1 | 48% | 44% | 94% |
| Home Guard | Churchill | 1 | -6.3 ± 5.0 | 48% | 48% | 100% |
| Devil's Gardens | Rommel | 2 | -6.9 ± 5.0 | 47% | 43% | 92% |
| Fighter Patrol | Rommel | 2 | -7.2 ± 5.1 | 47% | 46% | 97% |
| Relentless Advance | Rommel | 3 | -8.5 ± 5.0 | 45% | 47% | 75% |
| Machine-Gun Nest | Churchill | 2 | -8.9 ± 5.0 | 47% | 48% | 96% |
| Motorcycle Scout | Rommel | 1 | -9.1 ± 5.1 | 47% | 46% | 100% |
| Armored Car | Rommel | 1 | -9.1 ± 5.0 | 46% | 46% | 100% |

Make a new one with `npm run balance -- --players hard --games 1600`.
