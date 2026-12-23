# How balanced is it?

Version 0.7.0, 23 December 2026. All six leaders with their starter decks, played by the Hard computer player: 15,000 games,
1,000 for each pairing. ± is the range that holds the true number 19 times out of 20.

## In short

| | Measured | Target |
| --- | --- | --- |
| Each leader, over all games | 47.3% ± 1.4 to 53.0% ± 1.4 | 45% to 55% |
| The most one-sided pairing | Yamamoto beats Mannerheim 59% | 60% at most |
| Going first wins | 49.1% ± 0.8 | 47% to 53% |
| Turns each, middle game | 10 | 7 to 10 |
| Reach Attrition | 0.2% | under 2% |

Every target is met. Four pairings are close enough to 40/60 that chance could still put them just outside it.

**How often each leader wins,** read from left to right:

| | Churchill | Rommel | Roosevelt | Zhukov | Yamamoto | Mannerheim | All |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Churchill** |  | 51% | 46% | 48% | 55% | 42% | **48.4% ± 1.4** |
| **Rommel** | 49% |  | 55% | 42% | 44% | 46% | **47.3% ± 1.4** |
| **Roosevelt** | 54% | 45% |  | 52% | 55% | 58% | **53.0% ± 1.4** |
| **Zhukov** | 52% | 58% | 48% |  | 55% | 48% | **52.1% ± 1.4** |
| **Yamamoto** | 45% | 56% | 45% | 45% |  | 59% | **50.1% ± 1.4** |
| **Mannerheim** | 58% | 54% | 42% | 52% | 41% |  | **49.2% ± 1.4** |

## What changed in version 0.7.0

- **Starting life is 22, down from 25.** Games lasted 12 turns each and now last 10.
- **The Reserve Crate gives a friendly unit +1/+2.** It gave 1 Supply for a turn, which was too little: going first won 57%.
- **Sissi Rangers are 4/3, up from 3/3,** and **Lotta Svärd Medics also restore 1 life to the leader.** Mannerheim was by
  far the weakest leader, at 21% with his first deck. Most of that was the deck, and these two cards did the rest.
- **All six starter decks were tuned together.** They matter more than any one card: swapping one or two cards of the 30
  often moved a pairing by 5 to 10 points.

## Going first, when both have the same leader

1,200 games, 200 for each leader. With so few games one row can be 7 points off by chance. Still, going first seems to
help Roosevelt and to hurt Mannerheim and Rommel. There is no target for this.

| Both lead | Going first wins |
| --- | --- |
| Churchill | 48.5% ± 6.9 |
| Rommel | 41.0% ± 6.8 |
| Roosevelt | 59.5% ± 6.8 |
| Zhukov | 47.0% ± 6.9 |
| Yamamoto | 46.0% ± 6.9 |
| Mannerheim | 39.0% ± 6.8 |
| **All six** | **46.8% ± 2.8** |

## What was tried for the Reserve Crate

With 22 life, the decks of that moment and all 15 pairings, played by the Normal computer player: 3,600 games each.

| The Reserve Crate gives | Going first wins |
| --- | --- |
| 1 Supply this turn, as before | 57% |
| your next unit costs 1 less | 59% |
| your next unit costs 2 less | 46% |
| a friendly unit +1/+1 | 61% |
| **a friendly unit +1/+2** | **50%** |
| a friendly unit +2/+1 | 53% |

## The levels

All six leaders, 1,200 games each.

| | Against the milestone 2 player | Against Normal |
| --- | --- | --- |
| **Easy** | wins 14.5% ± 2.0 | wins 11.0% ± 1.8 |
| **Normal** | wins 62.8% ± 2.7 | |
| **Hard** | wins 73.0% ± 2.5 | wins 60.8% ± 2.8 |

Milestone 4 asked for Normal to beat the milestone 2 player 80% of the time. No player reached that, however hard it
thought: the cards drawn decide the rest. Normal was therefore set to sit between Easy and Hard.

## Earlier versions

Churchill against Rommel only, with the decks of that time.

