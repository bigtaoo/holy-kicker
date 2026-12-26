# The maps' set waves in a stage (proposal)

Status: **a proposal, nothing is built** (2026-12-26). It answers the first open question of
[yard-design.md](yard-design.md) section 16. Every number marked *(tune)* is a first guess. "Wave" means a
stage's wave, 1 to 16 (four a yard, then the hall), unless it says "of 50".

**In short:** the rat tide, the mosquitoes and the Wuchang pair come back, rebuilt to enter by gates, twice a
stage: on the third wave of yards 2 and 3. The peddler and the wave shrines are dropped.

## 1. What is missing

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
  that no rat comes inside walls.

**What each map loses.** A kind that joins the horde by chapter wave still comes, since a stage presses the
whole curve into its 16 waves. The four that come only by a set wave are gone:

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

## 3. The proposal

One rule for all: **a map's set piece comes on the third wave of yards 2 and 3 (waves 7 and 11)** *(tune)*.

Those waves are free of other events: packs come on 6, 10 and 14 on these maps, elites on 5, 10 and 15, and the
Elite and Bell doors act on a yard's second wave. The third wave also leaves the fourth to finish what still
stands before the doors open. Yard 1 stays plain because the build is weakest there. Yard 4 has its elite on
the third wave. The hall belongs to its foe.

| | Map 1: rat tide | Map 2: mosquito cloud | Map 4: Wuchang pair |
| --- | --- | --- | --- |
| Enters | by a side gate, runs to the gate opposite | by all three gates of the lit side | by two neighbouring gates of the lit side |
| Size | 30 rats, 3 rows of 10, 80 between rows *(tune)* | 24, 8 a gate *(tune)* | 1 pair |
| Moves | 330/s along the lane, out at the far wall | hovers 1.2 s inside the gate, then closes in | as today; the chain pulls them to 480 within about 1 s |
| Horde held back, quota lowered | 30 *(tune)* | 24 *(tune)* | 5, the health of two at 250 % *(tune)* |
| Chapters | 1, 6, 11, 16 | 2, 7, 12, 17 | 4, 9, 14, 19 |

- **Which stages:** all five of those chapters except 1-1, the first run. That is 59 of the 100 stages and at
  most 118 set pieces. Maps 3 and 5 lose nothing and get nothing.
- **Which yards not:** behind the Coin door (its horde is a pack already), the Bell (it has a clock of its own)
  and the Mark (the map's mechanic is that yard's event).
- **Warning:** its gates light 1.5 s before *(tune)*; it enters 3 s into the wave, as the Mark's soldiers do.
- **The tide's lane:** the left-right pair of gates nearest a living hero whose lane, 280 wide (3 rows and
  their bodies), has no stone or pond in it. The southern one is clear in all 46 plans on both screens; of map
  1's 14 plans the northern is clear in 6 (landscape 5) and the middle in 4 (1). So there is always one, and
  rats need no way-finding.
- **Length and difficulty:** while the piece stands, as many of the fallen horde rest as the table says, so the
  field stays at or under 220, and the wave's quota (920 and 820 kills by yard, 80 % of it in landscape) drops
  by the same number, at most about 5 %. Its kills still do not count. A piece not felled does not hold a wave up,
  since a wave also ends after 18 s.
- **Expected effect:** rats and mosquitoes fall to any hit, so they should add mowing and hardly any danger.
  The pair is the one that may cost wins: its chain hurts and the bots do not know it.
- **Co-op:** nothing appears round a hero, and numbers do not depend on how many play.

**Dropped:** the peddler and the wave shrines. Both stay in the open chapters and the challenges.

**The one alternative: keep the peddler**, as map 4's piece in yard 2, with the pair in yard 3 only. He
would run the tide's kind of lane from gate to gate (9 s, landscape 12 s), so he cannot jam, and spill 20 gems
worth 4 *(tune)*, about 5 % of a yard. For it: map 4 keeps its joke and its only friendly surprise. Against
it: it is a second reward beside the doors' own and halves the pair. I would drop him first, and add him later
only if chapter 4 feels bare; the lane will exist by then.

