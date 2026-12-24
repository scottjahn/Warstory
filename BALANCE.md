# How balanced is it?

Version 0.8.0, 24 December 2026. All six leaders with their starter decks, computer against computer: 15,000 games on Normal and
15,000 on Hard, 1,000 for each pairing. A pairing can be 3 points off by chance, and a leader's total 1.4.

## In short

| | Normal | Hard | Target |
| --- | --- | --- | --- |
| Each leader, over all games | 47.0% to 52.3% | 46.2% to 53.4% | 45% to 55% |
| The most one-sided pairing | Mannerheim beats Rommel 59% | Rommel beats Churchill 59% | 60% at most |
| Going first wins | 47.9% | 47.5% | 47% to 53% |
| Turns each, middle game | 9 | 10 | 7 to 10 |
| Reach Attrition | 0.2% | 0.1% | under 2% |

Every target is met on both levels. The most one-sided pairings are close enough to 40/60 that chance could still put them just
outside it.

**How often each leader wins on Normal,** read from left to right:

| | Churchill | Rommel | Roosevelt | Zhukov | Yamamoto | Mannerheim | All |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Churchill** |  | 51% | 47% | 50% | 54% | 48% | **50.0%** |
| **Rommel** | 49% |  | 48% | 42% | 55% | 41% | **47.0%** |
| **Roosevelt** | 53% | 52% |  | 56% | 51% | 50% | **52.3%** |
| **Zhukov** | 50% | 58% | 44% |  | 54% | 44% | **50.1%** |
| **Yamamoto** | 46% | 45% | 49% | 46% |  | 58% | **48.9%** |
| **Mannerheim** | 52% | 59% | 50% | 56% | 42% |  | **51.8%** |

**And on Hard:**

| | Churchill | Rommel | Roosevelt | Zhukov | Yamamoto | Mannerheim | All |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Churchill** |  | 41% | 51% | 45% | 50% | 46% | **46.6%** |
| **Rommel** | 59% |  | 58% | 50% | 54% | 44% | **53.4%** |
| **Roosevelt** | 49% | 42% |  | 48% | 46% | 46% | **46.2%** |
| **Zhukov** | 55% | 50% | 52% |  | 47% | 47% | **50.1%** |
| **Yamamoto** | 50% | 46% | 54% | 53% |  | 56% | **51.7%** |
| **Mannerheim** | 54% | 56% | 54% | 53% | 44% |  | **52.1%** |

## What changed in version 0.8.0

Only the starter decks changed, 11 swapped cards in all. No card and no rule did.

| Deck | Out | In |
| --- | --- | --- |
| Churchill | Direct Hit, Destroyer | Home Guard, Heavy Tank |
| Rommel | 2 Strafing Run | Entrenched Infantry, Veteran Infantry |
| Roosevelt | B-17 Flying Fortress, Flak Battery | Rifle Squad, Motorcycle Scout |
| Zhukov | Veteran Infantry | Artillery Barrage |
| Yamamoto | Machine-Gun Nest, Torpedo Boat | Rifle Squad, Motorcycle Scout |
| Mannerheim | Cruiser, Medium Tank | Rifle Squad, Fortify |

**Why:** the decks of version 0.7.0 were tuned with the Hard computer player alone, and were not fair on Normal. A play tester lost
five or six games in a row as Yamamoto against Roosevelt. In 1,000 games for each pairing on Normal:

| On Normal | With the decks of 0.7.0 | Now |
| --- | --- | --- |
| Churchill | 51.7% | 50.0% |
| Rommel | 42.3% | 47.0% |
| Roosevelt | 56.9% | 52.3% |
| Zhukov | 51.9% | 50.1% |
| Yamamoto | 45.1% | 48.9% |
| Mannerheim | 52.2% | 51.8% |
| Yamamoto against Roosevelt | 40.4% | 49.3% |
| Pairings outside 40/60 | 4 of 15 | 0 of 15 |

**How the swaps were found:** 79,500 games in which a few cards of each deck were swapped at random, which says what every card is
worth in every deck. The best sets of swaps were then played in fresh games, and the last one in the games above.

**Cards that cost 1.** Roosevelt and Yamamoto had none and Churchill one; now every deck has at least two. They help Yamamoto: a
Rifle Squad instead of the Torpedo Boat is worth 2 to 3 points (± 2), and a Motorcycle Scout instead of a Machine-Gun Nest
perhaps 1.5 (± 2). For Roosevelt and Churchill they are worth no more than an average card.

