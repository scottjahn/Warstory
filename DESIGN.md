# Warstory: game design

Status: agreed 21 December 2026. How the numbers measure up is in [`BALANCE.md`](BALANCE.md).

| Document | What it covers |
| --- | --- |
| `DESIGN.md` (this file) | Rules, leaders, modes, screens |
| [`CARDS.md`](CARDS.md) | The full first card list, card pricing, starter decks |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Code structure, server, hosting, testing |
| [`MILESTONES.md`](MILESTONES.md) | What gets built in what order, and how you test each step |

## 1. The game in short

Two leaders from history fight a card battle. Each has a 30-card deck, drawn from cards only they can use plus a
common pool. You get one more Supply each turn to spend on units and operations. Reduce the enemy leader to 0 life to
win. A game should take about 10 minutes on a phone held in one hand.

**What makes it Warstory:**

1. **The leader is the deck.** Every leader has their own cards and their own ability, and plays differently.
2. **History you can feel in the rules.** Mannerheim ambushes, Zhukov buries you in reserves, Rommel strikes first.
3. **Phone first.** Everything works in portrait with one thumb, and also on a desktop browser.
4. **Everything is unlocked.** No packs, no currency, no accounts.

Each era is a **Story**: a set of leaders, cards and a solo campaign. WW2 is the first Story. I read "prioritise the
WW2 story" that way: WW2 leaders and cards come first, and the campaign follows once the game itself is fun.

## 2. Decisions

Agreed on 21 December 2026. The alternatives stay listed in case play testing changes our minds.

| # | Question | Decision | Alternatives |
| --- | --- | --- | --- |
| 1 | Name of the currency | **Supply** | Logistics, War Effort, Command Points, Industry |
| 2 | Name of the leader ability | **Directive** | Command, Doctrine, Signature Order |
| 3 | Name of effect cards | **Operations** | Orders, Tactics, Events |
| 4 | Keyword for attacking at once | **Blitz** (fits on a phone card, and works for other eras) | Blitzkrieg, Vanguard, Charge |
| 5 | Axis leaders | **Rommel, Yamamoto, Mannerheim** | Swap in Giovanni Messe (Italy) if you want only full Axis members; see section 5 |
| 6 | Allied leaders | **Churchill, Roosevelt, Zhukov** | Swap in de Gaulle or Eisenhower |
| 7 | Is Supply capped? | **Yes, at 10** | No cap, or a lower one for shorter games |
| 8 | Can units shield their leader? | **Yes, with the Guard keyword.** This bends your "any target" rule | No Guard: pure racing, and defensive leaders lose their identity |
| 9 | Most units in play per side | **6**, the most that stay thumb-sized across a phone | 5 or 7 |
| 10 | Starting life | **22** (30 until version 0.4, 25 until 0.7) | 20 for faster games |
| 11 | Online play | **Live games** with a turn timer | Also turn-a-day games with notifications, as Accord has (on the later list) |
| 12 | Can leaders from different eras fight? | **Yes**, once a second era exists | Keep eras apart |

## 3. Rules

### Setup

- Each player brings a leader and a deck of exactly **30 cards**: at most 2 copies of a card, and 1 of an Elite card.
- Leaders start at **22 life**, which is also the most they can have.
- A coin flip decides who goes first. The first player draws 3 cards. The second draws 4 and also gets a **Reserve
  Crate** (costs 0: give a friendly unit +1/+2) to make up for going second.
- Each player may swap any of their opening cards once.

### Your turn

1. **Supply.** Your maximum goes up by 1, to at most 10, and your Supply refills to it. You have 1 on your first turn.
   Supply left at the end of the turn is lost.
2. **Draw** a card.
3. **Act**, in any order and as often as you can afford:
   - play a card by paying its Supply cost
   - attack with units that are ready
   - use your leader's Directive (once per turn)
4. **End your turn.**

### Units and combat

- A unit has **Strength** (the damage it deals) and **Toughness** (the damage it can take).
- A unit cannot attack on the turn it is deployed, unless it has **Blitz**. After that it can attack once per turn.
- An attacker chooses its target: any enemy unit or the enemy leader. An enemy unit with **Guard** must be attacked
  first.