Looked at and not proposed:

- *A door sign for each.* It needs a sign, words in every language and a price that holds against nine others,
  and the player would meet the set piece only by choosing it.
- *A place in the plans.* A plan is fixed ground, shared by both screens and drawn by the seed. Only the tide
  needs anything of it, and the plans already leave its lane free.

## 4. What building it takes

After Y3 lands: it is changing the quotas and per-stage rows that these pieces would sit on.

| Where | What |
| --- | --- |
| `engine/stage.ts` | a table `STAGE.set`: waves, warning, entry, and per kind the size and the horde held back; which signs exclude it |
| `engine/systems/setPiece.ts` (new) | picks gates and lane from the seed, warns, enters, holds the horde back; called from the yard's branch of `waveSystem`, stages only |
| `temple.ts`, `bog.ts`, `market.ts` | split "place them" from "start them", so the open field and the yard share the mobs' own rules; the open field draws the same random numbers in the same order |
| `engine/systems/yardStep.ts` and the horde's refill | quota and field less the piece's share |
| `engine/yard.ts` | the piece's gates and countdown in the yard's state, for the view |
| Client | the gate glow reads that state; the events `rats`, `mosquitoes` and `pair` already have their effects and sounds |
| `docs/` | `enemies.md`, `yard-design.md` sections 5 and 16, `yard.md` |

- **Art, sounds, words:** none. All three are drawn, baked and voiced, and nothing new is announced in text.
- **Tests:**
  - each piece comes on waves 7 and 11 of its map only; never in 1-1, yard 1, yard 4, the hall or behind the
    three doors
  - it enters by gates and stays inside the walls on both screens
  - every plan leaves the tide a lane, and no rat stops before the far wall
  - the field never passes 220, and the quota drops by the piece's share
  - a pair stays chained through a yard's change of side, and none is left when the doors open
  - the same for four heroes
- **Golden values:** new ones for stages of maps 1, 2 and 4. Two guards: runs without a stage stay bit for bit
  as engine 68, and so do stages of maps 3 and 5 against the build before.
- **Challenges:** the same seed plays differently afterwards on maps 1, 2 and 4, so this belongs before the first
  daily or weekly stage challenge is live, in the same engine version as the stages' release.
- **Work:** about 2 days to build and test, 1 day to measure and set the numbers. The peddler adds half a day.

**Measure again** (`npm run yard -- lines`, chapters of maps 1, 2 and 4, both screens, before and after):

| Line | Why |
| --- | --- |
| P2, stage 3 won: casual 40–60 %, skilled over 80 % | the pair's cost; settle it at 192 seeds, 96 still move by 5 points |
| P1, P4, camper and circlers at or under the casual | a tide or cloud may feed a hero who stands still |
| Crowd and Yards, 45–75 s | whether the share held back is right |
| Signs, within 12 points | three doors now also skip a set piece |
| P6, mowing in every plan at least 90 % | map 1, 2 and 4 plans with the piece in |
| P5, frames | only if the field passes 220 or the tide shows in a slowed browser |
| P9, journey 55–65 days | only if a per-stage row had to change |

P3 does not change: 1-1 has none. If P2 falls on map 4, first drop the pair from yard 3, then lower its health;
do not touch the chapter's rows for it.

## 5. Seen on the way, not part of this

- The late mobs of chapters 11 and up (mask, serpent, fuse) do not come in a stage either: `lateSystem`
  returns in a yard. That gap touches every map and wants a decision of its own.
- On this branch the death screen's "next goal" (`client/src/ui/hud/deathInfo.ts`, `nearestGoal`) still asks
  for shrine waves, with no check for a stage, so it can promise a shrine that never comes.

## 6. To decide

1. Bring back the tide, the mosquitoes and the pair as in section 3, or leave some out?
2. Drop the peddler (proposed) or keep him as the alternative says?
3. Twice a stage from chapter 1 on, or once, in yard 3 only?
4. Build it right after Y3, before the stages' release (proposed), or later?
