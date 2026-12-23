# The campaign

Status: all 30 battles are built and can be played, five for each leader.

## The format

1. **The overview** lists the six wars, one for each leader, and how much of each you have won. Any of them can be played first.
2. **A map** of the part of the world where the leader fought, with five numbered battles. A line leads from each number to
   the place. Nothing is locked: the next battle you have not won is picked for you, and you can tap any other. Mannerheim's
   map also shows the borders of Finland as they were in 1939.
3. **Before the battle:** its name and date, a scene of two or three sentences, and the rules that are different. Then you
   choose a deck and a difficulty. Any deck of that leader will do.
4. **The battle** has the normal rules, apart from the ones listed. The battle's name and rules are in the battle log. Where
   you only have to hold out, the desk counts the turns that are left.
5. **After it,** won or lost, a note on what really happened, with links to its sources. After a victory a button leads on
   to the next battle.
6. **Progress** is kept on the device: the hardest level each battle was won at. "Copy progress" gives a code for another
   device. It is on the overview. Loading a code never takes a victory away.

**Who the enemy is.** The enemy plays with one of the six leaders' cards and Directive. Where that leader was not in charge,
the enemy goes by its own name, such as "Luftwaffe". Churchill and Roosevelt stand for the forces of their countries. Rommel and
Yamamoto are named where the forces were under their command, even if they were not at the place themselves.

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

**Leading the side that attacked.** Rommel and Yamamoto fought for countries that attacked others, and in Khalkhin Gol, Berlin and
others too you lead the side that attacks. Their scenes and notes tell what happened to people on both sides, and do not
cheer. The rules in `DESIGN.md` section 5 apply to every battle.

## Churchill's war

| Battle | Rules | Enemy |
| --- | --- | --- |
| 1. **Dunkirk,** May and June 1940 | Win by holding out for 8 enemy turns. You have 20 life and a Machine-Gun Nest. Rommel has 30 life and two Armored Cars, and goes first. | Rommel |
| 2. **Battle of Britain,** July to October 1940 | You start with a Spitfire Squadron, and your Air units have Ambush. The enemy's Air units cost 1 less. | Luftwaffe |
| 3. **Tobruk,** April to December 1941 | You start with a Machine-Gun Nest and Entrenched Infantry, but draw a card only on every second turn. | Rommel |
| 4. **El Alamein,** October and November 1942 | You start with two Desert Rats and a Matilda II, and go first. Rommel starts with a Machine-Gun Nest (Dug In), an 88 mm Gun and Entrenched Infantry, but never has more than 5 Supply. | Rommel |
| 5. **Normandy,** June 1944 | You start with a Destroyer and a Cruiser, and go first. Rommel starts with two Machine-Gun Nests and two Veteran Infantry, all Dug In. | Rommel |

## Rommel's war

| Battle | Rules | Enemy |
| --- | --- | --- |
| 1. **Crossing the Meuse,** May 1940 | You have units in play from the start: Panzergrenadiers, Combat Engineers and Motorcycle Scout. Your Tank units cost 1 less. The French Army has units in play from the start: Machine-Gun Nest with Dug In and Entrenched Infantry. | French Army, with Churchill's cards |
| 2. **Arras,** May 1940 | You have units in play from the start: 88 mm Gun, Rifle Squad and Machine-Gun Nest. Churchill has units in play from the start: 2 × Matilda II. Churchill goes first. | Churchill |
| 3. **Gazala,** May and June 1942 | You have units in play from the start: Panzer III, Panzergrenadiers and Armored Car. Your Tank units have Blitz. Churchill has units in play from the start: Matilda II and Machine-Gun Nest with Dug In. | Churchill |
| 4. **Kasserine Pass,** February 1943 | You have units in play from the start: 2 × Panzer III. You never have more than 5 Supply a turn. Roosevelt has units in play from the start: M4 Sherman and Machine-Gun Nest. | Roosevelt |
| 5. **The Atlantic Wall,** June 1944 | Hold out until Roosevelt has had 7 turns, and you win. You have units in play from the start: Machine-Gun Nest with Dug In, Entrenched Infantry and 88 mm Gun. Roosevelt starts with 30 life. Roosevelt has units in play from the start: Destroyer and Cruiser. Roosevelt goes first. | Roosevelt |

