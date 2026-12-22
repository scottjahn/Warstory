# How balanced is it?

Version 0.4.1, 22 December 2026. Churchill against Rommel with their starter decks, played by the Hard computer player.
± is the range that holds the true number 19 times out of 20.

## In short

Two numbers changed in version 0.4.0: **starting life is 25, down from 30**, and the **88 mm Gun is 4/2, down from 4/3**.

| | Before | After | Target |
| --- | --- | --- | --- |
| Churchill wins | 50.2% ± 2.4 | 49.3% ± 1.7 | 45% to 55% |
| Going first wins | 50.9% ± 2.4 | **53.8% ± 1.7** | 47% to 53% |
| Turns each, middle game | 13 | **12** | 7 to 10 |
| Reach Attrition | 3.0% | 1.5% | under 2% |
| 88 mm Gun, gain when drawn early | +16.6 ± 4.8 | +6.1 ± 3.5 | |

- **The two leaders are still even,** and few games now end in Attrition.
- **No card stands out** any more. The 88 mm Gun was the strongest by far and is now one of several good ones.
- **Ambush by itself is not a problem.** Spitfire Squadron has it too and is only average (−0.7).
- **Still off target:** games are a little long, and going first is now worth slightly too much.

## Cards that hunt a type, version 0.4.1

Four new cards went into the starter decks, and the decks were adjusted until the leaders were even again: 5 pairs of decks
were tried, with Churchill winning between 40% and 64%. The last pair was then played again on new seeds:

| | Version 0.4.0 | Version 0.4.1 | Target |
| --- | --- | --- | --- |
| Churchill wins | 49.3% ± 1.7 | 51.3% ± 2.0 | 45% to 55% |
| Going first wins | 53.8% ± 1.7 | 54.4% ± 2.0 | 47% to 53% |
| Turns each, middle game | 12 | 12 | 7 to 10 |
| Reach Attrition | 1.5% | 1.0% | under 2% |

The decks matter more than any one card: changing a handful of cards in both moved the result by up to 24 points. Milestone 5
lets players build their own.

## What was tried for version 0.4.0

| Change | Churchill wins | Going first wins | Turns each | Reach Attrition | Games |
| --- | --- | --- | --- | --- | --- |
| None | 50.2% ± 2.4 | 50.9% ± 2.4 | 13 | 3.0% | 1,600 |
| 88 mm Gun 4/2 | 54.1% ± 3.1 | 51.1% ± 3.1 | 13 | 3.7% | 1,000 |
| 25 life | 41.8% ± 3.4 | 52.3% ± 3.5 | 11 | 0.9% | 800 |
| 25 life and 88 mm Gun 4/2, first try | 47.4% ± 2.3 | 53.8% ± 2.3 | 12 | 1.1% | 1,800 |
| **The same, played again after the change** | 49.3% ± 1.7 | 53.8% ± 1.7 | 12 | 1.5% | 3,200 |
| 22 life, 88 mm Gun 4/2, Reserve Crate gives 2 | 43.9% ± 3.4 | 48.1% ± 3.5 | 11 | 0.5% | 800 |

Less life helps Rommel, because his deck is the faster one. Weakening his best card gives that back.

## Later

- **Going first:** the Reserve Crate is the thing to change. At 2 Supply it helps when Churchill meets Churchill, but overdoes
  it when Rommel meets Rommel (both measured with 30 life). Look again when there are more leaders, in milestone 7.
- **Length:** going much lower than 25 life needs bigger changes to both decks.

## The levels

| | Against the milestone 2 player | Against Normal |
| --- | --- | --- |
| **Easy** | wins 13.1% ± 2.3 | wins 10.3% ± 2.1 |
| **Normal** | wins 55.3% ± 3.4 | |
| **Hard** | wins 73.1% ± 3.1 | wins 65.5% ± 3.3 |

Milestone 4 asked for Normal to beat the milestone 2 player 80% of the time. No player reached that, however hard it
thought: the best got about 70%, and the cards drawn decide the rest. Normal was therefore set to sit halfway between
Easy and Hard.

## Full report

2400 games between computer players: hard, with starter decks.

### Against the targets

| What | Measured | Target |  |
| --- | --- | --- | --- |
| Churchill against Rommel | 51.3% ± 2.0 | 45% to 55% | on target |
| Going first | 54.4% ± 2.0 | 47% to 53% | off target, but too close to be sure |
| Turns each, middle game | 12 | 7 to 10 | off target |
| Games that reach Attrition | 1.0% | under 2% | on target |

