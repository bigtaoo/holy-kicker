# The late mobs in a stage

Status: **proposal** (2026-12-27), waiting for the owner. No game code has changed. The numbers come from a scratch build of
the engine that lets the late mobs into yards. "Wave" means a stage's wave, 1 to 16, then the hall.

**In short:** the mask dancer, the trail serpent and the fuse ghost never come in a stage. Bring back all three from
chapter 11 on, in yards 2 to 4, on top of the horde, with the numbers they have. The mask and the fuse walk in by a gate and need
only to be kept inside the walls. The serpent must be rebuilt as a run from gate to gate; it is the one to leave out if one has to go.

## 1. What is missing

`lateSystem` (`engine/systems/late.ts`) returns in every yard, though [yard-design.md](yard-design.md) section 8 says "the
late mobs of act 3 stay as mobs of act 3". An engine run confirms it: chapters 11, 13, 16 and 18, 4 seeds each, stage 3.

| | Open field | Stage |
| --- | --- | --- |
| Time with a late mob standing, casual bot | 95 to 100 % | 0 % |
| Most at once, casual / circling bot | 1 to 7 / 4 to 16 | 0 / 0 |
| Strikes a run, casual: mask, serpent, fuse | 2 to 18, 0 to 25, 0 to 37 | 0, 0, 0 |

- So the stages of chapters 11 to 20 bring no ordinary mob that chapters 1 to 10 did not have.
- The foe pages show all three once their first chapter is cleared (`client/src/meta/foes.ts`). When the open-field chapters
  are retired, the pages would name three mobs no chapter has.
- Their first job is done already: `STAGE.chase` makes every blow grow with the time a hero has kept running, and the
  circling bot wins only 8 % of its runs without them (48 runs). **They are wanted for variety, not as a punishment.**

## 2. Each one inside four walls

**Mask dancer: yes, nearly as it is.**

- It marks the spot where a running hero will be and strikes there 0.8 s later. That needs no room behind him.
- One change: its mark must be moved inside the walls and off stones and ponds, or it lands where nobody can stand.

**Fuse ghost: yes, but as a small thing.**

- On paper it is a bomb for the horde beside a hero who stands. In a yard he mostly fells it first: of 8 to 9 lit in a run, 1 to 3 go off
  and fell 0 to 2 mobs (open field: 16 of 32 go off and fell 3; 16 runs a cell). It harms nobody and clears little.
- I also tried letting it go off when it is felled. A skilled bot's fuses then felled 6 mobs a run, but the casual bot took 3 % of its harm from
  them, and 16 runs cannot show what that does to wins. Not in this proposal; a later change if the fuse feels flat.
- One change is needed: its dash stops at a wall and it blows up there.

**Trail serpent: yes, but rebuilt; the one to drop if one must go.**

- As it is, it comes up out of the ground 700 ahead of the runner. Near a wall that is outside the yard, and it breaks the rule
  that nothing appears round a hero, on which co-op rests.
- Rebuilt: when a hero has run for 2 s it goes to the left or right gate nearest to the height he is heading for, on the side
  away from him. That gate blinks for 1 s, then it crosses to the gate opposite at its 600/s (4 s, landscape 5 s). Its trail
  shuts off a strip of the yard for 3 s.
- It costs more than the other two together: a new way to move, a gate to light and tests for both. It also looks a little like the rat tide,
  which has the same lane.

## 3. The rules

| | Mask dancer | Trail serpent | Fuse ghost |
| --- | --- | --- | --- |
| From chapter | 11 | 13 | 16 |
| Standing at once | 1, from chapter 14 on 2 | 1 (open field 2) | 3 |
| Enters | walks in by a gate of the lit side | the same | the same |
| Acts on | a hero running 2 s | a hero running 2 s | a hero running 3 s, or one who stands beside it |
| Stands in for part of the horde | no | no | no |
| Its own kill counts | no | no | no; what its blast fells does |

- **Which stages:** all five of chapters 11 to 20, 50 of the 100.
- **Which waves:** 5 to 16. One joins a second while fewer than the number above stand. Yard 1 stays plain because the build is weakest there,
  and the hall belongs to its foe.