## Roosevelt's war

| Battle | Rules | Enemy |
| --- | --- | --- |
| 1. **Bataan,** January to April 1942 | Hold out until the Japanese Army has had 8 turns, and you win. You have units in play from the start: Entrenched Infantry and Machine-Gun Nest. You draw a card only on every second turn. The Japanese Army starts with 28 life. The Japanese Army has units in play from the start: Light Tank and Rifle Squad. The Japanese Army goes first. | Japanese Army, with Yamamoto's cards |
| 2. **Midway,** June 1942 | You have units in play from the start: 2 × Fighter Patrol and Destroyer. Your Air units have Blitz. Yamamoto has units in play from the start: Carrier Akagi and Destroyer. You go first. | Yamamoto |
| 3. **Guadalcanal,** August 1942 to February 1943 | You have units in play from the start: US Marines. Your Naval units cost 1 less. You never have more than 7 Supply a turn. Yamamoto has units in play from the start: Veteran Infantry and Torpedo Boat. Yamamoto's Naval units cost 1 less. | Yamamoto |
| 4. **Omaha Beach,** June 1944 | You have units in play from the start: Destroyer and Rifle Squad. Your Infantry units cost 1 less. The 352nd Division has units in play from the start: 2 × Machine-Gun Nest with Dug In and Entrenched Infantry. You go first. | 352nd Division, with Rommel's cards |
| 5. **Bastogne,** December 1944 | Hold out until the German Army has had 8 turns, and you win. You have units in play from the start: 2 × 101st Airborne. The German Army starts with 30 life. The German Army has units in play from the start: Medium Tank and Light Tank. The German Army's Tank units cost 1 less. The German Army goes first. | German Army, with Rommel's cards |

## Zhukov's war

| Battle | Rules | Enemy |
| --- | --- | --- |
| 1. **Khalkhin Gol,** August 1939 | You have units in play from the start: 2 × Light Tank and Veteran Infantry. Your Tank units cost 1 less. The Kwantung Army starts with 26 life. The Kwantung Army has units in play from the start: Veteran Infantry with Dug In, Entrenched Infantry and Machine-Gun Nest. You go first. | Kwantung Army, with Yamamoto's cards |
| 2. **Moscow,** October 1941 to January 1942 | You start with 16 life. You have units in play from the start: Machine-Gun Nest and Conscript Squad. Your Infantry units cost 1 less. The German Army has units in play from the start: Panzer III. The German Army never has more than 6 Supply a turn. | German Army, with Rommel's cards |
| 3. **Stalingrad,** November 1942 | You have units in play from the start: T-34 and 2 × Conscript Squad. The 6th Army has units in play from the start: Veteran Infantry, Machine-Gun Nest and Medium Tank. The 6th Army draws a card only on every second turn. You go first. | 6th Army, with Rommel's cards |
| 4. **Kursk,** July 1943 | You have units in play from the start: Field Gun with Dug In and Anti-Tank Gun with Dug In. The German Army has units in play from the start: Medium Tank and Panzer III. The German Army's Tank units cost 1 less. The German Army goes first. | German Army, with Rommel's cards |
| 5. **Berlin,** April and May 1945 | You have units in play from the start: T-34 and Katyusha Battery. The German Army has units in play from the start: 2 × Machine-Gun Nest with Dug In and 2 × Entrenched Infantry. The German Army draws a card only on every second turn. You go first. | German Army, with Rommel's cards |

## Yamamoto's war