Four games in five last 8 to 16 turns each. Draws: 0.

### Cards

How much more often a leader wins when they have drawn the card within their first 6 turns, in percentage points. A card far from 0 is worth a look.

| Card | Leader | Cost | Gain when drawn | Won when drawn | Won when played | Played if drawn |
| --- | --- | --- | --- | --- | --- | --- |
| Artillery Barrage | Churchill | 4 | +9.4 ± 4.0 | 56% | 55% | 91% |
| Panzer III | Rommel | 3 | +9.2 ± 4.1 | 52% | 52% | 100% |
| Matilda II | Churchill | 4 | +8.3 ± 4.0 | 55% | 56% | 97% |
| 88 mm Gun | Rommel | 4 | +8.3 ± 4.0 | 53% | 53% | 100% |
| Tiger I | Rommel | 7 | +8.2 ± 4.4 | 55% | 52% | 90% |
| Medium Tank | Rommel | 4 | +7.8 ± 4.0 | 53% | 52% | 99% |
| Air Strike | Churchill | 3 | +7.4 ± 4.1 | 54% | 54% | 98% |
| Captured Fuel | Rommel | 2 | +6.1 ± 4.1 | 51% | 50% | 98% |
| Afrika Korps | Rommel | 5 | +6.1 ± 4.0 | 52% | 52% | 97% |
| Panzergrenadiers | Rommel | 2 | +4.8 ± 4.1 | 51% | 51% | 100% |
| Bletchley Park | Churchill | 5 | +4.8 ± 4.0 | 54% | 56% | 94% |
| Direct Hit | Churchill | 5 | +3.9 ± 4.3 | 54% | 53% | 81% |
| Commandos | Churchill | 2 | +3.4 ± 4.1 | 53% | 53% | 98% |
| Field Officer | Rommel | 4 | +1.9 ± 4.4 | 50% | 50% | 97% |
| Stuka | Rommel | 4 | +1.4 ± 4.0 | 49% | 48% | 97% |
| Spitfire Squadron | Churchill | 3 | +1.3 ± 4.2 | 52% | 53% | 97% |
| Lancaster Bomber | Churchill | 6 | +1.0 ± 4.0 | 52% | 55% | 95% |
| Anti-Tank Gun | Churchill | 4 | +0.6 ± 4.4 | 52% | 55% | 91% |
| Light Tank | Rommel | 3 | +0.0 ± 4.1 | 49% | 48% | 98% |
| Flak Battery | Churchill | 3 | -0.4 ± 4.1 | 51% | 56% | 87% |
| Forced March | Rommel | 1 | -0.7 ± 4.1 | 48% | 48% | 99% |
| Strafing Run | Rommel | 2 | -0.8 ± 4.2 | 48% | 45% | 94% |
| Field Medic | Churchill | 2 | -1.6 ± 4.1 | 51% | 52% | 98% |
| HMS Warspite | Churchill | 8 | -2.3 ± 4.4 | 50% | 62% | 79% |
| Machine-Gun Nest | Churchill | 2 | -3.1 ± 4.1 | 49% | 51% | 94% |
| Veteran Infantry | Churchill | 2 | -3.7 ± 4.1 | 50% | 51% | 97% |
| Fighter Patrol | Rommel | 2 | -4.9 ± 4.1 | 46% | 44% | 96% |
| Sharpshooter | Rommel | 2 | -5.8 ± 4.1 | 45% | 44% | 98% |
| Cruiser | Churchill | 6 | -6.0 ± 4.4 | 47% | 55% | 86% |
| Torpedo Boat | Rommel | 2 | -6.0 ± 4.1 | 45% | 41% | 89% |
| Home Guard | Churchill | 1 | -6.7 ± 4.1 | 49% | 49% | 100% |
| Relentless Advance | Rommel | 3 | -6.7 ± 4.1 | 44% | 48% | 65% |
| Armored Car | Rommel | 1 | -7.0 ± 4.1 | 46% | 46% | 100% |
| Desert Rats | Churchill | 4 | -7.8 ± 4.0 | 47% | 53% | 89% |
| Devil's Gardens | Rommel | 2 | -9.6 ± 4.1 | 45% | 39% | 90% |
| Their Finest Hour | Churchill | 4 | -10.0 ± 4.4 | 44% | 68% | 51% |
| Motorcycle Scout | Rommel | 1 | -10.5 ± 4.1 | 42% | 42% | 100% |

Make a new one with `npm run balance -- --players hard --games 3200`.
