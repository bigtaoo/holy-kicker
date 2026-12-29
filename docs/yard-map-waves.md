# The maps' set waves in a stage

Status: **built** on the branch `yard-map-waves` (2026-12-27), as the owner accepted it: sections 3 and 4 say what is
in the engine, section 5 what it did to the pass lines. "Wave" means a stage's wave, 1 to 16 (four a yard, then
the hall), unless it says "of 50".

**In short:** the rat tide, the mosquitoes and the Wuchang pair are back, rebuilt to enter by gates, twice a
stage: on the third wave of yards 2 and 3. The peddler and the wave shrines are dropped there.

## 1. What was missing

`waveSystem` (`engine/systems/waveStep.ts`) starts five things on set waves of 50, all after the line where a
yard returns. Packs and elites start in `beginWave`, which a yard does run, so they are not missing.

| Set wave | Map | Waves of 50 | What it does | Numbers (`TEMPLE`, `MARSH`, `MARKET`, `SHRINE`) |
| --- | --- | --- | --- | --- |
| Rat tide | 1 | 4, 7, … 49 (16 times) | a line of rats runs across the screen at the hero's height, once past | 10 rats, 60 apart, 330/s, within 220 of the hero's line; any hit fells one |
| Mosquito ring | 2 | 8, 13, … 48 (9) | a ring appears round the hero, hovers, closes in | 10 on a radius of 520, hover 1.2 s, 270/s, at most 36 standing; any hit fells one |
| Wuchang pair | 4 | 6, 10, … 46 (11) | two guards on a chain that hurts; fell one and the other rages | 900 from the hero, 360 apart, chain at most 480, 115/s, 250 % health, at most 4 standing |
| Ghost peddler | 4 | 5, 11, … 47 without 35 (7) | turns up on screen and runs away; felled in 10 s it spills gems | 260/s (hero 420/s), 150 % health, 8 gems worth 2 |
| Shrine | all | 5, 15, 25, 35, 45 (5) | heal, insight or Offering | heals 50 % |

- None of the first four comes in the sandbox, in any walled run or on a boss wave.
- **A kill of any of the four does not count toward the wave** (`combat.ts`: `tempKind`), so they add to a
  wave and never shorten it.
- Tests today, in `engine/systems/`: `temple.test.ts` "rat tides" (2), `bog.test.ts` "mosquito ring" (3), `market.test.ts` "market
  waves", "Wuchang pair" (6) and "ghost peddler" (3), `waves.test.ts` "shrines" (4). `engine/yardRun.test.ts` asserts
  that no rat comes inside the walls of a yard without stages.

**What each map loses.** A kind that joins the horde by chapter wave still comes, since a stage presses the
whole curve into its 16 waves. The four that come only by a set wave were gone:

| Map | Still in a stage | Lost |
| --- | --- | --- |
| 1 Ruined Temple | runner, jar, night crow, hungry ghost, tomb beast, wisp packs | rats |
| 2 Misty Marsh | emerger, shooter, leech, clam, wisp packs | mosquitoes |
| 3 Snow Pass | caster, frost child, snowball, ice tomb, wolf packs | nothing |
| 4 Ghost Market | effigy, emerger, shooter, umbrella, wisp packs | Wuchang pair, peddler |
| 5 Demon Peak | eye pillar, hook, drum, monk and others, wolf packs | nothing |

From chapter 6 each map also mixes in newcomers of the next one; the four lost kinds were never part of that.

## 2. How each would play inside four walls

A yard is 2400×2400 (landscape 3200×2000) with 205 to 220 mobs. Copied as they are, all four break:

- **Rat tide.** It starts off screen, which near a wall is outside the yard. Rats are walkers that run in a
  straight line and do not use the way-finding, so one that meets a stone or pond stops there until its time
  is up. Ten rats also vanish in a crowd of 220. *It works* as a wider tide from a gate to the gate opposite:
  a yard is crossed in 7 s (landscape 10 s) and no run-up is needed.
