# The yard prototype

A prototype on the branch `yard-prototype`, not part of the game: no lobby entry, no save, no
leaderboard, and `ENGINE_VERSION` stays where it was, since a run without `RunConfig.yard` plays to
the same bit as before. It asks one thing: **played in a small walled yard, does today's first run
still feel like mowing, or does it turn into standing still?**

The owner played it on 2026-12-24 and judged the direction right; the design of the full game built
on it is [yard-design.md](yard-design.md), and this page stays the record of what was measured.

Only the field, the spawning and the end of a wave differ from the first run (chapter 1, 20 waves,
the twins at the end). Mob kinds, health, elite waves and level-up cards are the same.

## Rules

All numbers are in the `YARD` table (`engine/yard.ts`), the rules in `engine/systems/yardStep.ts`,
the walls and gates (shared with the arena) in `engine/walls.ts`.

- The yard is 2400x2400 in portrait and 3200x2000 in landscape (3400 until Y1), with three gates in each wall.
- The horde comes 60 % through the gates of one side, the rest through any gate. The side changes
  every 10 s and its gates light up 2 s ahead.
- Two and a half times the mobs of the same wave of the open field are on the field (about 170 at the end).
- A wave ends once its horde has been felled 8.5 times over (6.8 times in landscape, 6.5 until Y1), or after 22.5 s.
- Mode `five`: the doors open after waves 4, 8, 12 and 16. The small mobs burst, their gems fly to
  the hero, and after 1.5 s he stands at the entrance of the next yard. Elites come along through a
  gate. Mode `single` plays all 20 waves in one yard.
- As in the arena: no shrines, ground hazards, run variety, rat tide or other set pieces.

## Playing it

`npm run dev -w client -- --port 5204 --strictPort --host`, then on the computer `http://localhost:5204/` or
on a phone in the same network `http://<the computer's address>:5204/` with `?direct&yard` (five yards),
`?direct&yard=single` (one yard) or `?direct&yard=open` (the same run on the open field). Each is a fresh
account's first run whatever the save says, and leaves nothing in it. The view is
`client/src/game/yardView.ts` (the camera, the dark between yards) over the pure `yardLook.ts`; `yardWalls.ts` draws the
walls and the gates' light where the pure `yardPlan.ts` puts them. Their art (`client/public/art/yard/`) is generated and
cut by `tools/yard_walls.py` (sources: `art/monk/ground/yard/README.md`), and loads only for a run in a yard.

## Measuring

