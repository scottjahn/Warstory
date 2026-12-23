# The campaign

Status: Churchill's five battles are built and can be played. **The format on this page is to be agreed before the other 25
are written.** The outline of those at the end is a draft: nothing in it has been checked against a source yet.

## The format

1. **A map** of the part of the world where the leader fought, with five numbered battles. A line leads from each number to
   the place. Nothing is locked: the next battle you have not won is picked for you, and you can tap any other.
2. **Before the battle:** its name and date, a scene of two or three sentences, and the rules that are different. Then you
   choose a deck and a difficulty. Any deck of that leader will do.
3. **The battle** has the normal rules, apart from the ones listed. The battle's name and rules are in the battle log. Where
   you only have to hold out, the desk counts the turns that are left.
4. **After it,** won or lost, a note on what really happened, with links to its sources. After a victory a button leads on
   to the next battle.
5. **Progress** is kept on the device: the hardest level each battle was won at. "Copy progress" gives a code for another
   device. Loading a code never takes a victory away.

**Who the enemy is.** The enemy plays with one of the six leaders' cards and Directive. Where that leader was not in charge,
the enemy goes by its own name, such as "Luftwaffe". Where a leader is named but was somewhere else that day, the note says so.

**What a battle can change.** Everything here is data in `src/content/campaigns.json`, and the sentences on the screen are made
from it, so they always say what really happens.

| Rule | For example |
| --- | --- |
| Units in play from the start, with extra keywords if wanted | Normandy |
| Starting life | Dunkirk |
| The most Supply a side can have | El Alamein |
| Win by holding out for a number of enemy turns | Dunkirk |
| A type of unit always has a keyword | Battle of Britain |
| A type of unit always costs less | Battle of Britain |
| A card only on every second (third, fourth) turn | Tobruk |
| Who goes first | Dunkirk |
| An enemy deck with any number of copies | Battle of Britain |

## Churchill's war

| Battle | Rules | Enemy |
| --- | --- | --- |
| 1. **Dunkirk,** May and June 1940 | Win by holding out for 8 enemy turns. You have 20 life and a Machine-Gun Nest. Rommel has 30 life and two Armored Cars, and goes first. | Rommel |
| 2. **Battle of Britain,** July to October 1940 | You start with a Spitfire Squadron, and your Air units have Ambush. The enemy's Air units cost 1 less. | Luftwaffe |
| 3. **Tobruk,** April to December 1941 | You start with a Machine-Gun Nest and Entrenched Infantry, but draw a card only on every second turn. | Rommel |
| 4. **El Alamein,** October and November 1942 | You start with two Desert Rats and a Matilda II, and go first. Rommel starts with a Machine-Gun Nest (Dug In), an 88 mm Gun and Entrenched Infantry, but never has more than 5 Supply. | Rommel |
| 5. **Normandy,** June 1944 | You start with a Destroyer and a Cruiser, and go first. Rommel starts with two Machine-Gun Nests and two Veteran Infantry, all Dug In. | Rommel |

### How hard they are

How often the enemy wins when the Normal computer player leads Churchill with the starter deck (version 0.7.1):

| Battle | Against Easy | Against Normal | Against Hard | Turns each |
| --- | --- | --- | --- | --- |
| Dunkirk | 3% | **36%** | 62% | 8 |
| Battle of Britain | 4% | **47%** | 53% | 11 |
| Tobruk | 4% | **46%** | 66% | 10 |
| El Alamein | 17% | **46%** | 50% | 8 |
| Normandy | 3% | **45%** | 66% | 9 |

The target is 30% to 60% against Normal, and every battle meets it. 1,000 games each against Normal (± 3) and 240 against the
others (± 6). A person who knows the cards should do better than these numbers. `npm run campaign` measures them again.

### Sources

Every number and date in the scenes and notes was found in one of these.