- When a unit attacks a unit, both deal damage equal to their Strength to each other **at the same time**.
- When a unit attacks the leader, the leader deals no damage back.
- **Damage stays** on a unit until it is repaired. A unit whose remaining Toughness is 0 or less is destroyed.

Example: a Light Tank (3/2) attacks Veteran Infantry (2/3). The infantry takes 3 and the tank takes 2, so both are
destroyed.

### Winning

- A leader at 0 life or less is eliminated and the game ends. If both fall at the same moment it is a draw.
- A player may concede at any time.
- **Attrition:** drawing from an empty deck damages your leader instead: 1 the first time, then 2, then 3, and so on.
  Every game therefore ends.

### Limits

- **6 units** per side. With a full board you cannot play a unit card, and extra units made by effects are lost.
- **8 cards** in hand. A card drawn with a full hand is shown to both players and discarded.

### Keywords

Kept short, because a phone card has little room. Tapping a keyword in the game shows its meaning.

| Keyword | Meaning |
| --- | --- |
| **Blitz** | Can attack on the turn it is deployed. |
| **Guard** | Enemy units must attack this before any target without Guard. Operations and Directives ignore Guard. |
| **Ambush** | When attacked, deals its damage first. If that destroys the attacker, it takes none back. |
| **Bombard** | Takes no damage back when it attacks. |
| **Overrun** | When it attacks a unit, damage beyond what was needed to destroy it hits the enemy leader. |
| **Armor 1** (or 2) | Every hit on this deals that much less damage, but never less than 1. |
| **Dug In** | Ignores the first damage it would take. |
| **Concealed** | Enemies cannot attack or choose this until it attacks. Random effects and effects on "all" still reach it. |
| **Deploy:** | Happens when you play this from your hand. |
| **Last Stand:** | Happens when this is destroyed. |
| **Suppressed** | A condition, not a skill: the unit cannot attack during its owner's next turn. |
| **Land** | Any Infantry, Tank or Artillery unit. |

### Fine print

These settle the cases that otherwise become bugs.

- **Deploy effects that need a target** can be skipped, so a unit never has to hurt your own side to arrive. With no
  valid target the effect is skipped anyway. An operation that needs a target cannot be played without one.
- **Order of events:** damage is dealt, then all destroyed units leave together, then their Last Stands happen: the
  active player's first, in the order the units were deployed.
- **Guard and Concealed together:** Guard does nothing while the unit is Concealed.
- **Effects at the end of your turn** are not attacks, so they do not give a Concealed unit away.
- **Bombard against Ambush:** Bombard wins, because the attacker takes no damage back.
- **Dug In against Armor:** Dug In uses itself up on the whole hit.
- **Gaining Blitz** does not let a unit attack twice in a turn.
- **Cheaper cards:** nothing can take a card below 1 Supply (a card printed at 0 stays 0).
- **"Your next unit costs less"** waits, for many turns if need be, for a unit you play from your hand. That unit uses it up
  even if it saves nothing. Two of the same kind do not add up, but one for any unit and one for a Tank do.
- **Making cards in hand cheaper** changes only the cards you hold at that moment, and does add up.
- **A higher maximum Supply** gives nothing extra this turn, and never goes past 10.
- **More Directive damage** is added to its one hit, so Armor counts once. Every unit that gives it counts.
- **A card or Directive that could do nothing at all for your side** cannot be used: calling up a unit with no room for it, a
  discount while the same one waits, a higher maximum at 10. Then nobody wastes Supply by accident.
- **"This turn"** ends with the current turn. **"Until your next turn"** ends when your next turn starts.
- **Toughness gained** adds to both current and maximum. Restoring life never goes above the maximum.
- **Strength** never counts as less than 0, and a unit with 0 Strength cannot attack.
- **Supply gained for one turn** may go above your maximum, even at 10.
- **Swapped opening cards** go back into the deck after the new ones are drawn, so the same card cannot come straight
  back. The Reserve Crate arrives after swapping and cannot be swapped.
- **Returning a unit to hand** resets it: damage, bonuses and conditions are gone.
- **Random effects** with nothing to hit do nothing.

## 4. Cards