- **Mosquito ring.** Near a wall the far half of the ring is flattened onto the wall. It also breaks the
  design's rule that the horde enters by gates and never round a hero, which co-op rests on. *It works* as a
  cloud from the lit side: mosquitoes fly over ponds (stones stop them) and close in an arc, so there is
  always a way out.
- **Wuchang pair.** 900 from the hero is often beyond the wall, and both would be pushed onto it. *It works*
  walked in by two neighbouring gates: they pass through stone already, and the chain shuts off a piece of
  the yard, which means more between walls than on an open field. Of the four this suits a yard best.
- **Ghost peddler.** He runs straight away from the hero and never turns, so he jams against a wall within
  about 4 s and the chase is over. What he pays, 16 experience, is about 1 % of what a yard drops. The
  Merchant and Coin doors already do his job.
- **Shrines.** The Sutra and Medicine doors hold their cards already and the design has dropped the Offering.
  Bringing them back would pay twice.

## 3. The rules

One rule for all: **a map's set piece comes on the third wave of yards 2 and 3 (waves 7 and 11)**. The numbers are
the table `STAGE.set` (`engine/stage.ts`), the rules `engine/systems/setPiece.ts`.

Those waves are free of other events: packs come on 6, 10 and 14 on these maps, elites on 5, 10 and 15, and the
Elite and Bell doors act on a yard's second wave. The third wave also leaves the fourth to finish what still
stands before the doors open. Yard 1 stays plain because the build is weakest there. Yard 4 has its elite on
the third wave. The hall belongs to its foe.

| | Map 1: rat tide | Map 2: mosquito cloud | Map 4: Wuchang pair |
| --- | --- | --- | --- |
| Enters | by a left or right gate, runs to the gate opposite | by all three gates of the lit side | by two neighbouring gates of the lit side |
| Size | 30 rats, 3 abreast and 80 apart, a row every 60 | 12, 4 a gate | 1 pair |
| Moves | 330/s along the lane, out at the far wall | hovers 1.2 s inside the gate, then closes in | as on the open field; the chain pulls them to 480 within about 1 s |
| Horde that rests, kills the wave needs fewer | 30 | 12 | 5, the health of two at 250 % |
| Chapters | 1, 6, 11, 16 | 2, 7, 12, 17 | 4, 9, 14, 19 |

- **Which stages:** all five of those chapters except 1-1, the first run. That is 59 of the 100 stages and at
  most 118 set pieces. Maps 3 and 5 lost nothing and get nothing.
- **Which yards not:** behind the Coin door (its horde is a pack already), the Bell (it has a clock of its own)
  and the Mark (the map's mechanic is that yard's event).
- **Warning:** its gates blink for 1.5 s and stay lit until all of it is in; it enters 3 s into the wave. If too few of the horde
  have fallen by then to make room, it waits behind its lit gates.
- **In portrait the tide's gate is often off screen**: a yard is a little over two screens wide. Its warning is then missed and
  the squeak and the rats themselves, 2 to 3 s away, are what the player gets. There is no arrow, as for the lit wall.
- **The tide's lane:** of the three lanes from the left wall to the right, 280 wide (3 abreast, what they stray and their
  bodies), the nearest to a living hero with no stone or pond in it. The southern one is clear in all 46 plans on both screens; of map
  1's 14 plans the northern is clear in 6 (landscape 5) and the middle in 4 (1). So there is always one, and
  rats need no way-finding. Which of its two ends they start from is drawn by the seed.
- **Length and difficulty:** from the warning until the piece is over, as many of the fallen horde rest as the table says, so the
  field stays at or under 220, and the wave needs as many kills fewer, at most about 5 %. Its own kills do not
  count. A piece not felled does not hold a wave up, since a wave also ends after 18 s; the doors clear it away.
- **Co-op:** nothing appears round a hero, and numbers do not depend on how many play.

**Dropped in stages:** the peddler and the wave shrines. Both stay in the open chapters and the challenges on them.
If map 4 ever feels bare, the peddler can run the tide's lane from gate to gate and spill his gems; it would be a second
reward beside the doors' own.