## What changed in version 0.7.0

- **Starting life is 22, down from 25.** Games lasted 12 turns each and now last 10.
- **The Reserve Crate gives a friendly unit +1/+2.** It gave 1 Supply for a turn, which was too little: going first won 57%.
- **Sissi Rangers are 4/3, up from 3/3,** and **Lotta Svärd Medics also restore 1 life to the leader.** Mannerheim was by
  far the weakest leader, at 21% with his first deck. Most of that was the deck, and these two cards did the rest.
- **All six starter decks were tuned together.** They matter more than any one card: swapping one or two cards of the 30
  often moved a pairing by 5 to 10 points.

## Going first, when both have the same leader

6,000 games on Normal, 1,000 for each leader. Going first helps Churchill and Roosevelt and hurts Mannerheim and Rommel. There is no
target for single leaders.

| Both lead | Going first wins |
| --- | --- |
| Churchill | 54.6% ± 3.1 |
| Rommel | 41.5% ± 3.1 |
| Roosevelt | 55.6% ± 3.1 |
| Zhukov | 50.4% ± 3.1 |
| Yamamoto | 48.0% ± 3.1 |
| Mannerheim | 39.4% ± 3.0 |
| **All six** | **48.3% ± 1.3** |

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

Measured in version 0.7.0. All six leaders, 1,200 games each.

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

For the Normal computer player.

### Against the targets

| What | Measured | Target |  |
| --- | --- | --- | --- |
| Rommel against Roosevelt | 48.4% ± 3.1 | 40% to 60% | on target |
| Rommel against Zhukov | 41.8% ± 3.1 | 40% to 60% | on target, but too close to be sure |
| Rommel against Yamamoto | 55.1% ± 3.1 | 40% to 60% | on target |
| Mannerheim against Rommel | 59.4% ± 3.0 | 40% to 60% | on target, but too close to be sure |
| Roosevelt against Zhukov | 56.0% ± 3.1 | 40% to 60% | on target |
| Roosevelt against Yamamoto | 50.7% ± 3.1 | 40% to 60% | on target |
| Mannerheim against Roosevelt | 49.8% ± 3.1 | 40% to 60% | on target |
| Yamamoto against Zhukov | 46.5% ± 3.1 | 40% to 60% | on target |
| Mannerheim against Zhukov | 55.8% ± 3.1 | 40% to 60% | on target |
| Mannerheim against Yamamoto | 42.2% ± 3.1 | 40% to 60% | on target, but too close to be sure |
| Churchill against Rommel | 50.9% ± 3.1 | 40% to 60% | on target |
| Churchill against Roosevelt | 47.2% ± 3.1 | 40% to 60% | on target |
| Churchill against Zhukov | 49.5% ± 3.1 | 40% to 60% | on target |
| Churchill against Yamamoto | 54.1% ± 3.1 | 40% to 60% | on target |
| Churchill against Mannerheim | 48.3% ± 3.1 | 40% to 60% | on target |
| Roosevelt overall | 52.3% ± 1.4 | 45% to 55% | on target |
| Rommel overall | 47.0% ± 1.4 | 45% to 55% | on target |
| Zhukov overall | 50.1% ± 1.4 | 45% to 55% | on target |
| Yamamoto overall | 48.9% ± 1.4 | 45% to 55% | on target |
| Mannerheim overall | 51.8% ± 1.4 | 45% to 55% | on target |
| Churchill overall | 50.0% ± 1.4 | 45% to 55% | on target |
| Going first | 47.9% ± 0.8 | 47% to 53% | on target |
| Turns each, middle game | 9 | 7 to 10 | on target |
| Games that reach Attrition | 0.2% | under 2% | on target |

Four games in five last 7 to 13 turns each. Draws: 0.

### Cards

How much more often a leader wins when they have drawn the card within their first 6 turns, in percentage points. A card far from 0 is worth a look.