- **Units** stay in play. Each has a type: Infantry, Tank, Artillery, Air or Naval. The first three together are **Land**.
  Types do nothing alone; other cards refer to them, and every type has a common card that hunts it.
- **Operations** happen once and are discarded.
- **Elite** cards are famous units, one per deck. Each leader has one.
- **Pools:** each leader has 10 cards nobody else can use. Everyone shares 32 common WW2 cards. That is **92 cards** at
  launch. All of them are in [`CARDS.md`](CARDS.md).

A leader's own cards fill at most 19 of the 30 places, so every deck needs at least 11 common cards. That keeps deck
building meaningful with a small first set. More leader cards can be added later without changing any rule.

### Building a deck

- A leader can have any number of saved decks beside the starter deck, which itself never changes.
- A deck is kept as it is built, finished or not. One that breaks a rule cannot start a battle, and always says why.
- A **deck code** is a deck as a short text, such as `WS-040GG0G7…`. It can be pasted with the message around it. A code
  works for ever: later versions of the game give the same deck, or say what is no longer allowed in it.

## 5. WW2 leaders

### The line-up

Every Directive costs 2 Supply and can be used once per turn.

| Leader | Side | Style | Directive |
| --- | --- | --- | --- |
| **Winston Churchill**, United Kingdom | Allies | Endure, then win late: Guards, repairs, tough units | **Never Surrender:** Give a friendly unit +0/+1 and Guard. |
| **Franklin D. Roosevelt**, United States | Allies | Out-produce: extra Supply, cheaper units, big finishers | **Lend-Lease:** Your next unit costs 2 less. Waits until used; does not stack. |
| **Georgy Zhukov**, Soviet Union | Allies | Mass: many small units, then one great offensive | **Call Up Reserves:** Deploy a 1/1 Conscript. |
| **Erwin Rommel**, Germany | Axis | Speed: Blitz, cheap attackers, ends games early | **Flanking Strike:** A friendly unit gets +1 Strength and Blitz this turn. |
| **Isoroku Yamamoto**, Japan | Axis | Precision: aircraft, warships, direct damage | **Carrier Strike:** Deal 1 damage to an enemy unit or the enemy leader. |
| **Gustaf Mannerheim**, Finland | Co-belligerent | Trap: ambushes, winter, slowing the enemy down | **Whiteout:** An enemy unit gets −2 Strength until your next turn. |

Lend-Lease is the one way to carry Supply into the next turn, which is Roosevelt's whole character: spare Supply now
becomes a bigger unit later.

### Why these people

The rule is: **no leader who is mainly remembered for terror
or war crimes.** That rules out Hitler, Stalin, Mussolini and Tojo, and it is why a general stands for the Soviet Union while
Churchill and Roosevelt, as heads of government, stand for their own countries.

- **Rommel** is the most familiar German commander, and his desert war suits a fast deck. He is not a clean choice: he
  served the Nazi regime loyally for years, and his "good German" image was partly built after the war. His page in the
  game should say so.
- **Yamamoto** planned Pearl Harbor and Midway, although he had argued against war with the United States.
- **Mannerheim** is the exception on the Axis side. Finland fought beside Germany against the Soviet Union but never joined the
  Tripartite Pact, and in 1944 it turned on the German troops in Lapland. The game labels him "Co-belligerent". He
  is here because his play style is the most distinct of the options.

### On the bench

| Leader | Side | Idea |
| --- | --- | --- |
| Charles de Gaulle, Free France | Allies | Resistance: Concealed units and sabotage |
| Dwight D. Eisenhower, United States | Allies | Combined arms: rewards playing different unit types |
| Władysław Sikorski, Poland | Allies | Exile: units that return to hand and come back stronger |
| Giovanni Messe, Italy | Axis | Holding on: gets stronger as his own life falls |
| Hans Langsdorff, Germany | Axis | Commerce raider: attacks the enemy's Supply. Known for sparing merchant crews |

### Handling the history

- No swastikas, SS units or Rising Sun flags. Use the marks painted on the vehicles instead: the Balkenkreuz, the plain
  red disc, stars and roundels. Finland's forces marked theirs with a swastika until 1945, so it has the blue cross of its
  flag here.