| | 0.3 | 0.4.0 | 0.4.1 |
| --- | --- | --- | --- |
| Starting life | 30 | 25 | 25 |
| Churchill wins | 50.2% ± 2.4 | 49.3% ± 1.7 | 51.3% ± 2.0 |
| Going first wins | 50.9% ± 2.4 | 53.8% ± 1.7 | 54.4% ± 2.0 |
| Turns each, middle game | 13 | 12 | 12 |
| Reach Attrition | 3.0% | 1.5% | 1.0% |

- **88 mm Gun:** 4/2 since version 0.4.0, down from 4/3. It was by far the strongest card, worth +16.6 points when drawn early.
- **Less life helps the faster deck.** At 25 life with nothing else changed, Churchill fell to 41.8%.

## Full report

### Against the targets

| What | Measured | Target |  |
| --- | --- | --- | --- |
| Roosevelt against Yamamoto | 54.7% ± 3.1 | 40% to 60% | on target |
| Mannerheim against Roosevelt | 41.9% ± 3.1 | 40% to 60% | on target, but too close to be sure |
| Yamamoto against Zhukov | 44.9% ± 3.1 | 40% to 60% | on target |
| Mannerheim against Zhukov | 51.9% ± 3.1 | 40% to 60% | on target |
| Mannerheim against Yamamoto | 40.7% ± 3.0 | 40% to 60% | on target, but too close to be sure |
| Churchill against Rommel | 50.6% ± 3.1 | 40% to 60% | on target |
| Churchill against Roosevelt | 45.9% ± 3.1 | 40% to 60% | on target |
| Churchill against Zhukov | 48.3% ± 3.1 | 40% to 60% | on target |
| Churchill against Yamamoto | 54.9% ± 3.1 | 40% to 60% | on target |
| Churchill against Mannerheim | 42.4% ± 3.1 | 40% to 60% | on target, but too close to be sure |
| Rommel against Roosevelt | 54.6% ± 3.1 | 40% to 60% | on target |
| Rommel against Zhukov | 41.9% ± 3.1 | 40% to 60% | on target, but too close to be sure |
| Rommel against Yamamoto | 44.2% ± 3.1 | 40% to 60% | on target |
| Mannerheim against Rommel | 53.7% ± 3.1 | 40% to 60% | on target |
| Roosevelt against Zhukov | 52.5% ± 3.1 | 40% to 60% | on target |
| Roosevelt overall | 53.0% ± 1.4 | 45% to 55% | on target |
| Yamamoto overall | 50.1% ± 1.4 | 45% to 55% | on target |
| Mannerheim overall | 49.2% ± 1.4 | 45% to 55% | on target |
| Zhukov overall | 52.1% ± 1.4 | 45% to 55% | on target |
| Churchill overall | 48.4% ± 1.4 | 45% to 55% | on target |
| Rommel overall | 47.3% ± 1.4 | 45% to 55% | on target |
| Going first | 49.1% ± 0.8 | 47% to 53% | on target |
| Turns each, middle game | 10 | 7 to 10 | on target |
| Games that reach Attrition | 0.2% | under 2% | on target |

Four games in five last 7 to 14 turns each. Draws: 0.

### Cards

How much more often a leader wins when they have drawn the card within their first 6 turns, in percentage points. A card far from 0 is worth a look.