| Card | Leader | Cost | Gain when drawn | Won when drawn | Won when played | Played if drawn |
| --- | --- | --- | --- | --- | --- | --- |
| Yukikaze | Yamamoto | 4 | +14.4 ± 2.7 | 56% | 56% | 99% |
| Pavlov's House | Zhukov | 5 | +13.4 ± 3.1 | 60% | 60% | 99% |
| Matilda II | Churchill | 4 | +11.4 ± 2.8 | 56% | 56% | 98% |
| 101st Airborne | Roosevelt | 4 | +10.9 ± 2.8 | 58% | 59% | 97% |
| US Marines | Roosevelt | 5 | +9.8 ± 2.8 | 57% | 58% | 98% |
| Panzergrenadiers | Rommel | 2 | +8.3 ± 2.8 | 50% | 50% | 98% |
| B-17 Flying Fortress | Roosevelt | 6 | +8.2 ± 3.0 | 58% | 61% | 92% |
| Captured T-26 | Mannerheim | 4 | +8.2 ± 2.8 | 56% | 58% | 96% |
| Panzer III | Rommel | 3 | +7.9 ± 2.8 | 50% | 50% | 100% |
| Armored Car | Rommel | 1 | +7.4 ± 2.8 | 50% | 50% | 99% |
| Air Strike | Churchill | 3 | +6.9 ± 2.9 | 53% | 52% | 98% |
| Operation Overlord | Roosevelt | 8 | +6.7 ± 3.1 | 57% | 71% | 69% |
| Katyusha Battery | Zhukov | 5 | +6.6 ± 2.8 | 54% | 53% | 95% |
| Lancaster Bomber | Churchill | 6 | +6.2 ± 2.8 | 53% | 55% | 95% |
| Conscript Squad | Zhukov | 1 | +6.1 ± 2.8 | 53% | 53% | 98% |
| Cruiser | Mannerheim | 6 | +5.7 ± 3.1 | 56% | 59% | 92% |
| Medium Bomber | Mannerheim | 5 | +5.4 ± 2.8 | 55% | 55% | 96% |
| Rifle Squad | Yamamoto | 1 | +5.1 ± 2.9 | 52% | 52% | 97% |
| Direct Hit | Churchill | 5 | +5.1 ± 3.0 | 54% | 54% | 92% |
| Kate Torpedo Bomber | Yamamoto | 3 | +5.1 ± 2.8 | 51% | 51% | 99% |
| A6M Zero | Yamamoto | 2 | +4.7 ± 2.8 | 51% | 52% | 97% |
| Molotov Cocktail | Mannerheim | 1 | +4.7 ± 2.8 | 54% | 53% | 97% |
| Artillery Barrage | Churchill | 4 | +4.5 ± 3.0 | 53% | 54% | 90% |
| Sissi Rangers | Mannerheim | 3 | +4.2 ± 2.8 | 54% | 54% | 100% |
| Fortify | Mannerheim | 2 | +4.2 ± 2.9 | 54% | 55% | 97% |
| Forced March | Rommel | 1 | +3.9 ± 2.8 | 49% | 58% | 82% |
| Brewster Squadron | Mannerheim | 3 | +3.7 ± 2.8 | 53% | 54% | 96% |
| Simo Häyhä | Mannerheim | 5 | +3.7 ± 3.2 | 55% | 55% | 93% |
| Ski Patrol | Mannerheim | 1 | +3.2 ± 2.8 | 53% | 53% | 99% |
| Destroyer | Churchill | 4 | +3.1 ± 3.0 | 52% | 55% | 89% |
| Cruiser | Yamamoto | 6 | +3.0 ± 3.1 | 51% | 52% | 88% |
| USS Enterprise | Roosevelt | 8 | +2.9 ± 3.1 | 54% | 62% | 73% |
| Motorcycle Scout | Yamamoto | 1 | +2.9 ± 2.9 | 51% | 51% | 96% |
| M4 Sherman | Roosevelt | 3 | +2.9 ± 2.8 | 53% | 54% | 98% |
| Shock Army | Zhukov | 5 | +2.7 ± 2.8 | 52% | 52% | 95% |
| Motorcycle Scout | Roosevelt | 1 | +2.5 ± 2.9 | 54% | 54% | 94% |
| Air Strike | Yamamoto | 3 | +2.3 ± 2.9 | 50% | 48% | 90% |
| Light Tank | Rommel | 3 | +2.1 ± 2.9 | 48% | 48% | 97% |
| Field Officer | Zhukov | 4 | +1.7 ± 2.8 | 51% | 55% | 82% |
| Medium Tank | Rommel | 4 | +1.7 ± 3.1 | 48% | 47% | 95% |
| Motorcycle Scout | Rommel | 1 | +1.5 ± 2.8 | 48% | 47% | 99% |
| Partisans | Zhukov | 2 | +1.4 ± 2.8 | 51% | 51% | 99% |
| Entrenched Infantry | Rommel | 3 | +1.4 ± 2.9 | 48% | 46% | 94% |
| Entrenched Infantry | Roosevelt | 3 | +1.3 ± 2.8 | 53% | 53% | 99% |
| Rifle Squad | Roosevelt | 1 | +1.2 ± 2.9 | 53% | 53% | 98% |
| Veteran Infantry | Rommel | 2 | +1.2 ± 2.9 | 48% | 47% | 97% |
| Tiger I | Rommel | 7 | +1.1 ± 3.1 | 48% | 43% | 75% |
| Artillery Barrage | Roosevelt | 4 | +1.0 ± 2.8 | 53% | 50% | 88% |
| Home Guard | Churchill | 1 | +1.0 ± 2.9 | 50% | 51% | 98% |
| 88 mm Gun | Rommel | 4 | +0.8 ± 2.8 | 47% | 46% | 89% |
| Night Witches | Zhukov | 3 | +0.7 ± 2.8 | 50% | 50% | 99% |
| Rifle Squad | Zhukov | 1 | +0.5 ± 2.9 | 50% | 50% | 96% |
| Medium Bomber | Yamamoto | 5 | +0.5 ± 2.8 | 49% | 49% | 96% |
| P-51 Mustang | Roosevelt | 4 | +0.4 ± 2.8 | 52% | 56% | 90% |
| Stuka | Rommel | 4 | +0.4 ± 2.8 | 47% | 46% | 98% |
| Heavy Tank | Mannerheim | 6 | +0.3 ± 3.2 | 52% | 57% | 85% |
| Mannerheim Line | Mannerheim | 3 | +0.2 ± 2.8 | 52% | 51% | 97% |
| Veteran Infantry | Zhukov | 2 | +0.2 ± 2.9 | 50% | 50% | 96% |
| Destroyer | Roosevelt | 4 | +0.2 ± 2.8 | 52% | 51% | 91% |
| Veteran Infantry | Churchill | 2 | +0.0 ± 2.9 | 50% | 53% | 92% |
| Field Officer | Rommel | 4 | -0.1 ± 3.1 | 47% | 47% | 88% |
| Heavy Tank | Zhukov | 6 | -0.1 ± 3.1 | 50% | 52% | 82% |
| Artillery Barrage | Zhukov | 4 | -0.5 ± 3.1 | 50% | 44% | 84% |
| Veteran Infantry | Mannerheim | 2 | -0.6 ± 2.8 | 52% | 53% | 89% |
| Anti-Tank Gun | Churchill | 4 | -1.0 ± 3.0 | 49% | 57% | 70% |
| Long Lance Torpedo | Yamamoto | 2 | -1.1 ± 2.8 | 48% | 50% | 96% |
| Artillery Barrage | Mannerheim | 4 | -1.1 ± 3.2 | 51% | 46% | 88% |
| Flak Battery | Mannerheim | 3 | -1.1 ± 2.8 | 51% | 51% | 84% |
| Destroyer | Mannerheim | 4 | -1.2 ± 3.2 | 51% | 49% | 94% |
| Commandos | Churchill | 2 | -1.4 ± 2.9 | 50% | 52% | 95% |
| Air Strike | Roosevelt | 3 | -1.4 ± 2.8 | 52% | 51% | 95% |
| Lotta Svärd Medics | Mannerheim | 2 | -1.4 ± 2.8 | 51% | 52% | 95% |
| Afrika Korps | Rommel | 5 | -1.4 ± 2.8 | 46% | 45% | 93% |
| Sharpshooter | Rommel | 2 | -1.6 ± 2.8 | 46% | 45% | 96% |
| Field Medic | Churchill | 2 | -1.6 ± 2.8 | 49% | 51% | 95% |
| Entrenched Infantry | Zhukov | 3 | -1.7 ± 2.9 | 49% | 49% | 100% |
| Ura! | Zhukov | 2 | -1.7 ± 2.9 | 49% | 67% | 62% |
| Air Strike | Zhukov | 3 | -1.7 ± 2.8 | 49% | 48% | 96% |
| Submarine I-19 | Yamamoto | 3 | -1.8 ± 2.8 | 48% | 48% | 94% |
| Field Medic | Yamamoto | 2 | -1.8 ± 2.9 | 48% | 47% | 98% |
| Rifle Squad | Mannerheim | 1 | -2.0 ± 2.9 | 50% | 50% | 95% |
| Night Action | Yamamoto | 2 | -2.2 ± 2.9 | 47% | 51% | 87% |
| Artillery Barrage | Rommel | 4 | -2.2 ± 3.1 | 45% | 38% | 82% |
| HMS Warspite | Churchill | 8 | -2.3 ± 3.0 | 48% | 60% | 77% |
| Strafing Run | Yamamoto | 2 | -2.3 ± 2.8 | 48% | 46% | 86% |
| Machine-Gun Nest | Churchill | 2 | -2.5 ± 2.8 | 48% | 50% | 83% |
| T-34 | Zhukov | 3 | -2.6 ± 2.8 | 49% | 49% | 95% |
| Dawn Raid | Yamamoto | 4 | -2.8 ± 2.8 | 47% | 51% | 90% |
| Yamato | Yamamoto | 9 | -2.9 ± 3.2 | 47% | 49% | 48% |
| Fighter Patrol | Yamamoto | 2 | -3.1 ± 2.9 | 47% | 50% | 81% |
| Strafing Run | Zhukov | 2 | -3.2 ± 2.9 | 48% | 47% | 87% |
| Heavy Tank | Churchill | 6 | -3.3 ± 2.8 | 48% | 57% | 85% |
| Operation Bagration | Zhukov | 6 | -3.4 ± 3.1 | 48% | 92% | 38% |
| Anti-Tank Gun | Zhukov | 4 | -3.5 ± 3.2 | 48% | 48% | 78% |
| Medium Tank | Zhukov | 4 | -3.5 ± 2.8 | 48% | 49% | 90% |
| Decisive Battle | Yamamoto | 4 | -3.7 ± 2.8 | 47% | 41% | 74% |
| Quartermaster | Yamamoto | 2 | -3.8 ± 2.9 | 46% | 46% | 89% |
| Liberty Ship | Roosevelt | 3 | -4.2 ± 2.8 | 51% | 52% | 85% |
| Carrier Akagi | Yamamoto | 5 | -4.5 ± 2.8 | 47% | 48% | 82% |
| Medium Tank | Roosevelt | 4 | -4.6 ± 3.1 | 49% | 52% | 81% |
| Motti Tactics | Mannerheim | 3 | -5.1 ± 2.9 | 49% | 44% | 88% |
| Desert Rats | Churchill | 4 | -5.2 ± 2.8 | 47% | 56% | 75% |
| Relentless Advance | Rommel | 3 | -5.3 ± 2.8 | 45% | 67% | 46% |
| Veteran Infantry | Roosevelt | 2 | -5.4 ± 2.8 | 50% | 50% | 99% |
| Torpedo Boat | Churchill | 2 | -6.1 ± 2.8 | 46% | 53% | 67% |
| Siberian Reserves | Zhukov | 3 | -6.3 ± 2.8 | 48% | 46% | 83% |
| Cruiser | Churchill | 6 | -7.0 ± 2.8 | 47% | 62% | 71% |
| Spitfire Squadron | Churchill | 3 | -7.2 ± 2.9 | 47% | 59% | 63% |
| Machine-Gun Nest | Roosevelt | 2 | -7.6 ± 2.8 | 49% | 44% | 83% |
| Deep Winter | Mannerheim | 4 | -7.8 ± 3.2 | 46% | 27% | 67% |
| Torpedo Boat | Mannerheim | 2 | -8.0 ± 2.9 | 46% | 42% | 63% |
| Bletchley Park | Churchill | 5 | -8.7 ± 2.8 | 45% | 48% | 89% |
| Machine-Gun Nest | Yamamoto | 2 | -8.9 ± 2.8 | 43% | 41% | 91% |
| Devil's Gardens | Rommel | 2 | -9.7 ± 2.8 | 43% | 40% | 92% |
| Captured Fuel | Rommel | 2 | -10.0 ± 2.8 | 43% | 38% | 81% |
| War Bonds | Roosevelt | 2 | -11.4 ± 2.8 | 45% | 40% | 0% |
| Production Line | Roosevelt | 3 | -13.3 ± 2.9 | 44% | 45% | 14% |