| Battle | Rules | Enemy |
| --- | --- | --- |
| 1. **Pearl Harbor,** December 1941 | You have units in play from the start: A6M Zero, 2 × Kate Torpedo Bomber and Carrier Akagi. The US Pacific Fleet starts with 28 life. The US Pacific Fleet has units in play from the start: Battleship and Destroyer. The US Pacific Fleet draws a card only on every second turn. You go first. | US Pacific Fleet, with Roosevelt's cards |
| 2. **Off Malaya,** December 1941 | You have units in play from the start: 3 × Medium Bomber. Your Air units cost 1 less. The Royal Navy has units in play from the start: Battleship and Destroyer. | Royal Navy, with Churchill's cards |
| 3. **Coral Sea,** May 1942 | You have units in play from the start: A6M Zero and Kate Torpedo Bomber. Your Air units have Bombard. The Allied Fleet has units in play from the start: 2 × Fighter Patrol. The Allied Fleet's Air units have Bombard. | Allied Fleet, with Roosevelt's cards |
| 4. **Midway,** June 1942 | You have units in play from the start: Carrier Akagi and Destroyer. The US Pacific Fleet has units in play from the start: 2 × Fighter Patrol and Destroyer. The US Pacific Fleet's Air units have Ambush. The US Pacific Fleet goes first. | US Pacific Fleet, with Roosevelt's cards |
| 5. **Santa Cruz Islands,** October 1942 | You have units in play from the start: Yukikaze, A6M Zero and Kate Torpedo Bomber. The US Navy wins after 10 of your turns. The US Navy has units in play from the start: 2 × Destroyer. You go first. | US Navy, with Roosevelt's cards |

## Mannerheim's war

| Battle | Rules | Enemy |
| --- | --- | --- |
| 1. **Kollaa,** December 1939 to March 1940 | Hold out until the Red Army has had 9 turns, and you win. You have units in play from the start: Veteran Infantry and Machine-Gun Nest. Your Infantry units have Ambush. You draw a card only on every second turn. The Red Army starts with 30 life. The Red Army has units in play from the start: Light Tank and Rifle Squad. The Red Army goes first. | Red Army, with Zhukov's cards |
| 2. **Suomussalmi,** December 1939 to January 1940 | You have units in play from the start: 2 × Ski Patrol and Veteran Infantry. Your Infantry units have Blitz. The Red Army has units in play from the start: Light Tank, Veteran Infantry and 3 × Rifle Squad. The Red Army draws a card only on every second turn. | Red Army, with Zhukov's cards |
| 3. **Summa,** February 1940 | You have units in play from the start: Mannerheim Line with Dug In and Machine-Gun Nest with Dug In. The Red Army has units in play from the start: Field Gun, Veteran Infantry and Rifle Squad. The Red Army's Artillery units cost 1 less. The Red Army goes first. | Red Army, with Zhukov's cards |
| 4. **Tali-Ihantala,** June and July 1944 | Hold out until the Red Army has had 8 turns, and you win. You have units in play from the start: Mannerheim Line and Captured T-26. The Red Army starts with 30 life. The Red Army has units in play from the start: 2 × T-34 and Conscript Squad. The Red Army goes first. | Red Army, with Zhukov's cards |
| 5. **Lapland,** September to November 1944 | You have units in play from the start: Veteran Infantry, Ski Patrol and Rifle Squad. You never have more than 5 Supply a turn. The 20th Army has units in play from the start: Veteran Infantry with Dug In and Rifle Squad. The 20th Army never has more than 5 Supply a turn. You go first. | 20th Army, with Rommel's cards |

## How hard they are

How often the enemy wins when the Normal computer player leads you with the starter deck. Churchill's battles were measured in version
0.7.1 and have not changed since; the others in version 0.8.0.

