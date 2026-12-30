# Yards: the run as five walled yards

Status: **design, approved with its seven decisions (section 15), not built** (2026-12-24). The owner played the prototype
([yard.md](yard.md), branch `yard-prototype`) and chose to go on to the full design without a second
prototype round. So this document carries what the prototype did not measure as numbered checks
("Proof", section 13) that gate each step of the build, with the fix ready where a check may fail.

Numbers marked *(tune)* are starting values. Numbers without the mark were measured by the prototype's
bots (24 seeds, chapter 1, no gear; the tables are in [yard.md](yard.md)).

## 1. Why

Two problems of the open field, on the web portals and on phones:

1. **A run is too long.** A chapter is 50 waves, about 13 minutes, more from chapter 3. Portal sessions
   are short (Playgama's average is under 5 minutes), a death late in a run costs ten minutes, and the
   build only comes together in the last third.
2. **A field without an edge has no place to put things.** Obstacles, goals, a second hero, a race:
   each needs a bounded space. On an endless field the horde spawns on a ring round one hero, so
   every such feature fights the spawn rule first (co-op needs a leash, [coop.md](coop.md) section 5).

The answer is one change of form: **a run is a stage of five walled yards, the last one a hall with
an elite or a boss, five to six minutes long.** A chapter is five stages.

What the prototype settled:

- **The mowing is stronger inside walls, not weaker.** At 2400×2400 (3400×2000 in landscape, 3200×2000 since Y1) with
  250 % of the open field's mobs, a moving hero fells 1.9× (landscape 1.5×) the open field's kills a
  minute and sees 54–64 % more mobs on screen.
- **It is not tower defence.** A hero who stands still or camps a corner fells 57–84 % of what a mover
  does and takes longer; moving through the horde is the best way to play.
- **A short run completes a build.** Five and a half minutes reach level 30 (landscape 27), the level a
  50-wave chapter ends on.
- Five yards and one yard play within 5 % of each other, so the yard can be the unit that carries
  obstacles, choices and the boss.

## 2. Pillars

Every rule below is checked against these. The first two answer the owner's worry (the mowing feel
lost, or the game turned into tower defence) and are measured by bots, not argued.

1. **Mowing first.** Nothing added to a yard (obstacles, goals, hazards, doors) may take the casual
   mover's kills a minute or mobs on screen more than 10 % under the empty yard's.
2. **The hero goes to the horde.** Nothing in a yard is defended, nothing but a hero is attacked, and no
   goal asks him to stay in one spot longer than 8 s. A bot that stands still or camps must fell less
   than one that moves, in every yard kind.
3. **Short and whole.** A stage is 5–6 minutes, ends on a named foe, and reaches a finished build
   (an evolution by the fourth yard for a player who picks toward one).
4. **Walls are for play.** A wall or an obstacle is something to kick a body into, to step behind or to
   run round; one that only narrows the field is cut.
5. **One rule set for one to four heroes.** The horde enters through gates, never round a hero, so the
   same yard plays solo and co-op.

## 3. Words

| Word | Meaning | Player sees |
|---|---|---|
| **Yard** | One walled field, about a minute of play | "Yard 2/5" on the HUD |
| **Hall** | A stage's fifth yard, with its elite, mid-boss or boss | The hall's name, the foe's bar |
| **Stage** | One run: four yards and a hall | "3-2" (chapter 3, stage 2) |
| **Chapter** | Five stages on one map; the fifth holds the chapter boss | As now |
| **Door** | The way from a cleared yard to the next, with a sign | A warm-lit archway |
| **Gate** | Where the horde comes in | A cold-lit archway |

Waves stay an engine word. The HUD of a stage run shows the yard counter and a bar that fills with
kills until the doors open; no wave number (the wave counters contradicted each other in the newcomer
audit of 2026-11-06, and a yard has one goal to show).

The fiction is the temple's own: a Chinese temple is a row of courtyards on one axis, gate to main
hall, so the monk walks in through the mountain gate and fights his way yard by yard to the hall. The
other four maps need their own enclosure (section 12). World words go into both themes' tables; the
corgi's are written (zone, vault) though its art stays frozen.

## 4. The stage

```
yard 1 ─ doors ─ yard 2 ─ doors ─ yard 3 ─ doors ─ yard 4 ─ hall door ─ hall
 horde   choose   horde    choose   horde   choose   horde               foe + horde
                  + elite           + elite          + elite
```

- **A yard** is four waves. A wave ends when its quota of kills is felled (`STAGE.horde.kills`, 720 to
  920 by yard, 80 % of that in landscape, the fallen coming back through the gates) or after 18 s. About
  65 s a yard.
- **An elite** walks in through a gate in each of yards 2, 3 and 4 (the engine's every fifth wave, as
  the prototype played it).
- **The hall** has no waves: its foe comes in through the far gate after 3 s and the gates
  feed three quarters of yard 4's horde until it falls. Those mobs leave 12 % of their gems: with all of them
  they fed a run so many levels that its foe fell before anybody had seen it (Y1 cut the horde to 12 %
  instead, and the hall was the longest and emptiest part of a stage). The stage is won on that
  tick, and what still stands drops with it, as a chapter boss's fall does now.
- **Length**: 4 × 65 s + three door walks + a hall of 40–70 s is 5 to 6 minutes; the prototype's
  20 waves took a median 5:26 (p90 5:52). Pass line: median 5–6.5 minutes, p90 under 8, in every
  stage of every chapter, the won runs judged; a yard's median 45–75 s; the hall at most 22 % of the run.
- **Losing** pays by yards cleared (section 9). One rewarded-ad revive a stage, as now.
- **Left mid-way**, a stage is offered again at the next launch (`meta/resume.ts`; built 2026-12-27).

### The hall by stage

| Stage | Hall | From today's chapter |
|---|---|---|
| 1 | The map's elite (a pair from act 2) | the elite waves |
| 2 | The first mid-boss | wave 20 |
| 3 | The map's elite with the previous map's (affixes by act as now) | waves 15, 30, 45 |
| 4 | The second mid-boss (a night boss from act 2) | wave 35 |
| 5 | **The chapter boss** (act 4: the boss rush) | wave 50 |

Chapter 1's first stage is the first run (section 10).

## 5. The yard

As the prototype built it (`YARD` in `engine/yard.ts`, rules in `engine/systems/yardStep.ts`):