- **Which yards not:** behind the Coin, Bell and Mark doors, as for the set waves.
- **With a set wave** (7 and 11 on maps 1, 2 and 4): those who stand stay, none joins and no serpent sets off until it is over.
- **On top of the horde.** At most 6 beside 205 to 220 mobs, under 3 %. The set waves showed the price of the other way: mobs that
  stand in for the horde and count for no kill are missed as kills. Here nothing is taken away, so no wave gets longer.
- **Warning:** none at the gate, since they walk in like any mob; each keeps the mark it draws before it acts. Only the serpent's gate blinks.
- **Not taken over:** one more of each kind and harder blows for every 20 s of running (`LATE.chaseEvery`, `chaseHurt`). `STAGE.chase`
  does that in a stage, and both together would count the same running twice.
- **Co-op:** they come by gates and pick the nearest hero; the numbers do not depend on how many play.

## 4. What it may cost

Bots on stage 3 of chapters 11, 13, 16 and 18 with the gear of the stage journey, same seeds with and without. All three came in every
one of these chapters, behind every door, and the fuse lit after 2 s: more than section 3 asks for, so these are upper bounds.

| Wins, percent | Without | With all three | Runs each |
| --- | --- | --- | --- |
| Casual, stage 3, portrait | 55 | 53 | 192 |
| Casual, stage 3, landscape | 54 | 48 | 192 |
| Casual, stages 1 and 5 (chapters 16 and 18) | 61 | 63 | 96 |
| Skilled, stage 3, portrait | 90 | 93 | 96 |
| Skilled, stages 1 and 5 (chapters 16 and 18) | 90 | 90 | 96 |
| Kiting (keeps running), stage 3, portrait | 16 | 10 | 192 |

- **A player who fights: no cost that can be told from chance.** The casual bot's 480 runs together go from 56 to 53 %, with a noise of about
  6 points either way, so a small cost is not ruled out. Landscape (54 to 48 %) is the row to measure again once it is built. The skilled bot loses nothing.
- **A player who keeps running** may lose a few points more (16 to 10 %, also inside the noise). Each mob alone gave 14 % (mask), 11 % (serpent)
  and 12 % (fuse), too close together to rank them.
- **Length and kills do not move:** 300 to 305 s and kills within 2.5 % in every casual row.
- **How often they act on the casual bot:** mask 2, serpent 2, fuse 6 times a run. All three together do at most 0.5 % of the harm he takes. A bot that does
  not dodge their marks won as often (54 %).
- **One blow** of the mask or the serpent takes 12 to 49 % of full health, the most on a hero who has run long; an ordinary mob's reaches 74 % there.
- **Not measured:** hard mode, challenges, co-op, chapters 12, 14, 15, 17, 19 and 20, the exact rules of section 3, and real players.

## 5. How it would be built

- **Engine:** `lateSystem` runs in a stage of chapter 11 on. The yard then needs the late ground's state (`s.ground`: running clocks and
  marks), which today exists only behind the Mark door; the Mark's own events must then ask for its sign. The numbers that differ (waves,
  the serpent's cap and gate) go into a table `STAGE.late`.
- **Nothing else moves:** runs without a stage, and stages of chapters 1 to 10, must play bit for bit as before; the golden runs check it.
- **Engine version:** stages of chapters 11 to 20 play differently, so this goes out in the version that brings the stages.
  None of the ten weekly loadouts plays there.
- **View:** the art, sounds, marks and names exist and load from chapter 6. New is only the light of the serpent's gate.
- **Tests:** when each comes and when not, marks and dashes inside the walls on both screens, the serpent's way in every plan of a yard, kills,
  four heroes; one new golden run.
- **Afterwards:** `npm run yard` for P1, P2 and P4 in chapters 11 to 20. A stage 3 that leaves its 40 to 60 % band gets a new
  row in `engine/stageRows.ts`.

## 6. To decide

1. **All three, as above** (recommended).
2. **Mask and fuse only.** Less work and no new way to move. The serpent's foe page then has to go when the open-field chapters do.
3. **None.** Then the sentence in yard-design.md section 8 and all three foe pages have to go.