## 4. How it is built

- **State:** `Yard.set` (`engine/yard.ts`) holds the piece's kind, its gates, how many are still to come in and how many of the
  horde rest for it. It is missing while there is none, so a run that never has one keeps its hash.
- **Shared with the open field:** the mobs' own rules. `startRat` (`temple.ts`) and `chain` (`market.ts`) were split from what
  places them; the open field draws the same random numbers in the same order as before.
- **The view:** `gateLevel` (`client/src/game/yardLook.ts`) is now asked for a gate, not a side, so a set piece lights its own. The events
  `rats`, `mosquitoes` (with a `radius` now) and `pair` have the effects and sounds they had. No new art, sound or word.
- **Tests:** `engine/setPiece.test.ts`: when each comes and when not, gates and walls on both screens, a lane in every plan and
  every rat at its far wall, the field's cap, the kills, the pair's chain, four heroes. Three golden runs (6-3, 7-3, 9-3) in
  `engine/Engine.test.ts` play in WebKit too (`build/goldenWebkit.mjs`).
- **Nothing else moved:** runs without a stage, and stages of maps 3 and 5, play bit for bit as before.
- **Challenges:** a seed plays differently on maps 1, 2 and 4 from here on, so this has to go out in the same engine version as
  the stages, before the first stage challenge is live.

## 5. What it did to the pass lines

Measured with `npm run yard` on 2026-12-27, before and after on the same seeds, stages 1, 3 and 5 of all twelve chapters of
maps 1, 2 and 4 on both screens. The casual bot's wins of stage 3, in percent:

| | Before | After | Seeds |
| --- | --- | --- | --- |
| Map 1, rat tide | 54 | 52 | 48 |
| Map 2, mosquitoes | 48 | 45 | 192 |
| Map 4, Wuchang pair | 53 | 53 | 48 |

- **The mosquitoes were halved for it.** The cloud first came as 24 (8 a gate) and took map 2 from 48 to 43 % of 1536 runs, more than
  chance. 15 gave 44, 12 gives 45. A mosquito counts for no kill, so the mobs that rest for the cloud are missed: 24 cost 3 % of
  the kills and 5 % of the mobs on screen, 12 about 2 and 3 %. The rats and the pair stayed as proposed.
- **Two stages of map 2 are just under the band** of 40 to 60: 7-3 in landscape (38, before 44) and 17-3 in portrait (39, before
  40). They are left there: a smaller cloud would hardly be one, and `engine/stageRows.ts` was not touched. If players
  find them hard, those chapters' rows are the place.
- **The other misses were there before**, but for two by a hair at the end of this item. In both runs: circling in 1-3 and 2-3 (it won 73 to 83 % of the runs
  before), the gate camper in portrait late (12-3, 17-3, 19-3), 1-1's and 16-1's crowd in portrait, and wins a few seconds
  short of 5:00 in chapters 11, 12 and 17. 16-3's crowd in portrait went from 157 to 149 % of the open field, the line being 150,
  and 1-5's median win ended at 4:58.
- **Unchanged:** each yard's length, the skilled bot (over 80 % everywhere) and the signs (at most 12 points; measured with 24
  mosquitoes). All 46 plans keep their mowing with the pieces in. `templeGate` missed by a point on 24 seeds and passes on 96.
- **Measured since** (2026-12-29): hard mode and the journey ([yard.md](yard.md) "The journey", "Every stage its row"), the weekly challenges'
  loadouts ([live-ops.md](live-ops.md)). **Not measured:** real phones and players.

## 6. Seen on the way, not part of this

- The late mobs of chapters 11 and up (mask, serpent, fuse) did not come in a stage either. They do now, and
  leave the yard to a set wave while it is on: [yard-late-mobs.md](yard-late-mobs.md).
- The death screen's "next goal" (`client/src/ui/hud/deathInfo.ts`, `nearestGoal`) still asks
  for shrine waves, with no check for a stage, so it can promise a shrine that never comes.
