# The late mobs in a stage

Status: **built** (2026-12-27), all three, as proposed; the owner chose so the same day. In no release yet, like the stages
themselves. "Wave" means a stage's wave, 1 to 16, then the hall.

**In short:** the mask dancer, the trail serpent and the fuse ghost come in the stages of chapters 11 to 20, in yards 2 to 4, on top of
the horde, with the numbers they have in the open field. The mask and the fuse walk in by a gate and are kept inside the walls. The
serpent runs from a side gate to the one opposite.

## 1. What was missing

Until then `lateSystem` (`engine/systems/late.ts`) returned in every yard, though [yard-design.md](yard-design.md) section 8 said "the
late mobs of act 3 stay as mobs of act 3". An engine run confirmed it: chapters 11, 13, 16 and 18, 4 seeds each, stage 3.

| | Open field | Stage |
| --- | --- | --- |
| Time with a late mob standing, casual bot | 95 to 100 % | 0 % |
| Most at once, casual / circling bot | 1 to 7 / 4 to 16 | 0 / 0 |
| Strikes a run, casual: mask, serpent, fuse | 2 to 18, 0 to 25, 0 to 37 | 0, 0, 0 |

- So the stages of chapters 11 to 20 brought no ordinary mob that chapters 1 to 10 did not have.
- The foe pages show all three once their first chapter is cleared (`client/src/meta/foes.ts`). When the open-field chapters
  are retired, the pages would name three mobs no chapter has.
- Their first job is done already: `STAGE.chase` makes every blow grow with the time a hero has kept running, and the
  circling bot wins only 8 % of its runs without them (48 runs). **They are wanted for variety, not as a punishment.**

## 2. Each one inside four walls

**Mask dancer: nearly as it is.**

- It marks the spot where a running hero will be and strikes there 0.8 s later. That needs no room behind him.
- One change: its mark must be moved inside the walls and off stones and ponds, or it lands where nobody can stand.

**Fuse ghost: a small thing.**

- On paper it is a bomb for the horde beside a hero who stands. In a yard he mostly fells it first: of 8 to 9 lit in a run, 1 to 3 go off
  and fell 0 to 2 mobs (open field: 16 of 32 go off and fell 3; 16 runs a cell). It harms nobody and clears little.
- I also tried letting it go off when it is felled. A skilled bot's fuses then felled 6 mobs a run, but the casual bot took 3 % of its harm from
  them, and 16 runs cannot show what that does to wins. Not built; a later change if the fuse feels flat.
- One change: its dash stops at a wall and it blows up there.

**Trail serpent: rebuilt.**

- In the open field it comes up out of the ground 700 ahead of the runner. Near a wall that is outside the yard, and it breaks the rule
  that nothing appears round a hero, on which co-op rests.
- Rebuilt: when a hero has run for 2 s it goes to the left or right gate nearest to the height he is heading for, on the side
  away from him. That gate blinks for 1 s, then it crosses to the gate opposite at its 600/s (4 s, landscape 5 s). Its trail
  shuts off a strip of the yard for 3 s.
- It looks a little like the rat tide, which has the same lane.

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

## 4. What it cost

Measured with `npm run yard` on 2026-12-27, all three mobs built, with the gear of the stage journey. "Before" is the same seeds
without them, where such runs were on record (chapters 11 to 14 and 16 to 19), and both with the old `hurt` of the three stages below.

| Wins, percent, before → after | Portrait | Landscape | Runs each |
| --- | --- | --- | --- |
| Casual, stage 3 | 51 → 49 | 47 → 47 | 576 |
| Casual, stage 1 | 73 → 72 | 68 → 65 | 192 |
| Casual, stage 5 | 53 → 54 | 52 → 44 | 192 |
| Skilled, stage 3 | 91 → 91 | 91 → 90 | 480 |
| Human, stage 3 | 90 → 90 | 90 → 88 | 480 |
| Gate camper, stages 1, 3 and 5 | 66 → 62 | 52 → 50 | 480, 432 |
| Circling, stages 1, 3 and 5 (chapters 13 and 18) | 12 → 11 | 2 → 1 | 144 |
| Circling wide, the same | 5 → 10 | 2 → 2 | 144 |

- **A player who fights loses at most a point or two**, no more than chance would give. The trial before the build had shown 54 → 48 % for
  stage 3 in landscape; that did not come back. Stage 5 in landscape lost 8 points on 24 seeds a chapter, too few to tell from chance. On 96 seeds
  (2026-12-29) chapters 11 to 20 stand at 46 % there, 48 with that day's changes ([yard.md](yard.md) "The stages").
- **Length and kills do not move:** within 2 s and 2 % for those who fight.
- **One blow** of the mask or the serpent takes 12 to 49 % of full health, the most on a hero who has run long; an ordinary mob's reaches
  74 % there. All three together did at most 0.5 % of the casual bot's harm in the trial.

**The pass lines, chapters 11 to 20, both screens:**

- **P2 (stage 3: casual and greedy 40 to 60 %, skilled over 80 %).** Skilled 82 to 96 % everywhere. On 96 seeds
  16 of the 20 cells held; the four at the edge were played again on 192. 19-3 held (casual only: 53 % in portrait, 47 in landscape). Three
  rows of `hurt` moved a little (`engine/stageRows.ts`), and those stages, played again on 192 seeds, give:

  | Casual / greedy, percent | `hurt` | Portrait | Landscape |
  | --- | --- | --- | --- |
  | 11-3 | 305 → 320 | 61 / 61 | 52 / 50 |
  | 17-3 | 355 → 345 | 40 / 42 | 48 / 46 |
  | 20-3 | 440 → 460 | 56 / 56 | 60 / 60 |

  11-3 in portrait is a point over and stays: one row serves both screens, and a point is less than 192 seeds can tell.
- **P4 (circling wins no more than casual): passes** everywhere, stages 1, 3 and 5.
- **P1 (the gate camper wins no more than casual): fails as it did before the late mobs**, on 24 seeds in 9 cells of 30 in portrait and 10 in
  landscape, most of them stage 5. The late mobs did not cause it: he wins a little less with them.

**Measured since** (2026-12-29): hard mode, the season trial and the journey ([yard.md](yard.md)), the weekly challenges' loadouts
([live-ops.md](live-ops.md)). **Not measured:** co-op, real phones and players.

## 5. Where it is

- **Engine:** `systems/late.ts`; the numbers that differ from the open field's are `STAGE.late` (`stage.ts`), and `lateYard` there says which
  yards have them. A yard that has them gets the late ground's state (`s.ground`) at its entrance (`systems/yardMark.ts`), and its marks
  and trails go when the doors open. `sidePoint` (`walls.ts`) is the gate they come by, `clearLane` (`systems/setPiece.ts`) the serpent's way.
- **View:** the serpent's gate lights up through `serpentGate` (`systems/late.ts`) and `gateLevel` (`client/src/game/yardLook.ts`). Art, sounds,
  marks and names are those of the open field.
- **Nothing else moved:** runs without a stage and stages of chapters 1 to 10 play bit for bit as before (all earlier golden runs unchanged).
  `ENGINE_VERSION` stays 68, as for the set waves: the stages go out in a version of their own.
- **Tests:** `engine/lateYard.test.ts` (which yards, gates, walls, the serpent's way in every plan on both screens, kills, set waves, four
  heroes), the gate's light in `yardLook.test.ts`, and a golden run of 16-3 (`Engine.test.ts`, `build/goldenWebkit.mjs`).