| Battle | Against Easy | Against Normal | Against Hard | Turns each |
| --- | --- | --- | --- | --- |
| Churchill: Dunkirk | 3% | **36%** | 62% | 8 |
| Churchill: Battle of Britain | 4% | **47%** | 53% | 11 |
| Churchill: Tobruk | 4% | **46%** | 66% | 10 |
| Churchill: El Alamein | 17% | **46%** | 50% | 8 |
| Churchill: Normandy | 3% | **45%** | 66% | 9 |
| Rommel: Crossing the Meuse | 14% | **55%** | 68% | 9 |
| Rommel: Arras | 2% | **39%** | 44% | 7 |
| Rommel: Gazala | 21% | **56%** | 69% | 9 |
| Rommel: Kasserine Pass | 8% | **51%** | 66% | 8 |
| Rommel: The Atlantic Wall | 6% | **38%** | 43% | 7 |
| Roosevelt: Bataan | 5% | **54%** | 68% | 8 |
| Roosevelt: Midway | 10% | **58%** | 57% | 8 |
| Roosevelt: Guadalcanal | 3% | **40%** | 54% | 8 |
| Roosevelt: Omaha Beach | 4% | **49%** | 72% | 9 |
| Roosevelt: Bastogne | 4% | **47%** | 54% | 7 |
| Zhukov: Khalkhin Gol | 3% | **35%** | 55% | 10 |
| Zhukov: Moscow | 6% | **49%** | 58% | 7 |
| Zhukov: Stalingrad | 20% | **33%** | 77% | 8 |
| Zhukov: Kursk | 5% | **42%** | 65% | 7 |
| Zhukov: Berlin | 5% | **48%** | 78% | 8 |
| Yamamoto: Pearl Harbor | 29% | **47%** | 53% | 6 |
| Yamamoto: Off Malaya | 24% | **53%** | 65% | 8 |
| Yamamoto: Coral Sea | 21% | **46%** | 49% | 7 |
| Yamamoto: Midway | 9% | **51%** | 59% | 9 |
| Yamamoto: Santa Cruz Islands | 19% | **51%** | 64% | 8 |
| Mannerheim: Kollaa | 8% | **39%** | 48% | 9 |
| Mannerheim: Suomussalmi | 18% | **42%** | 44% | 8 |
| Mannerheim: Summa | 18% | **53%** | 61% | 9 |
| Mannerheim: Tali-Ihantala | 7% | **34%** | 52% | 8 |
| Mannerheim: Lapland | 12% | **48%** | 75% | 11 |

The target is 30% to 60% against Normal, and every battle meets it. 1,000 games each against Normal (± 3) and 240 against the
others (± 6). A person who knows the cards should do better than these numbers. `npm run campaign` measures them again.

## Sources

Every number and date in the scenes and notes was found in one of these.