`npm run yard` plays the bots on the open field and in both modes and judges the five pass lines;
its header lists the arguments. `corner` camps in a corner, `gate` walks from one lit gate to the
next and stands there. On 24 seeds (2026-12-24, landscape at Y1's 3200x2000 and 680 %):

| | kills/min | mobs on screen | hurt/min | won | median, p90 |
|---|---|---|---|---|---|
| **Portrait** open, casual | 1028 | 13.8 | 2 | 24 | 4:58, 5:04 |
| five, casual | 1953 | 22.7 | 11 | 24 | 5:26, 5:52 |
| five, skilled | 1949 | 21.9 | 10 | 24 | 5:31, 5:51 |
| five, still | 1276 | 37.5 | 86 | 4 | 7:08, 7:21 |
| five, corner | 1108 | 42.5 | 16 | 24 | 7:14, 7:20 |
| five, gate | 2862 | 38.2 | 35 | 24 | 3:44, 4:21 |
| single, casual | 2025 | 24.5 | 10 | 24 | 5:13, 6:01 |
| single, still | 1693 | 33.2 | 16 | 24 | 6:22, 7:08 |
| **Landscape** open, casual | 991 | 23.0 | 2 | 24 | 5:00, 5:05 |
| five, casual | 1661 | 38.6 | 9 | 24 | 5:11, 5:36 |
| five, skilled | 1646 | 38.5 | 7 | 24 | 5:13, 5:27 |
| five, still | 1155 | 57.8 | 75 | 5 | 6:49, 7:07 |
| five, corner | 1051 | 69.0 | 7 | 24 | 6:50, 7:08 |
| five, gate | 2472 | 57.3 | 48 | 22 | 3:32, 3:56 |
| single, casual | 1731 | 42.5 | 11 | 24 | 4:52, 5:30 |
| single, still | 1439 | 59.2 | 14 | 24 | 5:59, 6:36 |

All five lines pass in both shapes and both modes but one: mode `single` in landscape is over in a median of
4:52 (5:00 asked), and that mode is not the design. Until Y1 the landscape casual bot in `five` had only 95 % of
the open field's mobs near it (100 % asked); the narrower yard and the larger quota bring 109 %, the skilled bot 110 %.
What the lines do not say:

- **The gate camper kills the most** (145 to 150 % of the moving bots) and passes only because it is
  hurt 3 to 6 times as much; it still wins nearly every run, and faster. A player who can take the hits
  is paid for standing at the lit gate, more so than in the smaller yard (130 to 140 %).
- **Camping in a corner is safe**, only slow: it wins every run at about the movers' hurt. So does
  standing still in mode `single`. Chapter 1 is that easy on the open field too, where `still` also
  wins them all, so line 4 (the win rate) is at its ceiling and says little.
- The final level is 30 in portrait and 27 in landscape against 21 on the open field.

**The size.** The first yard was 1800x1800 and 2800x1600 with 130 % of the horde; playing it, there was no
room to run. A bigger yard alone thins the crowd (landscape 3400x2000 at 130 %: 68 % of the open field's
mobs near the hero, a median of 7:12), so the horde grew with it. At wave 18 a desktop holds 60 fps as before;
a phone-sized page with the CPU slowed 4 times averages 39 to 56 fps against 42 to 57, with a few more
single long frames. Not measured on a real phone.

## The stages

Y1 of [yard-design.md](yard-design.md) builds the stage on these yards: `RunConfig.stage` (1–5) beside the
chapter, four yards of four waves and a hall (`engine/stage.ts`, `systems/hallStep.ts`), and doors with signs
(`engine/doors.ts`). At most `YARD.fieldMax` (220) mobs are on the field, and from yard 2 on the wall the hero came
in by has no gate. A run without `stage` plays as before.

**Playing it.** `?direct&yard` is stage 1-1 as a first run, `?direct&yard=8-3` stage 3 of chapter 8 (any chapter and
stage), `&wave=N` starts at wave N (16 is the end of yard 4, 17 the hall). A stage plays with
the gear it was tuned with (`build/yardGear.json`) whatever the save holds; `&bare` with none. The prototype's modes stay: `yard=five`,
`single` and `open`.

**Measuring.** `npm run yard -- lines` judges the lines of the design's "Proof"; `lines=P2,length` only those,
`seeds=12 from=101` picks the seeds, `ch=3,8` the chapters, `stage=N` the stage (3 otherwise, always 1-1 in
chapter 1), `gear=` the gear, `portrait` or `landscape` one layout, `rows` prints the tables. `stage.hurt=170` tries
a number of the `STAGE` table without an edit. Win rates move by about 10 points between two sets of 24 seeds.

Stage 3 with the journey's gear (2026-12-24). Casual and skilled on 48 seeds, the campers and circlers on 24:

| | | kills/min | mobs on screen | hurt/min | won | median, p90 |
|---|---|---|---|---|---|---|
| **Portrait** ch 3 | casual | 894 | 13.7 | 71 | 46 % | 5:14, 6:13 |
| | skilled | 839 | 14.1 | 48 | 65 % | 5:37, 7:05 |
| | gate | 840 | 14.0 | 230 | 0 % | |
| | circling | 1054 | 15.7 | 77 | 33 % | 4:46, 7:12 |
| ch 8 | casual | 851 | 17.9 | 105 | 52 % | 5:26, 6:47 |
| | skilled | 798 | 19.4 | 73 | 58 % | 5:32, 6:33 |
| | gate | 1362 | 25.7 | 239 | 0 % | |
| | circling | 1095 | 20.5 | 141 | 8 % | 6:12, 6:12 |
| ch 13 | casual | 828 | 20.7 | 128 | 42 % | 5:06, 6:31 |
| | skilled | 765 | 21.4 | 92 | 58 % | 5:30, 6:26 |
| | gate | 1343 | 28.9 | 293 | 4 % | 3:36, 3:36 |
| | circling | 1026 | 21.3 | 168 | 17 % | 5:02, 5:48 |
| ch 18 | casual | 713 | 24.3 | 187 | 58 % | 5:34, 6:07 |
| | skilled | 667 | 24.4 | 157 | 52 % | 5:33, 6:30 |
| **Landscape** ch 3 | casual | 723 | 24.6 | 73 | 31 % | 4:59, 6:21 |
| | skilled | 658 | 25.5 | 49 | 63 % | 5:41, 7:33 |
| ch 8 | casual | 732 | 27.2 | 100 | 48 % | 5:10, 6:17 |
| | skilled | 665 | 28.7 | 72 | 60 % | 5:20, 7:32 |
| ch 13 | casual | 675 | 31.6 | 140 | 38 % | 5:11, 6:15 |
| | skilled | 615 | 33.6 | 108 | 58 % | 5:32, 6:49 |
| ch 18 | casual | 583 | 36.2 | 232 | 56 % | 5:31, 6:54 |
| | skilled | 541 | 37.9 | 178 | 54 % | 5:41, 6:49 |

With a second landscape set of 48 seeds the casual bot's 31, 48, 38 and 56 % become 39, 49, 43 and 56 %.

The other stages in portrait, 12 seeds a chapter (3, 8, 13, 18), casual and skilled wins in percent:

| Stage | casual | skilled | median, p90 |
|---|---|---|---|
| 1 | 83, 83, 100, 92 | 92, 100, 92, 83 | 4:55, 5:53 |
| 2 | 67, 100, 75, 92 | 67, 100, 92, 83 | 5:06, 5:49 |
| 4 | 50, 75, 50, 42 | 67, 100, 75, 50 | 5:16, 5:52 |
| 5 | 67, 42, 42, 33 | 83, 50, 50, 33 | 5:03, 6:08 |

In stage 5 of chapter 8 the mover keeps 89 % of the empty yard's kills (90 % asked); everywhere else the hard rules hold.

## Calibration

What the calibration of the first, smaller yard tried: turning the side faster (6 s) helped the gate camper (168 % of the
movers' kills at 1.7 times their hurt), and so did a larger share on the lit side; bringing the share
down from 75 to 60 % is what hurt it. Gates that let mobs in up to 220 units deep instead of 160 took
the hurt near the walls from 51 % to about 30 % in landscape.
