# Warstory: WW2 card list

Status: agreed as a first draft, 21 December 2026; four cards that hunt a type were added on 22 December. 92 cards: 32
common, and 10 for each of the six leaders. All are in the game since 23 December. The numbers follow the pricing guide at
the end. The game reads `src/content/cards.json`: change a card in both places; a test compares them.

**S/T** is Strength/Toughness. Keywords are explained in [`DESIGN.md`](DESIGN.md#keywords). A **★** marks an Elite card
(one per deck). Everything else allows two copies.

## Common cards

Any WW2 leader can use these.

### Units

| Card | Cost | Type | S/T | Keywords | Text |
| --- | --- | --- | --- | --- | --- |
| Rifle Squad | 1 | Infantry | 1/2 | | |
| Combat Engineers | 1 | Infantry | 1/1 | | Deploy: Deal 1 damage to a unit. |
| Motorcycle Scout | 1 | Infantry | 1/1 | Blitz | |
| Veteran Infantry | 2 | Infantry | 2/3 | | |
| Machine-Gun Nest | 2 | Infantry | 1/3 | Guard | |
| Field Medic | 2 | Infantry | 1/3 | | Deploy: Restore 2 life to a friendly unit or your leader. |
| Quartermaster | 2 | Infantry | 1/1 | | Deploy: Draw a card. |
| Fighter Patrol | 2 | Air | 2/1 | Blitz | |
| Sharpshooter | 2 | Infantry | 1/2 | | Deploy: Deal 2 damage to an enemy Infantry unit. |
| Torpedo Boat | 2 | Naval | 2/1 | | Deploy: Deal 4 damage to an enemy Naval unit. |
| Light Tank | 3 | Tank | 3/2 | Blitz | |
| Field Gun | 3 | Artillery | 3/2 | Bombard | |
| Mortar Team | 3 | Artillery | 2/3 | | Deploy: Suppress an enemy unit. |
| Entrenched Infantry | 3 | Infantry | 2/2 | Guard, Dug In | |
| Flak Battery | 3 | Artillery | 2/3 | | Deploy: Deal 3 damage to an enemy Air unit. |
| Medium Tank | 4 | Tank | 4/3 | Armor 1 | |
| Anti-Tank Gun | 4 | Artillery | 3/3 | | Deploy: Deal 3 damage to an enemy Tank. |
| Field Officer | 4 | Infantry | 3/4 | | Deploy: Your other units get +1 Strength this turn. |
| Destroyer | 4 | Naval | 3/5 | Guard | |
| Medium Bomber | 5 | Air | 4/4 | | Deploy: Deal 2 damage to an enemy unit. |
| Heavy Tank | 6 | Tank | 6/5 | Armor 1 | |
| Cruiser | 6 | Naval | 5/6 | Bombard | |
| Battleship | 8 | Naval | 7/8 | Bombard | |

### Operations

| Card | Cost | Text |
| --- | --- | --- |
| Field Repairs | 1 | Restore 5 life to a friendly unit or your leader. |
| Forced March | 1 | A friendly unit gets +4 Strength this turn. |
| Fortify | 2 | Give a friendly unit +1/+3 and Guard. |
| Smoke Screen | 2 | Suppress two random enemy units. |
| Strafing Run | 2 | Deal 3 damage to an enemy Land unit. |
| Air Strike | 3 | Deal 4 damage to a unit. |
| Requisition | 3 | Draw 2 cards. |
| Artillery Barrage | 4 | Deal 2 damage to all enemy units. |
| Direct Hit | 5 | Destroy an enemy unit. |

## Churchill: United Kingdom

*Never Surrender (2): Give a friendly unit +0/+1 and Guard.* Survive the early attack, then win with units that are hard
to remove.

| Card | Cost | Type | S/T | Keywords | Text |
| --- | --- | --- | --- | --- | --- |
| Home Guard | 1 | Infantry | 1/2 | Guard | |
| Commandos | 2 | Infantry | 2/3 | Concealed | |
| Operation Dynamo | 2 | Operation | | | Return a friendly unit to your hand. It costs 2 less. |
| Spitfire Squadron | 3 | Air | 3/2 | Blitz, Ambush | |
| Desert Rats | 4 | Tank | 4/4 | Overrun | |
| Matilda II | 4 | Tank | 2/5 | Guard, Armor 1 | |
| Their Finest Hour | 4 | Operation | | | Give your units +0/+2 and Guard. |
| Bletchley Park | 5 | Operation | | | Draw 3 cards. Restore 4 life to your leader. |
| Lancaster Bomber | 6 | Air | 4/5 | Bombard | Deploy: Deal 1 damage to all enemy units. |
| ★ HMS Warspite | 8 | Naval | 6/7 | Guard, Bombard | Deploy: Restore 4 life to your leader. |

## Roosevelt: United States

*Lend-Lease (2): Your next unit costs 2 less. Waits until used; does not stack.* Give up a little early on, then deploy
bigger units sooner than anyone else.

| Card | Cost | Type | S/T | Keywords | Text |
| --- | --- | --- | --- | --- | --- |
| War Bonds | 2 | Operation | | | Raise your maximum Supply by 1. |
| Production Line | 3 | Operation | | | Units in your hand cost 1 less. |
| Liberty Ship | 3 | Naval | 1/4 | | Deploy: Draw a card. |
| M4 Sherman | 3 | Tank | 3/4 | | Deploy: Your next Tank costs 1 less. |
| P-51 Mustang | 4 | Air | 4/3 | Blitz | |
| 101st Airborne | 4 | Infantry | 3/3 | Blitz, Dug In | |
| US Marines | 5 | Infantry | 4/5 | Dug In, Overrun | |
| B-17 Flying Fortress | 6 | Air | 4/6 | Bombard, Armor 1 | |
| Operation Overlord | 8 | Operation | | | Deploy three 3/3 GI Squads with Blitz. |
| ★ USS Enterprise | 8 | Naval | 5/8 | | At the end of your turn, deal 2 damage to a random enemy unit. |

## Zhukov: Soviet Union

*Call Up Reserves (2): Deploy a 1/1 Conscript.* Fill the board, trade units freely, and finish with one big attack.

| Card | Cost | Type | S/T | Keywords | Text |
| --- | --- | --- | --- | --- | --- |
| Conscript Squad | 1 | Infantry | 1/1 | | Last Stand: Deploy a 1/1 Conscript. |
| Partisans | 2 | Infantry | 2/2 | Concealed | Last Stand: Deal 1 damage to a random enemy unit. |
| Ura! | 2 | Operation | | | Your units get +2 Strength this turn. |
| Night Witches | 3 | Air | 2/3 | Concealed, Bombard | |
| T-34 | 3 | Tank | 3/3 | Armor 1 | |
| Siberian Reserves | 3 | Operation | | | Deploy three 1/1 Conscripts. |
| Katyusha Battery | 5 | Artillery | 3/4 | Bombard | Deploy: Deal 1 damage to all enemy units. |
| Shock Army | 5 | Infantry | 4/4 | | Deploy: Deploy two 1/1 Conscripts. |
| Operation Bagration | 6 | Operation | | | Your units get +3 Strength and Overrun this turn. |
| ★ Pavlov's House | 5 | Infantry | 2/7 | Guard | At the end of your turn, restore this to full Toughness. |

## Rommel: Germany

*Flanking Strike (2): A friendly unit gets +1 Strength and Blitz this turn.* Attack from the first turn and never let the
enemy settle.

| Card | Cost | Type | S/T | Keywords | Text |
| --- | --- | --- | --- | --- | --- |
| Armored Car | 1 | Tank | 1/2 | Blitz | |
| Panzergrenadiers | 2 | Infantry | 2/3 | | Has Blitz while you have a Tank in play. |
| Captured Fuel | 2 | Operation | | | Draw a card. If an enemy unit was destroyed this turn, draw 2 instead. |
| Devil's Gardens | 2 | Operation | | | Deal 2 damage to an enemy unit and Suppress it. |
| Panzer III | 3 | Tank | 3/3 | Blitz | |
| Relentless Advance | 3 | Operation | | | A friendly unit that has attacked this turn can attack again. |
| 88 mm Gun | 4 | Artillery | 4/2 | Ambush, Bombard | |
| Stuka | 4 | Air | 3/3 | | Deploy: Deal 2 damage to an enemy unit. |
| Afrika Korps | 5 | Infantry | 4/4 | | Your other units have +1 Strength. |
| ★ Tiger I | 7 | Tank | 6/5 | Armor 2, Overrun | |

## Yamamoto: Japan

*Carrier Strike (2): Deal 1 damage to an enemy unit or the enemy leader.* Pick targets carefully, strike hard from sea
and air, and win before the enemy recovers.

| Card | Cost | Type | S/T | Keywords | Text |
| --- | --- | --- | --- | --- | --- |
| A6M Zero | 2 | Air | 3/1 | Blitz | |
| Long Lance Torpedo | 2 | Operation | | | Deal 3 damage to an enemy unit or the enemy leader. |
| Night Action | 2 | Operation | | | Give a friendly unit +2/+1 and Concealed. |
| Kate Torpedo Bomber | 3 | Air | 3/2 | | Deploy: Deal 2 damage to an enemy unit or the enemy leader. |
| Submarine I-19 | 3 | Naval | 4/2 | Concealed | |
| Yukikaze | 4 | Naval | 3/5 | Dug In | |
| Decisive Battle | 4 | Operation | | | Deal 3 damage to all units, including yours. |
| Dawn Raid | 4 | Operation | | | Deal 3 damage to an enemy unit and 3 to the enemy leader. |
| Carrier Akagi | 5 | Naval | 3/6 | | Your Directive deals 1 more damage. |
| ★ Yamato | 9 | Naval | 8/8 | Bombard, Armor 1 | |

## Mannerheim: Finland

*Whiteout (2): An enemy unit gets −2 Strength until your next turn.* Make every enemy attack a bad deal, then pick off
what is left.

| Card | Cost | Type | S/T | Keywords | Text |
| --- | --- | --- | --- | --- | --- |
| Ski Patrol | 1 | Infantry | 2/1 | Ambush | |
| Molotov Cocktail | 1 | Operation | | | Deal 2 damage to a unit, or 4 if it is a Tank. |
| Lotta Svärd Medics | 2 | Infantry | 0/4 | | At the end of your turn, restore 1 life to your units and your leader. |
| Mannerheim Line | 3 | Infantry | 1/6 | Guard | |
| Sissi Rangers | 3 | Infantry | 4/3 | Ambush, Concealed | |
| Motti Tactics | 3 | Operation | | | Deal 3 damage to an enemy unit and Suppress it. |
| Brewster Squadron | 3 | Air | 3/4 | Ambush | |
| Captured T-26 | 4 | Tank | 4/4 | Armor 1 | |
| Deep Winter | 4 | Operation | | | Suppress all enemy units. |
| ★ Simo Häyhä | 5 | Infantry | 3/3 | Concealed | At the end of your turn, deal 2 damage to a random enemy unit. |

## Cards made by other cards

These cannot go in a deck.

| Card | Cost | Type | S/T | Keywords | Text |
| --- | --- | --- | --- | --- | --- |
| Conscript | 1 | Infantry | 1/1 | | |
| GI Squad | 3 | Infantry | 3/3 | Blitz | |
| Reserve Crate | 0 | Operation | | | Give a friendly unit +1/+2. |

## Starter decks

A ready deck for each leader, so nobody has to build one before playing.

**Churchill, "Hold the Line" (30):** 2 Home Guard, 2 Commandos, 2 Spitfire Squadron, 2 Desert Rats, 2 Matilda II, 2
Bletchley Park, 2 Lancaster Bomber, 1 HMS Warspite, 2 Veteran Infantry, 1 Machine-Gun Nest, 1 Field Medic, 1 Torpedo
Boat, 1 Anti-Tank Gun, 1 Destroyer, 2 Heavy Tank, 2 Cruiser, 2 Air Strike, 1 Artillery Barrage, 1 Direct Hit

**Rommel, "Desert Fox" (30):** 2 Armored Car, 2 Panzergrenadiers, 2 Captured Fuel, 2 Devil's Gardens, 2 Panzer III, 2
Relentless Advance, 2 88 mm Gun, 2 Stuka, 2 Afrika Korps, 1 Tiger I, 2 Motorcycle Scout, 1 Veteran Infantry, 2
Sharpshooter, 1 Light Tank, 1 Entrenched Infantry, 1 Medium Tank, 1 Field Officer, 1 Forced March, 1 Artillery Barrage

**Roosevelt, "Arsenal of Democracy" (30):** 1 War Bonds, 2 Liberty Ship, 2 M4 Sherman, 2 P-51 Mustang, 2 101st Airborne,
2 US Marines, 1 B-17 Flying Fortress, 1 Operation Overlord, 1 USS Enterprise, 1 Production Line, 1 Rifle Squad, 1
Motorcycle Scout, 2 Veteran Infantry, 2 Machine-Gun Nest, 2 Entrenched Infantry, 1 Medium Tank, 2 Destroyer, 2 Air
Strike, 2 Artillery Barrage

**Zhukov, "Deep Battle" (30):** 2 Conscript Squad, 2 Partisans, 1 Ura!, 2 Night Witches, 2 T-34, 2 Siberian Reserves, 2
Katyusha Battery, 2 Shock Army, 1 Operation Bagration, 1 Pavlov's House, 1 Rifle Squad, 1 Veteran Infantry, 1 Entrenched
Infantry, 2 Medium Tank, 1 Anti-Tank Gun, 2 Field Officer, 1 Heavy Tank, 1 Strafing Run, 2 Air Strike, 1 Artillery
Barrage

**Yamamoto, "Combined Fleet" (30):** 2 A6M Zero, 2 Long Lance Torpedo, 1 Night Action, 2 Kate Torpedo Bomber, 2
Submarine I-19, 2 Yukikaze, 2 Decisive Battle, 2 Dawn Raid, 2 Carrier Akagi, 1 Yamato, 1 Rifle Squad, 1 Motorcycle
Scout, 1 Machine-Gun Nest, 1 Field Medic, 1 Quartermaster, 1 Fighter Patrol, 2 Medium Bomber, 1 Cruiser, 2 Strafing Run,
1 Air Strike

**Mannerheim, "Winter War" (30):** 2 Ski Patrol, 2 Molotov Cocktail, 2 Lotta Svärd Medics, 2 Mannerheim Line, 2 Sissi
Rangers, 1 Motti Tactics, 2 Brewster Squadron, 2 Captured T-26, 1 Deep Winter, 1 Simo Häyhä, 1 Rifle Squad, 2 Veteran
Infantry, 1 Torpedo Boat, 2 Flak Battery, 1 Destroyer, 2 Medium Bomber, 1 Heavy Tank, 1 Cruiser, 1 Fortify, 1 Artillery
Barrage

## Pricing guide

A starting point for new cards. The balance runs in milestone 4 have the last word.

A card that costs **N** Supply is worth **2N + 1** points. Common cards should land within 1 point of that. A leader's
own cards may go up to 2 over, because they are the reason to pick that leader.

| Costs points | Points |
| --- | --- |
| 1 Strength or 1 Toughness | 1 |
| Guard, Ambush, Concealed, Overrun | 1 |
| Bombard, Dug In, Armor 1 | 2 |
| Armor 2 | 4 |
| Blitz | 1, plus half the unit's Strength, rounded down |
| Deal damage | 1.5 for each point of damage |
| Deal damage to one type only | 1 for each point of damage, or 0.5 for Naval, which few decks hold. Land counts in full |
| Deal damage to all enemy units | 4 for each point of damage |
| Draw a card | 3 |
| Restore life | 0.5 for each point of life |
| Suppress a unit | 2.5 |
| Deploy an extra unit | what that unit is worth |
| Strength for this turn only | 0.5 for each point |

## Checks on the history

### Cards, still to check

The card names come from general knowledge and must be checked against a source before release (milestone 10). Points to
look at first:

- **Night Witches** were the Soviet 588th Night Bomber Regiment, which flew light biplanes.
- **Devil's Gardens** were the minefields in front of El Alamein.
- **Captured T-26:** Finland used many tanks captured from the Red Army.
- **Yukikaze** was a destroyer known for surviving nearly every major battle it fought in.
- **P-51 Mustang** and other late-war equipment arrived after some of the leaders' famous battles. The set covers the whole
  war, so this is allowed.
- **Suicide attacks** are left out. They began in late 1944, after Yamamoto's death, and make poor material for a game.

### Sources for the biographies

The leaders' biographies in the game (`src/content/biographies.json`) were compared with these pages on 22 December 2026:

- **Winston Churchill:** his life, [Wikipedia](https://en.wikipedia.org/wiki/Winston_Churchill); the speech of 4 June 1940,
  [Hansard](https://api.parliament.uk/historic-hansard/commons/1940/jun/04/war-situation); how many died in the Bengal
  famine, [Wikipedia](https://en.wikipedia.org/wiki/Bengal_famine_of_1943)
- **Erwin Rommel:** his life, death and place under Hitler,
  [US Holocaust Memorial Museum](https://encyclopedia.ushmm.org/content/en/article/erwin-rommel) and
  [Wikipedia](https://en.wikipedia.org/wiki/Erwin_Rommel); how the "good German" picture was made,
  [Wikipedia](https://en.wikipedia.org/wiki/Rommel_myth)

And these on 23 December 2026:

- **Franklin D. Roosevelt:** his life and the criticism over refugees,
  [Wikipedia](https://en.wikipedia.org/wiki/Franklin_D._Roosevelt); what was sent to whom,
  [Wikipedia](https://en.wikipedia.org/wiki/Lend-Lease); the camps,
  [Wikipedia](https://en.wikipedia.org/wiki/Internment_of_Japanese_Americans)
- **Georgy Zhukov:** his life, [Wikipedia](https://en.wikipedia.org/wiki/Georgy_Zhukov); the losses,
  [Wikipedia](https://en.wikipedia.org/wiki/Operation_Mars)
- **Isoroku Yamamoto:** his life, [Wikipedia](https://en.wikipedia.org/wiki/Isoroku_Yamamoto); how many were killed,
  [Wikipedia](https://en.wikipedia.org/wiki/Attack_on_Pearl_Harbor)
- **Gustaf Mannerheim:** his life, [Wikipedia](https://en.wikipedia.org/wiki/Carl_Gustaf_Emil_Mannerheim); the prisoners of
  1918, [Wikipedia](https://en.wikipedia.org/wiki/Finnish_Civil_War); the land given up,
  [Wikipedia](https://en.wikipedia.org/wiki/Winter_War); the camps in the east,
  [Wikipedia](https://en.wikipedia.org/wiki/East_Karelian_concentration_camps)
