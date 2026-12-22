# How balanced is it?

Version 0.4.0, 22 December 2026. Churchill against Rommel with their starter decks, played by the Hard computer player.
± is the range that holds the true number 19 times out of 20.

## In short

Two numbers changed in version 0.4: **starting life is 25, down from 30**, and the **88 mm Gun is 4/2, down from 4/3**.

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

## What was tried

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

3200 games between computer players: hard, with starter decks.

### Against the targets

| What | Measured | Target |  |
| --- | --- | --- | --- |
| Churchill against Rommel | 49.3% ± 1.7 | 45% to 55% | on target |
| Going first | 53.8% ± 1.7 | 47% to 53% | off target, but too close to be sure |
| Turns each, middle game | 12 | 7 to 10 | off target |
| Games that reach Attrition | 1.5% | under 2% | on target |

Four games in five last 8 to 17 turns each. Draws: 0.

### Cards

How much more often a leader wins when they have drawn the card within their first 6 turns, in percentage points. A card far from 0 is worth a look.

| Card | Leader | Cost | Gain when drawn | Won when drawn | Won when played | Played if drawn |
| --- | --- | --- | --- | --- | --- | --- |
| Matilda II | Churchill | 4 | +9.9 ± 3.4 | 54% | 55% | 98% |
| Stuka | Rommel | 4 | +9.4 ± 3.4 | 55% | 55% | 98% |
| Panzer III | Rommel | 3 | +9.1 ± 3.6 | 54% | 54% | 100% |
| Bletchley Park | Churchill | 5 | +7.5 ± 3.5 | 53% | 56% | 93% |
| Panzergrenadiers | Rommel | 2 | +6.9 ± 3.6 | 53% | 53% | 100% |
| Lancaster Bomber | Churchill | 6 | +6.8 ± 3.5 | 53% | 54% | 97% |
| Medium Tank | Rommel | 4 | +6.7 ± 3.5 | 54% | 54% | 99% |
| 88 mm Gun | Rommel | 4 | +6.1 ± 3.5 | 54% | 54% | 100% |
| Captured Fuel | Rommel | 2 | +5.4 ± 3.5 | 53% | 52% | 99% |
| Artillery Barrage | Churchill | 4 | +5.2 ± 3.5 | 52% | 51% | 92% |
| Commandos | Churchill | 2 | +4.3 ± 3.6 | 51% | 52% | 99% |
| Direct Hit | Churchill | 5 | +4.2 ± 3.9 | 52% | 52% | 82% |
| Field Officer | Rommel | 4 | +3.6 ± 3.8 | 53% | 53% | 97% |
| Tiger I | Rommel | 7 | +3.6 ± 3.8 | 53% | 52% | 91% |
| Afrika Korps | Rommel | 5 | +3.3 ± 3.5 | 52% | 53% | 97% |
| Air Strike | Churchill | 3 | +1.9 ± 3.6 | 50% | 50% | 99% |
| Veteran Infantry | Churchill | 2 | +1.1 ± 3.5 | 50% | 51% | 97% |
| Light Tank | Rommel | 3 | +0.9 ± 3.6 | 51% | 50% | 99% |
| Mortar Team | Churchill | 3 | +0.1 ± 3.6 | 49% | 50% | 99% |
| Cruiser | Churchill | 6 | -0.3 ± 3.8 | 49% | 55% | 89% |
| Spitfire Squadron | Churchill | 3 | -0.7 ± 3.6 | 49% | 50% | 97% |
| Forced March | Rommel | 1 | -1.0 ± 3.5 | 50% | 50% | 99% |
| Field Medic | Churchill | 2 | -2.7 ± 3.6 | 48% | 49% | 97% |
| HMS Warspite | Churchill | 8 | -2.8 ± 3.8 | 47% | 57% | 81% |
| Air Strike | Rommel | 3 | -3.3 ± 3.6 | 49% | 47% | 95% |
| Home Guard | Churchill | 1 | -5.1 ± 3.6 | 47% | 48% | 99% |
| Their Finest Hour | Churchill | 4 | -6.3 ± 3.8 | 45% | 69% | 54% |
| Armored Car | Rommel | 1 | -6.8 ± 3.6 | 48% | 48% | 100% |
| Desert Rats | Churchill | 4 | -7.1 ± 3.5 | 46% | 51% | 89% |
| Devil's Gardens | Rommel | 2 | -8.2 ± 3.6 | 48% | 43% | 92% |
| Fighter Patrol | Rommel | 2 | -8.7 ± 3.6 | 47% | 46% | 97% |
| Machine-Gun Nest | Churchill | 2 | -9.1 ± 3.5 | 46% | 47% | 94% |
| Relentless Advance | Rommel | 3 | -9.2 ± 3.6 | 45% | 48% | 70% |
| Motorcycle Scout | Rommel | 1 | -10.2 ± 3.6 | 47% | 46% | 99% |

Make a new one with `npm run balance -- --players hard --games 3200`.