| Card | Leader | Cost | Gain when drawn | Won when drawn | Won when played | Played if drawn |
| --- | --- | --- | --- | --- | --- | --- |
| Panzer III | Rommel | 3 | +13.8 ± 2.8 | 53% | 53% | 99% |
| Yukikaze | Yamamoto | 4 | +12.6 ± 2.8 | 57% | 57% | 98% |
| Panzergrenadiers | Rommel | 2 | +10.9 ± 2.8 | 51% | 52% | 99% |
| 101st Airborne | Roosevelt | 4 | +10.3 ± 2.8 | 58% | 59% | 98% |
| Operation Overlord | Roosevelt | 8 | +8.4 ± 3.0 | 59% | 72% | 75% |
| Conscript Squad | Zhukov | 1 | +8.2 ± 2.8 | 55% | 55% | 99% |
| Air Strike | Churchill | 3 | +7.7 ± 2.9 | 51% | 51% | 98% |
| US Marines | Roosevelt | 5 | +7.1 ± 2.8 | 57% | 58% | 96% |
| Katyusha Battery | Zhukov | 5 | +6.8 ± 2.8 | 56% | 54% | 94% |
| Direct Hit | Churchill | 5 | +6.7 ± 2.8 | 52% | 53% | 89% |
| Brewster Squadron | Mannerheim | 3 | +6.4 ± 2.8 | 52% | 53% | 97% |
| Matilda II | Churchill | 4 | +6.2 ± 2.8 | 51% | 52% | 98% |
| Medium Tank | Rommel | 4 | +6.1 ± 3.1 | 52% | 51% | 94% |
| Medium Bomber | Mannerheim | 5 | +5.7 ± 2.8 | 52% | 53% | 94% |
| Captured T-26 | Mannerheim | 4 | +5.7 ± 2.8 | 52% | 53% | 96% |
| Armored Car | Rommel | 1 | +5.6 ± 2.8 | 49% | 49% | 99% |
| Field Officer | Zhukov | 4 | +5.6 ± 2.8 | 55% | 57% | 91% |
| Molotov Cocktail | Mannerheim | 1 | +5.1 ± 2.8 | 51% | 51% | 98% |
| Sissi Rangers | Mannerheim | 3 | +5.0 ± 2.8 | 51% | 51% | 100% |
| Kate Torpedo Bomber | Yamamoto | 3 | +4.7 ± 2.8 | 52% | 52% | 99% |
| Light Tank | Rommel | 3 | +4.6 ± 2.9 | 50% | 50% | 98% |
| Pavlov's House | Zhukov | 5 | +4.4 ± 3.2 | 55% | 55% | 99% |
| B-17 Flying Fortress | Roosevelt | 6 | +4.0 ± 2.8 | 55% | 58% | 90% |
| A6M Zero | Yamamoto | 2 | +4.0 ± 2.8 | 52% | 52% | 99% |
| Artillery Barrage | Roosevelt | 4 | +3.9 ± 2.8 | 55% | 53% | 85% |
| Air Strike | Roosevelt | 3 | +3.8 ± 2.8 | 54% | 54% | 94% |
| 88 mm Gun | Rommel | 4 | +3.7 ± 2.8 | 49% | 48% | 94% |
| Simo Häyhä | Mannerheim | 5 | +3.4 ± 3.1 | 52% | 53% | 90% |
| Lancaster Bomber | Churchill | 6 | +2.9 ± 2.8 | 50% | 52% | 95% |
| Artillery Barrage | Churchill | 4 | +2.9 ± 3.0 | 50% | 51% | 89% |
| Ski Patrol | Mannerheim | 1 | +2.7 ± 2.8 | 50% | 51% | 99% |
| Medium Bomber | Yamamoto | 5 | +2.7 ± 2.8 | 51% | 51% | 94% |
| Heavy Tank | Zhukov | 6 | +2.6 ± 3.2 | 54% | 52% | 81% |
| Veteran Infantry | Churchill | 2 | +2.3 ± 2.9 | 49% | 51% | 95% |
| Veteran Infantry | Mannerheim | 2 | +2.3 ± 2.8 | 50% | 51% | 93% |
| Shock Army | Zhukov | 5 | +2.2 ± 2.8 | 53% | 53% | 94% |
| Flak Battery | Roosevelt | 3 | +2.1 ± 2.9 | 54% | 57% | 82% |
| Home Guard | Churchill | 1 | +1.8 ± 2.8 | 50% | 50% | 98% |
| Operation Bagration | Zhukov | 6 | +1.8 ± 3.1 | 53% | 67% | 72% |
| M4 Sherman | Roosevelt | 3 | +1.8 ± 2.9 | 54% | 55% | 98% |
| Air Strike | Yamamoto | 3 | +1.6 ± 2.9 | 51% | 49% | 90% |
| Destroyer | Churchill | 4 | +1.4 ± 2.8 | 49% | 52% | 90% |
| Submarine I-19 | Yamamoto | 3 | +1.4 ± 2.8 | 51% | 51% | 95% |
| Partisans | Zhukov | 2 | +1.3 ± 2.8 | 53% | 53% | 99% |
| P-51 Mustang | Roosevelt | 4 | +1.3 ± 2.8 | 54% | 55% | 95% |
| Entrenched Infantry | Roosevelt | 3 | +1.3 ± 2.8 | 53% | 53% | 98% |
| Cruiser | Yamamoto | 6 | +1.2 ± 3.1 | 51% | 52% | 88% |
| Cruiser | Mannerheim | 6 | +1.1 ± 2.8 | 50% | 52% | 92% |
| Motorcycle Scout | Rommel | 1 | +1.1 ± 2.8 | 48% | 47% | 98% |
| Heavy Tank | Mannerheim | 6 | +1.1 ± 3.2 | 50% | 57% | 81% |
| Destroyer | Mannerheim | 4 | +0.9 ± 3.1 | 50% | 49% | 94% |
| Field Medic | Churchill | 2 | +0.9 ± 2.9 | 49% | 51% | 95% |
| Night Witches | Zhukov | 3 | +0.7 ± 2.8 | 52% | 52% | 99% |
| Forced March | Rommel | 1 | +0.7 ± 2.9 | 48% | 50% | 94% |
| Decisive Battle | Yamamoto | 4 | +0.6 ± 2.8 | 50% | 44% | 77% |
| Commandos | Churchill | 2 | +0.6 ± 2.9 | 49% | 50% | 97% |
| Stuka | Rommel | 4 | +0.5 ± 2.8 | 48% | 47% | 97% |
| Destroyer | Roosevelt | 4 | +0.4 ± 2.8 | 53% | 52% | 87% |
| Spitfire Squadron | Churchill | 3 | +0.4 ± 2.9 | 49% | 51% | 90% |
| Ura! | Zhukov | 2 | -0.1 ± 2.9 | 52% | 55% | 90% |
| Artillery Barrage | Mannerheim | 4 | -0.1 ± 3.2 | 49% | 44% | 84% |
| Strafing Run | Yamamoto | 2 | -0.2 ± 2.8 | 50% | 49% | 92% |
| Mannerheim Line | Mannerheim | 3 | -0.2 ± 2.8 | 49% | 48% | 97% |
| Field Officer | Rommel | 4 | -0.2 ± 3.1 | 47% | 47% | 89% |
| Anti-Tank Gun | Churchill | 4 | -0.2 ± 3.1 | 48% | 57% | 73% |
| Sharpshooter | Rommel | 2 | -0.8 ± 2.8 | 47% | 46% | 95% |
| Long Lance Torpedo | Yamamoto | 2 | -0.9 ± 2.8 | 50% | 50% | 98% |
| Rifle Squad | Zhukov | 1 | -1.2 ± 2.9 | 51% | 50% | 96% |
| Medium Tank | Roosevelt | 4 | -1.5 ± 3.1 | 52% | 57% | 84% |
| Torpedo Boat | Yamamoto | 2 | -1.5 ± 2.9 | 49% | 51% | 80% |
| Torpedo Boat | Churchill | 2 | -1.6 ± 2.8 | 47% | 54% | 71% |
| Veteran Infantry | Zhukov | 2 | -1.8 ± 2.8 | 51% | 51% | 97% |
| Anti-Tank Gun | Zhukov | 4 | -2.2 ± 3.2 | 50% | 48% | 79% |
| Tiger I | Rommel | 7 | -2.4 ± 3.2 | 46% | 42% | 75% |
| Entrenched Infantry | Zhukov | 3 | -2.5 ± 2.9 | 51% | 50% | 99% |
| Air Strike | Zhukov | 3 | -2.6 ± 2.8 | 51% | 49% | 94% |
| Fighter Patrol | Yamamoto | 2 | -2.7 ± 2.9 | 48% | 49% | 90% |
| Field Medic | Yamamoto | 2 | -2.8 ± 2.9 | 48% | 48% | 98% |
| Night Action | Yamamoto | 2 | -2.8 ± 2.9 | 48% | 50% | 93% |
| Dawn Raid | Yamamoto | 4 | -2.8 ± 2.8 | 49% | 52% | 89% |
| Quartermaster | Yamamoto | 2 | -2.9 ± 2.9 | 48% | 49% | 87% |
| USS Enterprise | Roosevelt | 8 | -3.3 ± 3.1 | 51% | 60% | 63% |
| Torpedo Boat | Mannerheim | 2 | -3.4 ± 2.9 | 47% | 49% | 76% |
| T-34 | Zhukov | 3 | -3.4 ± 2.8 | 51% | 51% | 95% |
| Carrier Akagi | Yamamoto | 5 | -3.4 ± 2.8 | 48% | 50% | 79% |
| HMS Warspite | Churchill | 8 | -3.5 ± 3.1 | 46% | 58% | 77% |
| Strafing Run | Zhukov | 2 | -3.6 ± 2.9 | 50% | 47% | 87% |
| Medium Tank | Mannerheim | 4 | -3.6 ± 3.2 | 46% | 48% | 86% |
| Afrika Korps | Rommel | 5 | -3.6 ± 2.8 | 45% | 46% | 90% |
| Flak Battery | Mannerheim | 3 | -4.0 ± 2.8 | 48% | 48% | 83% |
| Siberian Reserves | Zhukov | 3 | -4.0 ± 2.8 | 50% | 48% | 88% |
| Lotta Svärd Medics | Mannerheim | 2 | -4.1 ± 2.8 | 47% | 48% | 96% |
| Cruiser | Churchill | 6 | -4.2 ± 2.8 | 46% | 56% | 82% |
| Strafing Run | Rommel | 2 | -4.2 ± 2.8 | 46% | 43% | 81% |
| Heavy Tank | Churchill | 6 | -4.4 ± 3.0 | 45% | 54% | 81% |
| Yamato | Yamamoto | 9 | -4.5 ± 3.1 | 47% | 50% | 53% |
| Machine-Gun Nest | Yamamoto | 2 | -4.5 ± 2.8 | 48% | 47% | 95% |
| Machine-Gun Nest | Churchill | 2 | -4.9 ± 2.8 | 45% | 47% | 83% |
| Liberty Ship | Roosevelt | 3 | -5.1 ± 2.8 | 51% | 53% | 78% |
| Desert Rats | Churchill | 4 | -5.1 ± 2.8 | 46% | 55% | 79% |
| Motti Tactics | Mannerheim | 3 | -5.3 ± 2.9 | 46% | 42% | 85% |
| Medium Tank | Zhukov | 4 | -5.4 ± 2.8 | 49% | 49% | 89% |
| Bletchley Park | Churchill | 5 | -5.8 ± 2.8 | 45% | 51% | 81% |
| Artillery Barrage | Rommel | 4 | -6.2 ± 3.0 | 43% | 35% | 80% |
| Machine-Gun Nest | Roosevelt | 2 | -7.3 ± 2.8 | 50% | 46% | 87% |
| Captured Fuel | Rommel | 2 | -7.4 ± 2.8 | 44% | 39% | 79% |
| Veteran Infantry | Roosevelt | 2 | -7.7 ± 2.8 | 50% | 50% | 99% |
| War Bonds | Roosevelt | 2 | -8.1 ± 2.9 | 48% | never | 0% |
| Devil's Gardens | Rommel | 2 | -8.3 ± 2.8 | 44% | 39% | 90% |
| Deep Winter | Mannerheim | 4 | -10.0 ± 3.1 | 42% | 27% | 65% |
| Relentless Advance | Rommel | 3 | -12.0 ± 2.8 | 42% | 58% | 48% |
| Production Line | Roosevelt | 3 | -16.1 ± 2.8 | 43% | 42% | 32% |