- No cards about atrocities, camps or attacks on civilians.
- No living people as leaders, in any era. For modern settings use an invented leader.
- Each leader and card has a short factual note, checked against a source before release.
- Nobody is mocked and nobody is celebrated for the cause they served.

## 6. Ways to play

| Mode | What it is | Milestone |
| --- | --- | --- |
| **Learn to play** | A first battle that teaches the rules, one move at a time | 10 |
| **Skirmish** | One game against the computer: pick both leaders and a difficulty | 2, improved in 4 |
| **Online** | A live game by invite link or code, or against the next person waiting | 6 |
| **Campaign** | A series of battles from one leader's war, each with its own special rule | 8 |

**Computer opponent.** Easy makes human mistakes, Normal plays sensibly, Hard plans its whole turn and thinks about your
reply. None of them can see your hand or either deck's order, and none gets extra Supply. The main menu offers your last
choice again.

**Online.** No accounts, as in Accord: your browser holds a private key to your seat. The battle begins once both players are
connected. A turn has a 90-second timer. If your connection drops, the game waits for you up to the timer and you rejoin
where you were. When the timer runs out your turn ends as it stands, and missing two turns in a row loses the game. Both
choose their opening cards at the same time, against one timer; whoever runs out keeps theirs, which does not count as a missed
turn. In a quick match neither player sees the other's name. There is no chat. Eight fixed, friendly phrases take its place, one
every four seconds at most, and either player can mute the other's.

**Learn to play.** An ordinary battle, Churchill against Rommel, with a chosen deal, in which Rommel has only 12 life. While a lesson is
about one move, only that move can be made, a ring shows where, and the words say it too. The enemy follows a script. After the
last lesson both sides are on their own, and the battle is played to its end. It takes about five minutes. It is not saved, so a battle
in progress is still there afterwards.

**Campaign.** Five battles for each of the six leaders, each with rules that capture the event. Churchill's as an example:

| Battle | Special rule |
| --- | --- |
| 1. Dunkirk, 1940 | Win by holding out for 8 enemy turns. |
| 2. Battle of Britain, 1940 | The enemy's Air units cost 1 less; yours have Ambush. |
| 3. Tobruk, 1941 | You start with two Guards in play and draw a card only on every second turn. |
| 4. El Alamein, 1942 | The enemy starts with a strong board but has at most 5 Supply. |
| 5. Normandy, 1944 | Naval units are in play for you; the enemy has a line of Dug In units. |

Before each battle there is a short scene, and after it a short note on what really happened. Nothing is locked, and any
deck of that leader will do. The full rules of each battle, and the format, are in [`CAMPAIGN.md`](CAMPAIGN.md).

How a battle's own rules work, exactly:

- **Holding out** is won at the end of the enemy's last turn. A leader who falls during that turn has still lost.
- **Units in play from the start** can attack on their side's first turn. They do not come out of the deck.
- **A keyword given to a type** goes to every unit of that type as it comes into play, whether from hand, from the start or
  through a card. After a return to hand the unit gets it again.
- **A type that always costs less** adds up with other discounts, and a unit still never costs less than 1.
- **Drawing only on every second turn** starts with a card on the first turn. A turn without a draw does no Attrition damage.
- **Starting life** and **the most Supply** are limits too: nothing restores or raises past them.

## 7. Screens

Main menu, leader with biography and decks, deck builder, battle, battle result, campaign map, online lobby, rules and
keywords, settings. The battle never scrolls; the others may. The device's Back button goes back a screen.

### The deck builder

One card to a row, with its text, so that nothing has to be opened to be read. A row is dark until the card is in the
deck and then looks like paper. The cost curve is also the cost filter: tap a column to see only those cards. The count
stays on screen at the top.

### The battle screen on a phone

Designed for 360 × 560, which is a small phone with the browser's bars showing. Larger screens get more room and a side
panel with the battle log.