- **Size** 2400×2400 in portrait, 3200×2000 in landscape (the prototype's 3400 left a mover 95 % of the
  open field's near mobs): a little over two screens either way, so
  there is room to run and the walls are always near enough to use. Smaller (1800²) had no room;
  bigger without more mobs thinned the crowd.
- **Gates**: three in each wall. One wall is **lit**: 60 % of the horde enters through its gates, the
  rest through the others. The lit wall changes every 10 s and shows 2 s ahead (the gate's light
  through the archway), so the hero always knows where the crowd will be thickest and goes there.
- **Density**: the prototype had 250 % of the open field's mobs on the field. A stage has a table of its own
  instead (`STAGE.horde.field`: 205, 210, 215, 220 by yard, the same in every chapter), full from its first wave.
- **The camera** stops at the walls.

What changes for the full game:

- **The wall the hero came in through has no gates.** From yard 2 on he enters by the south door and
  the horde comes from the other three walls; the lit wall turns among those. (The prototype put him
  260 units from a wall whose gates let mobs in 220 deep: the standing-still bot won 4 of 24 runs in
  five yards against 24 of 24 in one yard, and I read that as the entrance, not the yards. Check P3.)
  Yard 1 starts in the middle with all four walls live, which keeps the first run's opening packs.
- **A cap on mobs on the field** (`YARD.fieldMax`, 220; the frame test P5 leaves it there). Later
  chapters grow by mob health, kinds and hurt, not by count: every yard of every chapter is near the
  cap. (Y1 still took the count from waves 1 to 16 of the open field: 30 mobs in its first wave, 142 in its last.)
- **No arrow to a lit gate that is off screen.** The owner turned it down on 2026-12-24; the gate's
  light and the crowd itself show the way. Doors are a different matter and have a fallback (P8).
- **The map's set wave** comes through the gates on the third wave of yards 2 and 3 (`STAGE.set`): map 1's rat tide from a side gate to
  the one across, map 2's mosquitoes from the lit wall, map 4's Wuchang pair from two gates of it. Not in 1-1, nor behind the Coin,
  Bell and Mark. Its gates blink 1.5 s ahead and as many of the horde rest meanwhile: [yard-map-waves.md](yard-map-waves.md).
- **The elite countdown** on the HUD counts the yard's waves by kills, not by the clock (the
  prototype's was wrong in yards).
- **Co-op size**: one yard for everybody, whatever their screens: 3400×2400 *(tune)* for two heroes.

### Doors

When a yard's last wave ends: every mob bursts and leaves its gems, the gems fly in, the yard's reward
is paid (a card panel only where there is something to choose), and **two gates of the north wall
turn into doors**: the cold light goes warm and a sign hangs over each. The hero walks through one.
There is no panel and no timer; the sim runs on an empty yard. After yard 4 the middle gate opens
alone: the hall door, larger, with the foe's mark over it.

A sign says two things: what waits in the next yard and what clearing it pays.

| Sign | The next yard | Pays when it is cleared | From |
|---|---|---|---|
| **Sutra** | the plain horde | a free pick (the shrine's Insight) | always |
| **Medicine** | half the health back as he walks in, then the plain horde | full health | always |
| **Coin** | a swarm yard: mobs of half the health that leave half again as many gems | one more yard's copper | the second run |
| **Elite** | one elite more, hunted for its cards | two picks, when that elite falls (not when the yard is cleared): one that lives follows him to the next yard and pays there; the hall takes it, and its picks, away | 1-2 |
| **Merchant** | the plain horde | the wandering merchant's two wares, for the run's copper, then a free pick, bought or not | 1-2 |
| **Blood altar** | the plain horde | give half the health for two picks, or walk on | chapter 1 cleared |
| **Bell** | the trial runs in it (fell 200 in 20 s, or no blow for 15 s) | one more yard's copper if won | chapter 1 cleared |
| **Stele** | a curse from here to the stage's end | the curse's copper (half a yard's for every yard cleared under it) | chapter 2 |
| **The map's mark** | the map's mechanic at work (section 6) | a free pick | chapter 6, where the map's rule starts |

- The two signs of a pair differ, and at least one is Sutra, Medicine or Coin: nobody is forced into
  danger. A stage shows each risky sign at most once.
- The offers come from a PRNG stream of their own (the seed fixes them, so a challenge's doors are the
  same for everyone and a replay plays them again).
- Yard 1 has no sign; its reward is fixed (nothing in the first run, a free pick afterwards).
- Three choices a stage. Today a 13-minute chapter has nine (five shrines, two sites, two steles), so
  the rate is the same.
- This is where the shrines, the wayside sites and the curse steles of [run-variety.md](run-variety.md)
  go. Their cards, numbers and bots stay; their waves (5, 12, 15, 23, …) go. The shrine's Offering is
  dropped: the stele is the same bet.
- Bots pick a door as they pick a shrine card (`engine/bot`: Medicine under 60 % health, then by
  style: the casual one safe signs, the Sutra first (a second casual one, the Coin first), the skilled one the Coin and the Sutra, then the Elite; the Stele
  last, since its curse pays only copper).
- **Co-op**: the door a majority of the living heroes stands at after 10 s *(tune)* opens; the host's
  on a tie.

## 6. Yard kinds

All built from what the game has; no new mob, elite or boss.

| Kind | What is different | What it asks |
|---|---|---|
| **Horde** | nothing | mow |
| **Swarm** (Coin) | the map's swarm kind and its frail mobs, half their health, half again as many gems (not more mobs: every yard is at the cap already) | mow harder: the reward yard |
| **Elite** | a second elite on wave 2 | keep moving with two to read |
| **Trial** (Bell) | the bell's trial during waves 2–3 | a short sprint or a clean 15 s |
| **Cursed** (Stele) | the curse on the horde to the end of the stage | a harder run for copper |
| **The map's** (Mark) | the map's mechanic at work through all its waves | below |

The maps' mechanics ([content.md](content.md) "Map mechanics") were written for a field with no edge
and get better with one:

| Map | In a yard |
|---|---|
| 1 Ruined Temple | **Incense altar**: one lights in a different corner each wave; 8 s in its ring pays. It moves, so it sends the hero across the yard and never holds him |
| 2 Misty Marsh | **Gas bubbles** drift in from the gates; kicked into the lit side they clear the doorway |
| 3 Snow Pass | **Ice pillars** are part of the yard's plan (section 7): cover, then a freeze to spend |
| 4 Ghost Market | **The ghost soldiers** march in through one gate and out through the one opposite: a lane the player learns to read from the gate's light |
| 5 Demon Peak | **Ghost-fire vents** lie at fixed places of the plan instead of round the hero |

No yard asks the hero to defend a thing or to hold a place for the length of a wave (pillar 2). The
goals written on 2026-12-23 that did (hold the bell 45 s, break the altars that feed the horde) are
dropped: the first is the tower-defence yard, the second sends the hero to camp the gates.

**As built** (Y2; `MARK` in `engine/maps.ts`, `systems/yardMark.ts`). The sign is the tenth, Mark, from the chapter the map's
rule starts on. The mechanic works in that yard alone and at places of the yard: an altar in another corner each
wave (filled, it pays half a yard's copper), five pillars or vents at fixed spots, bubbles that drift in from the gates, soldiers that cross
once a wave.

## 7. Obstacles

Obstacles are the reason for walls, and the largest unproven part (P6).

- **Kinds.**
  - *Stone* (a wall piece, a pillar, a great bell): stops walkers, bullets and kicked bodies; a kicked
    body bursts on it, as on the arena's walls. This is what makes the Holy Kick a positional move.
  - *Water* (a pond, a pit): stops walkers. Flyers and ghosts cross it (night crows, wisps, the
    mosquito ring, the water ghost rises from it). Bullets and kicked bodies fly over.
  - *Breakable* (jars, a stall, a snow heap): the engine's props. A touch of 6 ticks or a kicked body
    breaks it; some hold gems or a heal.
- **Grid.** A yard is a grid of 80-unit cells (30×30, or 40×25 in landscape). Obstacles fill whole
  cells.
- **Finding the way.** One flow field over the grid, a breadth-first pass from every living hero's cell
  at once (about a thousand cells, integers only), remade when a hero changes cell and at most every
  6 ticks. A mob with a clear line to its hero walks straight at him as now, so an open yard plays
  exactly as the prototype; a mob with stone or water in the way follows the field. Flyers ignore
  water; ghosts ignore both. The field is the same for one hero and for four.
- **Rules for a plan** (checked by a test over the whole table, not by eye):
  - obstacles cover at most 12 % of the cells;
  - no passage narrower than four cells (320: a hero is 120, and a pile needs room to pile);
  - every free cell reaches every gate and door (no pockets);
  - nothing within three cells of a gate or door, so the horde pours in freely;
  - the south third is open, so a hero entering can read the yard before it closes on him.
- **Plans are written by anchors, not by cells**: a plan lists pieces at percent positions of the yard
  ("a pillar row at 30 % and 70 % across, a pond in the middle"), resolved to cells for the portrait,
  landscape and co-op sizes, and mirrored left-right by the seed. About eight plans a map and six
  shared *(tune)*, each tagged with the chapters it may appear in.
- **Shapes** come from plans, not from new walls: a ring (a large block in the middle), a bridge (two
  halves joined by two wide gaps), an avenue (two long rows). The outer wall stays a rectangle, so the
  wall code, the camera and the gates do not change.
- **Where they appear.** None in stages 1-1 and 1-2. From 1-3 on, in yards 2–4 of a stage; yard 1 is
  always open (the build is weakest there). Boss halls have no stone or water in the first version:
  the bosses' moves (the judge's lines, the carp's dives, the abbot's slam) were drawn for open
  ground. Elite halls may have pillars.

**As built** (Y2; `engine/terrain.ts`, `flow.ts`, `plans.ts`, `obstacles.ts`, `systems/jars.ts`), where it says more than the above
or differs from it:

- Each living hero has a field of his own, remade only when he steps into another cell; the last eight are kept, so there is no
  wait of 6 ticks. A field follows from the terrain and the cell alone and is no part of the state.
- The clear line is tested against the blocks' edges, with room for a mob's body, not cell by cell.
- **Mobs on a way round a stone do not queue.** On open ground a mob waits behind the one ahead; at a stone's corner that made a
  plug, and 25 of the 46 plans lost more than a tenth of the mowing by it.
- A gem, a jar and the map's marks never lie in a stone or a pond.
- The state holds the plan's number, whether it is mirrored, and the jars; the cells follow from those.
- 46 plans: six for any map and eight a map, each from a chapter on. Two yards running never have the same one.
- Four jars stand in a yard with a plan. A hero beside one for 6 ticks breaks it, as does a kicked body. One in four heals 12 %, the others
  spill gems. Each map draws a thing of its own (section 12).
- Every size of block the plans use has a picture on every map (`client/src/game/stonePlan.ts`), exactly on the ground the engine
  blocks. Its test fails when a plan brings a new size: draw it first (`tools/yard_obstacles.py`, then `tools/pack_yard.py`).

## 8. Chapters and the journey

- **20 chapters × 5 stages = 100 stages.** Chapter c plays map ((c − 1) mod 5) + 1 and the acts add
  their rules as now (`engine/chapters.ts`, `acts.ts`). Clearing stage 5 clears the chapter; every
  unlock tied to "chapter N cleared" stays where it is ([unlocks.md](unlocks.md)).
- **A stage starts at level 1.** The build does not carry from stage to stage: a stage is a whole run.
- **Difficulty.** A chapter's `LADDER` percents stay the chapter's. Inside it the five stages take a
  share of the chapter's extra (over 100 %), ramped in over the stage's waves as `CHAPTER_RAMP` does
  over 50 today: 18 % for hurts and foes in every stage, and 6 to 22 % for the mobs' health, less in the first
  stage than in the fifth and less in the late chapters. (This page first asked for 40, 70, 100, 130, 160 % of both. Pressing the
  curve into 16 waves already hardens the mobs three times as fast: at those shares the casual bot won 1 of 48 third stages.)
  Mob health by wave is the chapter's curve up to wave 42 (wave 20 in 1-1) pressed into a stage's 16 waves and its hall.
  On top **every one of the hundred stages has a hurt of its own**, 180 to 1155 % (82 % of that in landscape): the stages
  differ by this one, which the whole horde feels, and no longer by the share. A first run
  (1-1) has another, 150 % (`firstHurt`), so that tuning the others leaves it alone. From chapter 8 on the four yards ask for
  108, 98, 92 and 62 % of the quota. These are tables in the engine (`STAGE`, `STAGE_ROWS`), set by the bots of `npm run yard`
  and not by a formula ([yard.md](yard.md) "Every stage its row").
- **The targets** ([design.md](design.md) "Pacing targets"), restated per stage:
  - the first run (1-1) is won by most new players;
  - chapter 1 is cleared on the first or second day;
  - a stage takes 1–4 tries; a chapter's fifth stage may take more;
  - a casual player clears chapter 20 around day 60, as now (`npm run journey`).
  Minutes played to the end stay about the same: today 20 chapters of several 13-minute tries, then
  100 stages of a few 6-minute ones.
- **Stars** per stage, the same three (cleared; without a revive; health never under 50 %). 300 in
  all. The six star blessings move from every 10 stars to every 50. **Hard mode** opens per chapter
  at 12 of its 15 stars *(tune)*. It keeps the open field's harder foes (`HARD.foe`), but not its 250 % health and 122 % hurt: with
  those the timer ended the late yards and even the skilled bot won 0 to 13 % in chapters 8 and 12. A hard stage has 160 % health
  and a hurt per chapter, 100 to 335 % (`HARD_HURT`), at which the skilled bot with the gear of a chapter later wins about half of his tries.
- **Grit** gathers on the first uncleared stage; a loss there adds 1 % attack and 1 % health, a quarter to a third of what it adds in a chapter's
  run, since a stage takes fewer tries (`BALANCE.stages.grit`).
- **What goes.** In a stage run the open field's late rules have nothing to do: kill-gated waves are
  the yard's own rule, mobs cannot be outrun inside walls, so `PACE.lag*` is off. Of the late ground's
  chase rule a stage keeps the half about blows, for every mob and from chapter 3 on (`STAGE.chase`):
  they grow with the time a hero has kept running, and the count fades, not falls to nothing, when the
  horde breaks his stride. The late mobs of act 3 come by the gates, on top of the horde
  ([yard-late-mobs.md](yard-late-mobs.md)). Check P4 asked for it (Y1.5).

## 9. The meta around a stage

- **Copper per minute stays.** A cleared yard pays 40 × the chapter's multiplier, so a stage pays 200
  in chapter 1 for about 5.5 minutes where the chapter paid 500 for 13. A lost stage pays its cleared
  yards: every session pays, however short. The doors bring the casual bot 17 % on top (3.1 waves a run to the yards' 18);
  the journey's length hardly notices (P9).
- **Gear drops per minute stay**: a stage's drop chances are the chapter's scaled by its length; a
  chapter's fifth stage always drops one.
- **Chests**: one per stage on its first clear, five a chapter as now (they replace the chests of waves
  10–50), opened on the lobby's chapter card. *Decided (2026-12-27)*: **the tap on the lobby's path is the one
  place that pays it** (`openStageChest` in `client/src/meta/stageClear.ts`). Winning only sets it waiting: the
  strip and the results show a chest without its contents counted into the copper, `stagePay` names what is in it,
  and nothing else adds it. The claim is kept per stage with its open-field twin, so a chest an old save opened stays
  opened. A chest no one opens waits; it is a reason to come by the lobby.
- **Results.** Each results screen today loses about 29 % of players, win or lose, and a stage ends
  2.4 times as often as a chapter. So **a won stage has no results screen**: the hall's far door
  opens, the rewards show on a strip over the HUD (copper, the drop, stars, the chest, the ad's
  double), and two buttons stand under it: **Next stage** (the default; walk through the door and the
  next stage loads behind it) and **Lobby**. The full results screen stays for a lost stage (with
  "Power up & play again"), for a chapter's fifth stage and for whatever opens a new thing (a relic,
  a monk, hard mode). *Built (2026-12-26, `client/src/ui/hud/stageStrip.ts`, `game/wonWalk.ts`;
  real pay since 2026-12-27, below)*. The strip lies at the foot of the screen, not over the HUD: the door is
  north and the thumb is south. The walk to the door is the view's alone, so the run and its replay end
  where the hall's foe fell. The run's `run_end` is sent as the strip comes up (`RunFlow.tellStage`), and
  `endStage` in `ui/shell/run/stageEnd.ts` pays and keeps it in the same moment, so a page closed on the strip loses nothing.
- **What a stage pays** *(built 2026-12-27, `settleStage` in `client/src/meta/stageSettle.ts`)*. Copper, xp and drops are
  `stagePay`'s, reckoned on the save as it was before the clear; a lost stage pays the yards it cleared. **The doors' copper**
  (the run's `variety.copper`: + Coin, Bell, Stele and the altar's mark, − the Merchant's wares) is settled with it as in a chapter run
  *(since 2026-12-29)*: in waves of copper, with training's bonus, won or lost, never below none. The strip's copper includes it, and the
  results name it on their "Wayside" line. A ware costs 2 or 3 waves where a yard pays 4, so a run that buys much and falls early may be paid
  no copper. They go
  into one save with the clear and the grit. The grit belongs to the first uncleared stage alone, in and out: only there
  does it strengthen the hero, only a loss there adds to it, only its clear ends it. Won or lost, the stage counts what a
  chapter's run counts, by the same code (`creditRun` in `progress.ts`, `payRun` in `ui/shell/run/runResults.ts`): runs,
  kills, foes and the Codex, the relic's mastery, daily tasks and weekly goals (a cleared yard as `stages.yardWaves` waves),
  techniques, achievements, lanterns and an event's bounty. The lanterns' bonus for a clear is a chapter's, so
  the fifth stage's. A stage from a link (`?direct&yard=8-3`) pays and keeps nothing.
- **The ad's double** follows the results' rules (the placement `double`, the same host checks): on the strip it is a
  small ×2 button beside the copper, gone once used or where there is no ad. The copper shown is already kept, and the ad adds as
  much again when it is seen to the end. Next stage and Lobby stay live while it plays.
- **A won stage goes on to the full results instead of the strip** when it opened something they have to name (the
  chapter's first clear, a relic, a monk, a spell, hard mode by its twelfth star) or brought a gift or lesson cards.
  Their main button leads to the next stage, after a fifth one to the next chapter. A lost stage's results do not
  point to the daily challenge: a stage is already the short run it offers.
- **Interstitial ads** keep their pacing by minutes, not by runs.
- **Lobby.** The chapter card becomes the chapter's path: five nodes (four lanterns and the boss in
  its moon gate) with stars under each, the next one lit; PLAY starts the lit one. Both layouts.
  *Built (2026-12-26)* on the save's own stages, behind the development switch `?stages` (docs/design.md
  "Chapter path"). **What has to change when the stages ship**: `STAGES_SHIPPED` in `client/src/meta/stagesLive.ts`
  becomes true (the whole day: [release.md](release.md) "Release day of the yard stages"). Done since (2026-12-27): the pay, what a stage counts, what a
  fifth stage's results name, and hard mode's locked line, which asks for 12 of the 15 stars (`lobby.hardLockedStages`);
  a new save's first run is its own stage 1-1 (section 10, `client/src/ui/shell/shellOpening.ts`), and a save that played
  the short run and won no stage opens in the lobby on 1-1; a stage closed halfway is offered again at the next launch
  (`RunFlow.keep`, `client/src/meta/resume.ts`) and paid once. A dev link's stages and challenges are not kept.
- **The HUD** of a stage: the yard counter and the kill bar where the wave line was. *Built (2026-12-26,
  `client/src/ui/hud/stageString.ts`)* as a string of beads: a gold coin for each yard cleared, the yard's quota as
  small beads that fill, one bead for each yard to come and the hall's gate at the end. A lost stage's results show the same string.
- **Daily challenge**: one stage of the furthest chapter (its second, the first mid-boss), the day's
  seed, doors and mutator: what it is today (20 waves to the mid-boss) in the new form.
  *Built, with the weekly (2026-12-27)*, server and client, off behind one constant ([live-ops.md](live-ops.md) "As stages").
- **Weekly challenge**: one boss stage with the fixed loadout, unlimited tries, ranked by clear time.
  It was a 13-minute chapter; a 6-minute stage means more tries and a tighter board.
- **Season trial**: the season's hard chapter with its mutator and no revives; the milestones move
  from waves 20, 35 and 50 to its stages 2, 4 and 5. *Built (2026-12-27)*, played one stage at a time, behind the
  same switch as the path ([economy.md](economy.md) "Season trial", "As stages").
- **Boards**: one per chapter and mode, the fifth stage's clear time. The other stages keep a personal
  best. A hundred boards would each be empty at our traffic.
- **Arena** becomes the endless yard: one yard with the yard's rules (size, lit side, density), waves
  without end, its own board. It replaces both the 3200 arena, where the bots fell half the kills, and
  the 50-wave chapter as the long run. *Built (2026-12-28)*, behind the same switch as the path
  ([yard.md](yard.md#the-endless-yard)).
- **The open-field chapters are retired** one release after the stages ship (section 14). Until then
  they are the fallback behind the kill switch. *Built (2026-12-28)*: a `field` rule sends a build back to them
  and forth again with nothing lost ([platforms.md](platforms.md) "Kill switch").
- **Save, version 11.** A cleared chapter becomes its five stages cleared with the chapter's stars. On
  the first uncleared chapter, a best wave of 10, 20, 30 or 40 clears stages 1 to 4 with one star.
  Claimed chests map one to one (wave 10 → stage 1, … wave 50 → stage 5). Hard mode the same. Clear
  times and the old boards are not carried (a stage's time is not a chapter's). Grit moves to the
  first uncleared stage. Old saves in the corpus test (`client/src/meta`) get a stage-shaped
  expectation each. *Built (2026-12-25, `client/src/meta/stages.ts`).* A cleared stage is one with a
  star, so the save holds stars, times and claimed chests per stage and no clears of their own. The
  chapters' worth is added on every read, not only on the upgrade: until the open field is retired its
  runs write the chapter fields alone, and they must count here too. The other way round,
  a won stage writes the chapter's best wave and, with all five, its clear and stars, a stage chest its open-field twin
  (`client/src/meta/stageClear.ts`), so the unlocks read one truth. *Decided (2026-12-26):* the short
  first run gives chapter 1's first chest at wave 5; a save that stopped at waves 5 to 9 with it unopened
  gets it once stage 1 is cleared, not before.
- **Server.** `RunConfig` carries the stage; the re-simulation, the limits and the dashboard's rows go
  by stage ("3-2", hard "H3-2"). `run_start` and `run_end` carry `stage`, the yards cleared and the
  doors taken; new events only for the door (`door`, with both signs and the one taken), which is the
  one new decision we need to read ([events.md](events.md)).

## 10. The first run

Stage 1-1, and unlike today's short first run **it is a real clear**: the first session ends on a win
that counts, opens 1-2 and pays a chest.

- Its opening is today's: the horde in packs under a closer camera, the first hand-picked card with
  its blast, the hit-stop on the first elite ([design.md](design.md) "The first three minutes"). The
  goal line names the yard's doors, then the hall.
- No obstacles, no choice of doors: one door each time (Sutra, Medicine, Sutra), so the first run
  teaches one thing, walking through the warm door.
- Its hall is one big jiangshi. The twins are 1-2's.
- **A hero who has not moved** keeps the entrance guard (no hurt) until he moves, up to 3 s,
  and the move hint shows as now. Nearly half of Playgama's newcomers do not move at first; the
  first run must not kill them at a door.
- Pass lines: the standing-still bot survives 150 s in at least 90 % of seeds and falls before the
  hall (it should lose, late); the casual bot wins at least 90 %.

## 11. Co-op in a yard

[coop.md](coop.md) stands (two players, room code, lockstep relay, each hero's own loadout and
rewards, the engine and server work). The yard changes these parts of it:

| coop.md | With yards |
|---|---|
| A leash between heroes (section 5) | Not needed: the walls are the leash. An arrow at the screen's edge points to the friend |
| Newcomers and bosses spawn round a living hero | Gates. Nothing spawns in view by rule, and no code asks which hero is hero 0 |
| `wide` per hero for the spawn ring | One yard size for the room; only the cameras differ |
| The host chooses the chapter | The host chooses the stage; a clear counts for the guest only if the guest had that stage open |
| A downed hero is raised by the friend standing by (3 s) | The same, and everybody down is raised when a yard is cleared: a yard is the unit of failing together |
| Level-up cards: the world runs, the picker is shielded, 10 s (decision 1, option C) | **Kept as written.** On 2026-12-23 I proposed holding level-ups until the yard is cleared; a yard brings about six levels, and six panels in a row at a door is worse than C |
| Shrine cards | Door rewards: each hero gets the reward; a panel has the 10 s limit |
| Scaling by a co-op factor | The same, on the yard's density and the cap `fieldMax` (two heroes on a phone still obey the cap) |

Up to four heroes is a matter of yard size and the cap, not of rules; the first version stays at two.
Versus is not designed here: every stage has a seed and a clear time, so a friend's link to "beat my
3-5" comes from the weekly's link code almost for free, and real-time versus waits for co-op's data.

## 12. Look

The prototype's temple yard (stone walls, archways, lanterns, the horde's light through the gates) is
the pattern; `tools/yard_walls.py` makes a set from sources under `art/monk/ground/yard/`. `tools/yard_obstacles.py`
draws what stands inside, and `tools/pack_yard.py` packs it and the doors' signs for the game.

| Map | The enclosure | Stone / water / breakable |
|---|---|---|
| 1 Ruined Temple | courtyard walls, archways with stone lanterns | stele and fallen bell / lotus pond / jars |
| 2 Misty Marsh | a palisade of stakes and reeds, plank gates | stilt posts / open water / reed bundles |
| 3 Snow Pass | the mountain gate's walls under snow | ice pillars / a frozen crevasse / snow heaps |
| 4 Ghost Market | a street block, paifang gates with blue lanterns | stalls' stone bases / a well / effigy stands |
| 5 Demon Peak | a cave chamber, cracks glowing purple | rock teeth / a pit of ghost fire / bone piles |

- Doors are warm (gold light, a paper sign in the UI's own style); gates are cold. It is the art rule
  the game already has: warm is the hero's, cold is the enemy's.
- Signs have a sheet of their own (`art/yard/signs.png`; the choices in `art/monk/ui/signs/README.md`), readable at
  48 units. The map's mark shows the very thing that haunts that map; only the coin is the lobby's.
- Obstacles follow the sticker rule (thick outline, flat colour, one hard shadow) and stay cold or
  neutral; nothing an obstacle does may hide a mob behind it (a mob behind stone shows through its
  top third). They take under half of the ground's night (`STONE_NIGHT` in `yardView.ts`): they are painted cold, like the
  walls, and all of it turned them blue.
- Every screen in both layouts: the HUD's yard bar, the reward strip, the lobby's chapter path.
- Landscape's casual mover saw 95 % of the open field's near mobs in the prototype (the line is
  100 %): a yard 3200 wide brings 109 % (Y1). A stage's horde of its own (`STAGE.horde`) has it far above.

## 13. Proof

What the prototype did not measure, as checks with a pass line and the fix if it fails. `npm run yard`
runs them, each on stages 1, 3 and 5 of its chapters unless it names one, in portrait and in landscape: 24 seeds to
try a number, 96 to settle one. The hero's gear is what the casual journey through the stages (P9) brings to his first try
at each (`build/yardGear.json`; until Y3 a stand-in from the open field's journey). "The empty
yard" is the prototype's casual mover in the same chapter and shape. **The results** stand below the
table (Y3, 2026-12-27; the tables behind them are in [yard.md](yard.md) "The stages").

| # | Question | Pass | If it fails |
|---|---|---|---|
| P1 | Does the gate camper win the later chapters? In chapter 1 it fells 145–155 % of the mover's kills and finishes 30 % sooner, at 3–6× the hurt, which chapter 1 forgives | In stages 1, 3 and 5 of chapters 3, 8, 13 and 18 its wins are no higher than the casual mover's | **Gate fire**: a lit gate's light burns a hero who stands in it past 2 s. The light is already the warning. Second: the lit side's mobs come in at a run and spread |
| P2 | Does the difficulty hold with 5× the hurt a minute? Chapter 1 cannot tell: everything wins | Stage 3 of chapters 3, 8, 13 and 18: the casual bot wins 40–60 % of first tries, whether it likes the Sutra's door best or the Coin's; the skilled one over 80 %. Stages 1 and 5 are reported against a reference, 55–80 % and 35–55 %: each stage's own difficulty is Y3's | The stage shares and `LADDER.hurt` for stages; this is tuning, expected |
| P3 | Was the standing-still hero's death the entrance? | In 1-1, with the entered wall gateless: the still bot lives 150 s and comes as far as the hall in 90 % of its runs, wins none, and lives through the four yards as often as through a single one for as long; the casual bot wins 90 % | Enter deeper (500 from the wall); a longer guard |
| P4 | Can a hero still win by circling, inside walls? Not measured in the prototype | The circling bots win no more than the casual one, in the same stages (in 1-1 everybody who moves wins) | The act 3 late mobs' rule from chapter 3 on in yards: in force since Y1.5, as blows that grow with the run, since Y3 up to three times as hard (`STAGE.chase`) |
| P5 | Does a phone hold the frame rate? Measured only on a desktop slowed 4× | A real mid-range phone and an iPhone: no long frames at the cap on the saver tier and above, a steady 30 below it | Lower `fieldMax`, raise mob health to keep the kills' worth |
| P6 | Do obstacles keep the mowing? | Each plan: kills a minute and mobs on screen at least 90 % of the empty yard's; the share of mobs that take over 6 s from the gate to a hero at most 5 points above the empty yard's; the still and corner bots still fell less than the mover | Cut the plan; lower the cover limit |
| P7 | Do walls or density make the mowing? The prototype changed both at once | An open field at 250 % for comparison (one bot run, no design depends on it) | — |
| P8 | Do doors cost the run its pace? | The door walk under 6 s median for the casual bot; a person's first run needs no text to find the door | A beam from the hero's feet to the door after 4 s |
| Crowd | Is it a horde to mow down, by itself and not against a thinner yard? | On stages 1, 3 and 5 of chapters 3, 8, 13 and 18 the casual bot has at least 150 % of the open map's mobs on its screen (in portrait never under 18) and fells at least 150 % of its kills a minute; the first yard alone at least 80 % of its stage's mobs on screen | `STAGE.horde`'s field; then mob health |
| Yards | Does each part take its share? | In won runs, stage by stage: every yard a median of 45–75 s; the hall at most 22 % of the run, with at least half of yard 4's mobs on screen; the whole a median of 5:00–6:30, nine in ten under 8:00 | `STAGE.horde.kills` and `gateTicks`; the hall's foe's health |
| Signs | Is every door worth taking? | A casual bot that takes a sign wherever it shows wins within 12 points of the same seeds' usual rate | `SIGN_YARD` in `doors.ts` |
| P9 | Is the journey still about 60 days? | `npm run journey`: chapter 20 between day 55 and 65 for the casual player | Stage shares, grit, drop rates |

**What Y3 found** (every stage with its own row; first tries in the journey's gear, stages 1, 3 and 5 of chapters 3, 8, 13 and 18 where none
is named; portrait | landscape; P3, P8, crowd, yards and the hard rules on 24 seeds, the rest on 96). P6 and P7 are Y2's. P9 and hard mode were measured again on 2026-12-29, with the
set waves and the late mobs in, and seven numbers of `engine/stageRows.ts` moved ([yard.md](yard.md) "Every stage its row"):

| # | Verdict | Numbers |
|---|---|---|
| P1 | **Passes** | The gate camper wins 8 to 47 % where the casual bot wins 36 to 63 %, landscape 3 to 34 % against 39 to 70 %. Closest in portrait: 40 % against 41 % in 18-5 |
| P2, stage 3 | **Passes** | The casual bot wins 46 to 53 % in portrait and 47 to 60 % in landscape, whichever sign he likes, the skilled one 86 to 95 % and 86 to 92 % |
| P2, stages 1 and 5 | Numbers only | Casual 52 to 62 % in stages 1, 36 to 45 % in stages 5; landscape 52 to 70 %, 39 to 46 %. Nothing is far outside the references of 55–80 % and 35–55 % any more; the skilled bot's lowest in portrait is 80 %, in 8-5 |
| P3 | **Passes** | In 1-1 the standing bot lives 150 s and reaches the hall in every run and wins none; a single yard as long: 100 %. The casual bot wins 98 %, landscape 100 %. The prototype's five bare yards let it live as long in 21 % |
| P4 | **Passes, with a longer chase** | The better of the two circling bots wins 26 to 35 % in chapter 3, where the casual bot wins 36 to 59 %, landscape 21 to 25 % against 46 to 70 %. In 3-5 in portrait they won 44 % against 36 % before the chase rule went from four steps to eight (section 8); it changed no other bot's wins. Chapters 8 to 18, measured with four steps: 5 to 26 % against 41 to 63 %, landscape 4 to 15 % against 39 to 57 %; with eight they pass on 24 seeds |
| P5 | **To be measured again** before the release | See "The frames": Y2's hold; a first look at Y3's 18-5 on a busy computer showed 56 to 58 fps with more long frames |
| P6 | **Passes**, all 46 plans (Y2) | Each plan under all four yards against the same stage with open ones: kills a minute 91 to 102 %, mobs on screen 92 to 104 %, landscape 92 to 103 %, 96 to 106 %. **Not as first asked:** "every mob within 6 s" fails without a stone in sight (77 to 87 % of the mobs of an open yard take longer), so the line compares: at most 5 points more of them are late among the stones, landscape 3 |
| P7 | Numbers only: **density makes the mowing**, walls do not | Kills a minute in chapter 1: open field 1028, open field at 250 % 2077, empty yard 1989; landscape 991, 1990, 1694 |
| P8 | **Passes** | Median 2.9 s, p90 4.4 s; landscape 2.9 s, 4.6 s |
| P9 | **Passes** | Chapter 20 on day 59 in the median of 13 journeys (52 to 62; 2026-12-29, the doors' copper paid; 60 without). 468 runs, 38 minutes a day |
| Crowd | **Passes** | 26 to 33 mobs on screen, 183 to 310 % of the open map's, landscape 45 to 57, 229 to 327 %. Kills a minute 345 to 664 %, landscape 270 to 530 %. The first yard alone 100 to 143 % of its stage, landscape 92 to 127 % |
| Yards | **Passes**, every stage by itself, 1-1, 1-3 and 1-5 too | Yards 51 to 72 s, landscape 58 to 72 s. The hall 11 to 19 % of the run with 63 to 94 % of yard 4's mobs, landscape 12 to 20 %, 57 to 78 %. The whole 5:06 to 5:25, p90 at most 5:58, landscape 5:08 to 5:31, 6:20 |
| Signs | **Passes**; the Elite's door stands at the edge | Stage 3, casual, portrait / landscape, in points: Sutra 0 / 0, Medicine −9 / −9, Coin −1 / 0, Elite +12 / +10, Merchant −11 / −8, Bell −3 / −6, Blood −1 / +3, Stele −7 / −2, Mark −9 / −2. The Merchant failed in portrait on 192 seeds, −14; since 2026-12-29 its yard pays a free pick: −7 / +2 (below) |
| Hard rules | **Pass** | Of the empty yard's kills and mobs on screen the mover keeps 92 % or more, landscape 99 % or more. The still and corner bots fell 37 to 64 % of the mover's kills, landscape 42 to 70 % |

**The lines again, 2026-12-29**, with the set waves and the late mobs in (`npm run yard -- lines`, 24 seeds; none of its stages is one whose number
moved that day). P3, P4, P8, crowd, yards, hall, mow and stand pass on both screens. The others:

- **P2, stage 3: at the upper edge.** On 96 seeds (from 9000) the casual bot, the Sutra first, wins 46, 64, 59 and 63 % in chapters 3, 8, 13 and 18, landscape
  55, 50, 61 and 61 %, where the line asks for 40 to 60. Every miss is within chance, but the mean went from about 51 to 58 %, landscape about 57. The skilled bot
  stays over 80 %. The rows were left: a little easy, and no row is off by itself. The seeds are part of it: on 192 others the same numbers give
  53 %, landscape 51.
- **P1 passes but in 18-5 landscape** (58 against 50 %); on 96 seeds it passes there too, 43 against 52 %, and 46 against 47 % in portrait, still the closest.
- **Length:** the median win of 1-5 and 13-1 in portrait is 18 and 2 seconds under the five minutes.
- **Signs: every door passes, the Merchant since its yard pays a free pick.** On these 24 seeds four of eighteen were over 12 points, on 30 to 78 runs
  each: the Merchant −21 and the Medicine −13 in portrait (−5 and −4 in landscape), the Blood +13 (−7), the Stele +15 (−6 in portrait).
  On more seeds only the Merchant stayed over: −14.0 ± 3.3 in portrait on 192 seeds, −5.9 ± 3.5 in landscape (± is the standard error). The
  Medicine is at −10 / −9, the Blood at −5 / −3, the Stele at −4 / −11 on 96. It was the door that was weak, not the bot that shopped badly: its yard
  paid nothing that lasts, and all three wares at once did not mend it. **Adopted the same day:** a free pick for its cleared yard,
  `SIGN_YARD.picks.merchant: 1`, which brings it to −6.5 ± 3.6 and +2.3 ± 3.2 ([yard.md](yard.md) "The Merchant's door").

**What Y1 had passed too easily.** It judged stage 3 only, by the gear of the chapter's first visit. Its length line passed
by putting 1-1, where every run is won, in with stage 3. Its P3 checked less than the table asked for (neither the hall nor the single yard).
And its horde was compared with the empty yard only, never with the open map: on Y1's numbers the casual bot
had 119 to 176 % of the open map's mobs on screen, 27 to 56 % of that in the first yard, and the hall, the longest part of
some stages, held 8 to 15 % of yard 4's. Measured again with the new lines, Y1's rules fail P2 (too easy), Crowd and Yards.

**What stays open.**

- **The timer still ends the last yard of stages 3 and 5 in chapters 13 and 18** (a median of 72 s) for the casual bot. Elsewhere the lower
  quotas from chapter 8 on (`STAGE.horde.late`) let him open the gates himself.
- **A few even stages take about five tries** in the journeys (11-2, 11-4, 12-2), one more than the design's four. Players will tell whether that is a wall.
- **Taking the Elite's door wherever it shows is worth 12 points in portrait**, the most the line allows.

**The frames** (P5). Chrome at 390×844, 3× pixels, the CPU slowed, the bot playing yard 4 and the hall of 8-5, 18-5 and 20-5 against
waves 17 and 18 of chapter 18's open field (99 to 121 mobs); only runs with nothing else on the computer count. The test's own clock tops out at 57 fps.

- **4× (a rough stand-in for a mid-range to weak phone)**: 56 to 57 fps throughout, 0 to 0.2 % of frames with over 16.7 ms of work
  (the open field 0.2 %), the longest 19 ms; with the hall 0.3 % and 36 ms. As in Y1.
- **6×**: 56 to 57 fps and never a step down in quality, but a real 60 Hz screen would drop the frames that need over 16.7 ms: 3.7 to 12.7 %
  of a run, 22 % in the worst wave (Y1 1.5 to 6.4 %, 12 %; the open field 0.7 %). The saver tier brings 2.9 to 5.5 %.
- **10× (slower than the phones we aim at)**: down to the 30 fps tier within half a minute, then 27.5 to 28.5 fps, just short of it: 6 to 17 %
  of a wave's frames need over 33 ms (Y1 18 %). The open field runs at 51 fps.
- **Single long frames** of 52 to 71 ms at 6×, mostly as the hall opens. Both runs at 10× had one pause of 0.4 to 0.5 s that our own
  work does not explain; Y1 had one, too.
- **The obstacles' pictures** (Y4, 2026-12-26) cost at most 2 to 3 % of a frame's work: shown and hidden in turns of 45 frames within the same
  runs at 6× (18-5 twice, 20-5 once, yard 4, up to 254 mobs), the median frame needs 0.5 to 1 ms more with them. Whole runs with the new walls,
  signs and obstacles, yard 4 of 18-5, 30 s each, taken while the computer was quiet: at 4× 56.5 fps, 2.7 % of frames over 16.7 ms, the longest
  20 ms; at 6× 56 and 58 fps, 11 and 15.5 %, the longest 53 and 50 ms. That is somewhat more frames over 16.7 ms than in the lines above;
  the obstacles alone do not explain it, and three runs do not tell whether the walls, the signs or the day do. Measure again before the release.

`fieldMax` stays at 220. It holds the horde only: the mobs that others leave behind or split into come on top, and with a hero who does not die
the field stands at 245 to 274 for minutes in chapters 8 to 18. The frames were measured at up to 244, not at that peak.
What a slowed desktop cannot show: a phone's graphics chip, its heat, and Safari. If a real phone stutters, `STAGE.horde.field` is the first number to lower.

**P2's skilled half.** Y1's first measurement failed (52 to 65 %) with the bot at fault: it dodged only what was close,
which drove it into the walls, and left its doors and cards partly to chance. It now looks a second ahead, keeps off the walls with the horde
in reach, takes the Coin first and builds towards evolutions ([yard.md](yard.md) "The stages"). `human`, the same bot with a person's
reaction and a person's screen, wins within 10 points of it, so the skill the stage rewards is not reaction time. A stage rewards
skill, about 90 % against about 50 % on the same numbers, and leaves such a player little to beat. That is hard mode's part: there, in the gear of a chapter later, he wins 51 % of his tries over all 100 stages (chapters 45 to 58 %, but 35 % in chapter 6, 65 % in chapter 1 and 67 % in chapter 19).

Not for bots: whether a person likes choosing doors, and whether the reward strip keeps people playing
(the share of won stages followed by another, against today's 71 % after a results screen). Those are
read from players after the release.

## 14. Build order

Each step ends on its checks; a step that fails them is fixed before the next starts. Days are working
days at this autumn's pace and are estimates.

| Step | Work | Checks | Days |
|---|---|---|---|
| **Y1 Rules** (done, with Y1.5's stricter lines) | On the prototype's engine: the gateless entered wall, `fieldMax`, the hall, the stage's own waves and elites, doors and their rewards (shrine, wayside and curse cards moved), bots that pick doors, the later chapters in `npm run yard` | P1–P5, P7, P8 | 5–7 |
| **Y2 Obstacles** (done) | Grid, flow field, stone and water, movement kinds per mob, kick bursts on stone, plans by anchors with the plan test, the maps' mechanics in yards, bots that read obstacles | P6, the determinism lint, golden runs | 7–10 |
| **Y3 Journey** (done) | `STAGE` tables for 100 stages, hard mode, grit, copper, drops and chests by stage, the journey bot on stages | P2 again, P9 | 5–8 |
| **Y4 Client and meta** (the first four are drawn, 2026-12-26, branch `yard-client`; the lobby's path plays the save's stages behind `?stages` and a won one is kept, save v11 is in; the yard bar and the reward strip are built on `yard-hud`; a stage's real pay, its counts and the ad's double on `yard-pay`, 2026-12-27; the late mobs of chapters 11 and up on `yard-late-mobs`; the first run as 1-1 and a stage gone on with on `yard-first-stage`; the season trial's stages on `yard-trial`, 2026-12-27; the endless yard on `yard-arena`, 2026-12-28) | Doors, signs, obstacles and the four other maps' walls; the HUD's yard bar; the reward strip and Next stage; the lobby's chapter path; save v11 and the old-save corpus; challenges, trial, boards, server and dashboard by stage; analytics; strings in en and zh, both themes; both layouts and the layout sweep | `npm run check`, smoke, the layout baseline only shrinking | 15–22 |
| **Y5 Release** | Web first, for everyone (no experiment arm: 10–30 new players a version cannot split). Open-field chapters stay one release behind the kill switch as the way back (switch and way back built 2026-12-28, off: `STAGES_SHIPPED`; the day's checklist: [release.md](release.md)). Then Playgama, then the iOS hot update; boards and the weekly start new with the engine version | Read after two weeks: runs per session, the share of first sessions that start a second run, session length against Playgama's 5:00, day 1 | 3–5 |
| **Y6 Co-op** | [coop.md](coop.md) on yards | its own | 18–25 |

Y2's engine work, Y4's art for the four other maps and the lobby's chapter path can run as parallel
sessions once Y1 has passed, each on its own files. Y3 needs Y2's plans to exist, since obstacles move
the difficulty.

The engine keeps the promise the prototype made until Y5: a run without a stage in its config plays
bit for bit as engine 68, so nothing shipped changes while this is built on a branch.

## 15. Decisions

The owner took all seven as recommended on 2026-12-24; the design above is written to them.

1. **100 stages (20 × 5)** rather than 20 long stages or a new chapter count. It keeps every unlock,
   act and map where it is and only cuts each chapter in five.
2. **Retire the 50-wave open-field chapters** one release after the stages ship; the endless yard is
   the long run. Keeping both means balancing 20 chapters twice for ever.
3. **Doors are walked through, with no panel.** A choice made by moving fits a game about moving, and
   it adds no pause. The cost is that a sign must be read at a glance (nine icons).
4. **A won stage has no results screen**, only the strip and Next stage. It is the main answer to
   more, shorter runs meaning more places to leave.
5. **The weekly is one boss stage by time**, not a three-stage gauntlet.
6. **Co-op keeps coop.md's cards** (the world runs, the picker is shielded), not level-ups held to the
   door.
7. **Release to everyone at once**, with the old chapters as the way back.

## 16. Open questions

None. Answered:

- The maps' set waves come through the gates, without the peddler and the wave shrines ([yard-map-waves.md](yard-map-waves.md),
  built 2026-12-27).
- The late mobs of chapters 11 and up come in yards 2 to 4, all three ([yard-late-mobs.md](yard-late-mobs.md), built 2026-12-27).

## 17. What this does not do

- It does not bring players: the covers' click rates and the portals' rejections are a different
  problem.
- It adds no mob, elite, boss, spell, relic or currency. Everything in a yard exists today.
- It does not make the corgi's art: the corgi stays frozen and gets the words only.
- Real-time versus and matchmaking are not in it.