| Battle | Sources |
| --- | --- |
| Dunkirk | [Dunkirk evacuation](https://en.wikipedia.org/wiki/Dunkirk_evacuation) and [7th Panzer Division](https://en.wikipedia.org/wiki/7th_Panzer_Division_(Wehrmacht)), Wikipedia |
| Battle of Britain | [Battle of Britain](https://en.wikipedia.org/wiki/Battle_of_Britain), Wikipedia |
| Tobruk | [Tobruk](https://www.awm.gov.au/encyclopedia/tobruk), Australian War Memorial; [Siege of Tobruk](https://en.wikipedia.org/wiki/Siege_of_Tobruk), Wikipedia |
| El Alamein | [Second Battle of El Alamein](https://en.wikipedia.org/wiki/Second_Battle_of_El_Alamein), Wikipedia; [Battle of Alamein](https://www.nam.ac.uk/explore/battle-alamein), National Army Museum |
| Normandy | [Normandy landings](https://en.wikipedia.org/wiki/Normandy_landings), Wikipedia; [D-Day](https://www.nam.ac.uk/explore/dday), National Army Museum |

## The other 25: a draft to react to

One idea for each, to show where this could go. The names of battles, the enemies and the rules can all still change.

| Leader | Battle | Idea | Enemy |
| --- | --- | --- | --- |
| **Rommel** | Crossing the Meuse, 1940 | Your Tanks cost 1 less; the enemy starts behind a river line of Guards | French Army |
| | Arras, 1940 | The enemy starts with two Matilda II; you start with an 88 mm Gun | Churchill |
| | Gazala, 1942 | Your Tanks have Blitz; the enemy starts with a line of Dug In units | Churchill |
| | Kasserine Pass, 1943 | You start strong but never have more than 6 Supply | Roosevelt |
| | Normandy, 1944 | Win by holding out against ships that are in play from the start | Roosevelt |
| **Roosevelt** | Bataan, 1942 | Win by holding out; you draw a card only on every second turn | Yamamoto |
| | Midway, 1942 | You go first and your Air units have Blitz; the enemy starts with more ships | Yamamoto |
| | Guadalcanal, 1942 | You start with one good unit and few Supply; both sides' ships cost less | Yamamoto |
| | Omaha Beach, 1944 | The enemy starts with a row of Dug In Guards; you have the ships | Rommel |
| | Bastogne, 1944 | Win by holding out against Tanks that cost 1 less | German Army |
| **Zhukov** | Khalkhin Gol, 1939 | Your Tanks cost 1 less; the enemy starts Dug In | Kwantung Army |
| | Moscow, 1941 | You start with little life; the enemy never has more than 6 Supply | Army Group Centre |
| | Stalingrad, 1942 | The enemy starts strong but draws a card only on every second turn | German 6th Army |
| | Kursk, 1943 | You start with Dug In Artillery; the enemy's Tanks cost 1 less and it goes first | Army Group Centre |
| | Berlin, 1945 | You start with much; the enemy has a full row of Guards | German Army |
| **Yamamoto** | Pearl Harbor, 1941 | You go first with Air units that have Blitz; the enemy starts with ships | US Pacific Fleet |
| | Off Malaya, 1941 | The enemy starts with a Battleship; your Air units cost 1 less | Royal Navy |
| | Coral Sea, 1942 | Both sides' Air units have Bombard | Roosevelt |
| | Midway, 1942 | You start with more ships; the enemy goes first and has Ambush | Roosevelt |
| | Santa Cruz, 1942 | Win before the enemy has held out | Roosevelt |
| **Mannerheim** | Kollaa, 1939 | Win by holding out, with few cards and Infantry that has Ambush | Red Army |
| | Suomussalmi, 1939 | The enemy starts with many units but draws only on every second turn | Red Army |
| | Summa, 1940 | You start with a Dug In line; the enemy's Artillery costs 1 less | Red Army |
| | Tali-Ihantala, 1944 | Win by holding out against a strong start, with more life | Red Army |
| | Lapland, 1944 | Both sides have little Supply | German 20th Army |

**What will take care.** Battles in which you lead the side that attacked someone, such as Pearl Harbor, need a scene and a note
that do not cheer. The rules in `DESIGN.md` section 5 apply to every one.