```
+---------------------------------------+
| [Rommel, life 24]  6/6  h5  d18  [=]  |  Enemy leader, Supply, hand, deck, menu with the log
+---------------------------------------+
| [3/2] [4/3] [2/3]                     |  Enemy units, up to 6
+---------------------------------------+
| What you picked up,  [PLAY]  [END   ] |  Also shows the card the enemy is playing
| and what it does             [ TURN ] |
+---------------------------------------+
| [1/3] [2/5] [4/4] [3/2]               |  Your units, up to 6
+---------------------------------------+
| [Churchill, life 19] 4/6 d17 [Direct] |  You: Supply, deck, Directive
+---------------------------------------+
| [card] [card] [card] [card] [card]    |  Your hand, up to 8, side by side
+---------------------------------------+
```

You always see your hand, both boards, and for both players: life, Supply, deck size and hand size. You never see what
is in the enemy's hand, only how many cards it holds.

### Touch

- **Tap a card** to read it in the middle strip. **Drag it to the board**, or tap Play, to play it.
- **Tap one of your units** or a card that needs a target, and the legal targets light up. **Tap a target**, or drag to
  it, to go ahead.
- **Before you commit**, every lit target shows the result: damage each way, and which units would be destroyed.
- **A card about to hurt your own unit** asks for a second tap.
- **Long-press anything**, or tap its text in the middle strip, to read it in full, including keyword meanings.
- **Where chance decides**, the strip says so and nothing is guessed.
- What you can afford or use glows. End Turn glows when nothing useful is left to do.
- Nothing depends on hovering. Desktop adds hover previews and keys as a bonus.

### Accessibility

- Touch targets are at least 44 pixels, and colour is never the only signal.
- Text has a contrast of at least 4.5 to 1, and the edges of buttons and fields 3 to 1.
- The text follows the device's text size, and every page works down to 280 pixels wide.
- A setting reduces motion. Without it the game does what the device asks for.
- **Keyboard:** the arrows move over the board, Enter picks up and uses, Escape puts back. Whatever is picked up takes you to
  its targets or to Play, and you never lose your place when a card or unit goes away.
- **Screen readers:** every card, unit and button says what it is and what it does right now. What happens in a battle is read out
  as it is shown.

### Look and sound

Wartime poster style: flat shapes, few colours, bold type. Each leader has a colour and an emblem. On the
board every unit is a 3D model in its leader's colour with ink lines around it, and every operation and Directive is acted out;
the flat board is one setting away. Strength is green and Toughness is red.

- **Pictures** on the cards and of the leaders are drawn from the same models, so everything is in one style and no licence has to
  be checked. The sign for the unit type stays in the corner.
- **Tables:** each side of the board has its leader's ground and pattern, such as hedges, desert or snow.
- **Sounds and music** are made by the program. There is a piece for the menus and one for battles. Volumes run from 0 to 10,
  apart for sounds and music, and nothing is heard before the first tap.
- **Vibration** where the device has it, when your leader or units are hit.
- **History:** looking at a card closely shows a sentence or two about the real thing, and where that was checked.

## 8. What "balanced" means

Measured by computer-against-computer games, the way Accord does it:

- Every leader wins 45% to 55% of games overall.
- No pairing is worse than 40/60.
- The player going first wins 47% to 53%.
- The middle game lasts 7 to 10 turns each.
- Fewer than 2% of games reach Attrition damage.

All of this has to hold for the Normal and for the Hard computer player. They play the same decks differently: decks that
were even on Hard gave Roosevelt 57% of games on Normal and Rommel 42%.

If games run long or short, change starting life first (decision 10), because it touches no card.

## 9. Later Stories

| Era | Possible leaders | New idea it could bring |
| --- | --- | --- |
| Cold War | John F. Kennedy, Nikita Khrushchev | A shared Tension track: push too far and both sides lose |
| Modern | Invented leaders only | Drones, cyber operations |
| Napoleonic | Napoleon, Wellington | Formations: where a unit stands matters |
| Ancient | Hannibal, Scipio, Cleopatra | Mercenaries: cards that change sides |

## 10. Closest existing game

**KARDS** is a WW2 card game with nations instead of leaders and a contested front line. Warstory differs through its
leaders, open targeting with no front line, several eras, and having no collection to buy. Some keywords (Blitz, Guard,
Ambush) are the same ordinary words KARDS uses; rename them if you want more distance.