| Battle | Sources |
| --- | --- |
| Churchill: Dunkirk | [Dunkirk evacuation](https://en.wikipedia.org/wiki/Dunkirk_evacuation) and [7th Panzer Division](https://en.wikipedia.org/wiki/7th_Panzer_Division_(Wehrmacht)), Wikipedia |
| Churchill: Battle of Britain | [Battle of Britain](https://en.wikipedia.org/wiki/Battle_of_Britain), Wikipedia |
| Churchill: Tobruk | [Tobruk](https://www.awm.gov.au/encyclopedia/tobruk), Australian War Memorial; [Siege of Tobruk](https://en.wikipedia.org/wiki/Siege_of_Tobruk), Wikipedia |
| Churchill: El Alamein | [Second Battle of El Alamein](https://en.wikipedia.org/wiki/Second_Battle_of_El_Alamein), Wikipedia; [Battle of Alamein](https://www.nam.ac.uk/explore/battle-alamein), National Army Museum |
| Churchill: Normandy | [Normandy landings](https://en.wikipedia.org/wiki/Normandy_landings), Wikipedia; [D-Day](https://www.nam.ac.uk/explore/dday), National Army Museum |
| Rommel: Crossing the Meuse | [Erwin Rommel](https://en.wikipedia.org/wiki/Erwin_Rommel) and [7th Panzer Division](https://en.wikipedia.org/wiki/7th_Panzer_Division_(Wehrmacht)), Wikipedia |
| Rommel: Arras | [Battle of Arras (1940)](https://en.wikipedia.org/wiki/Battle_of_Arras_(1940)), Wikipedia |
| Rommel: Gazala | [Battle of Gazala](https://en.wikipedia.org/wiki/Battle_of_Gazala) and [Erwin Rommel](https://en.wikipedia.org/wiki/Erwin_Rommel), Wikipedia |
| Rommel: Kasserine Pass | [Battle of Kasserine Pass](https://en.wikipedia.org/wiki/Battle_of_Kasserine_Pass) and [Erwin Rommel](https://en.wikipedia.org/wiki/Erwin_Rommel), Wikipedia |
| Rommel: The Atlantic Wall | [Erwin Rommel](https://en.wikipedia.org/wiki/Erwin_Rommel) and [Normandy landings](https://en.wikipedia.org/wiki/Normandy_landings), Wikipedia |
| Roosevelt: Bataan | [Battle of Bataan](https://en.wikipedia.org/wiki/Battle_of_Bataan) and [Bataan Death March](https://en.wikipedia.org/wiki/Bataan_Death_March), Wikipedia |
| Roosevelt: Midway | [Battle of Midway](https://en.wikipedia.org/wiki/Battle_of_Midway), Wikipedia |
| Roosevelt: Guadalcanal | [Guadalcanal campaign](https://en.wikipedia.org/wiki/Guadalcanal_campaign), Wikipedia |
| Roosevelt: Omaha Beach | [Omaha Beach](https://en.wikipedia.org/wiki/Omaha_Beach), Wikipedia |
| Roosevelt: Bastogne | [Siege of Bastogne](https://en.wikipedia.org/wiki/Siege_of_Bastogne), Wikipedia |
| Zhukov: Khalkhin Gol | [Battles of Khalkhin Gol](https://en.wikipedia.org/wiki/Battles_of_Khalkhin_Gol), Wikipedia |
| Zhukov: Moscow | [Battle of Moscow](https://en.wikipedia.org/wiki/Battle_of_Moscow), Wikipedia |
| Zhukov: Stalingrad | [Operation Uranus](https://en.wikipedia.org/wiki/Operation_Uranus) and [Battle of Stalingrad](https://en.wikipedia.org/wiki/Battle_of_Stalingrad), Wikipedia |
| Zhukov: Kursk | [Battle of Kursk](https://en.wikipedia.org/wiki/Battle_of_Kursk), Wikipedia |
| Zhukov: Berlin | [Battle of Berlin](https://en.wikipedia.org/wiki/Battle_of_Berlin) and [Battle of the Seelow Heights](https://en.wikipedia.org/wiki/Battle_of_the_Seelow_Heights), Wikipedia |
| Yamamoto: Pearl Harbor | [Attack on Pearl Harbor](https://en.wikipedia.org/wiki/Attack_on_Pearl_Harbor) and [Isoroku Yamamoto](https://en.wikipedia.org/wiki/Isoroku_Yamamoto), Wikipedia |
| Yamamoto: Off Malaya | [Sinking of Prince of Wales and Repulse](https://en.wikipedia.org/wiki/Sinking_of_Prince_of_Wales_and_Repulse) and [Isoroku Yamamoto](https://en.wikipedia.org/wiki/Isoroku_Yamamoto), Wikipedia |
| Yamamoto: Coral Sea | [Battle of the Coral Sea](https://en.wikipedia.org/wiki/Battle_of_the_Coral_Sea), Wikipedia |
| Yamamoto: Midway | [Battle of Midway](https://en.wikipedia.org/wiki/Battle_of_Midway) and [Isoroku Yamamoto](https://en.wikipedia.org/wiki/Isoroku_Yamamoto), Wikipedia |
| Yamamoto: Santa Cruz Islands | [Battle of the Santa Cruz Islands](https://en.wikipedia.org/wiki/Battle_of_the_Santa_Cruz_Islands), [Isoroku Yamamoto](https://en.wikipedia.org/wiki/Isoroku_Yamamoto) and [Battle of Midway](https://en.wikipedia.org/wiki/Battle_of_Midway), Wikipedia |
| Mannerheim: Kollaa | [Battle of Kollaa](https://en.wikipedia.org/wiki/Battle_of_Kollaa) and [Simo Häyhä](https://en.wikipedia.org/wiki/Simo_H%C3%A4yh%C3%A4), Wikipedia |
| Mannerheim: Suomussalmi | [Battle of Suomussalmi](https://en.wikipedia.org/wiki/Battle_of_Suomussalmi), Wikipedia |
| Mannerheim: Summa | [Battle of Summa](https://en.wikipedia.org/wiki/Battle_of_Summa) and [Winter War](https://en.wikipedia.org/wiki/Winter_War), Wikipedia |
| Mannerheim: Tali-Ihantala | [Battle of Tali–Ihantala](https://en.wikipedia.org/wiki/Battle_of_Tali%E2%80%93Ihantala) and [Lapland War](https://en.wikipedia.org/wiki/Lapland_War), Wikipedia |
| Mannerheim: Lapland | [Lapland War](https://en.wikipedia.org/wiki/Lapland_War) and [Battle of Tornio](https://en.wikipedia.org/wiki/Battle_of_Tornio), Wikipedia |
