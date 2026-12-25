# The yards, measured

What was measured of the walled yards on the branch `yard-prototype`: first the empty yards of the prototype,
then the stages built on them ("The stages" below). None of it is part of the game yet: no lobby entry, no save, no
leaderboard, and `ENGINE_VERSION` stays where it was, since a run without `RunConfig.yard` plays to
the same bit as before. The prototype asked one thing: **played in a small walled yard, does today's first run
still feel like mowing, or does it turn into standing still?**

The owner played it on 2026-12-24 and judged the direction right; the design of the full game built
on it is [yard-design.md](yard-design.md), and this page stays the record of what was measured.

In the empty yards only the field, the spawning and the end of a wave differ from the first run (chapter 1, 20 waves,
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
mobs near the hero, a median of 7:12), so the horde grew with it. It costs a weak phone some
room and a mid-range one nothing that shows: P5 in [yard-design.md](yard-design.md) "The frames" (a slowed desktop, no real phone).

## The stages

Y1 of [yard-design.md](yard-design.md) builds the stage on these yards: `RunConfig.stage` (1–5) beside the
chapter, four yards of four waves and a hall (`engine/stage.ts`, `systems/hallStep.ts`), and doors with signs
(`engine/doors.ts`). The horde comes from the stage's own table (`STAGE.horde`), a full field from the first wave and the
same in every chapter, at most `YARD.fieldMax` (220) at once, and from yard 2 on the wall the hero came
in by has no gate. A run without `stage` plays as before.

**Playing it.** `?direct&yard` is stage 1-1 as a first run, `?direct&yard=8-3` stage 3 of chapter 8 (any chapter and
stage), `&wave=N` starts at wave N (16 is the end of yard 4, 17 the hall). A stage plays with
the gear it was tuned with (`build/yardGear.json`) whatever the save holds; `&bare` with none. The prototype's modes stay: `yard=five`,
`single` and `open`.

**Measuring.** `npm run yard -- lines` judges the lines of the design's "Proof", each stage by itself. A line can be told
its stages (`lines=P1,P2:3,length:1/5`; most take 1, 3 and 5 otherwise), `stage=1,3` sets them for all,
`seeds=12 from=101` picks the seeds, `ch=3,8` the chapters,
`gear=` the gear, `portrait` or `landscape` one layout, `rows` prints the tables: each yard's and the hall's mobs on screen,
time and levels among them. `stage.hurt=170` tries a number of the `STAGE` table without an edit, `stage.hall.gems=20` one of its
groups. Medians are true medians; won and lost runs are timed apart. Win rates move by about 10 points between two sets of 24 seeds.

- **The gear is a stand-in.** The journey bot knows when a chapter is first reached, not a stage. Until Y3 plays the
  journey by stages, a stage's gear lies on the straight line from its chapter's first gear to the next one's
  (`setupOf` in `build/yardStats.mjs`); `yardGear.json` holds chapter 21 only as the end of chapter 20's line.
- **Three casual ways to pick a door**: the casual bot takes the Sutra before the Coin, `greedy` the Coin first; P2 judges both.
  `human` is the skilled bot with a person's limits: it reacts in 6 to 9 ticks and sees only the screen. It is reported
  beside the skilled one and nothing is tuned for it.
- **`sign=bell`** (or `sign=all`) makes the casual bot walk through that door whenever it stands open. The `signs` line compares
  it with the bot's own choice **on the seeds where the sign came up**: the other seeds play the same either way.

The tables' columns: the casual bot's wins with the Sutra's and with the Coin's door first; the skilled bot's; then the casual
bot's won runs (median and p90 of the length, each yard's median time, the hall's share of the run and its mobs against
yard 4's); then his mobs on screen and kills a minute, against the open map's in the same chapter, and the first yard's mobs against the whole stage's.

**Y1.5's rules** (2026-12-25, 96 seeds):

| | casual, Sutra/Coin first | skilled | median, p90 | yards, s | hall: time, mobs | on screen (of the open map) | kills | first yard |
|---|---|---|---|---|---|---|---|---|
| **Portrait** 1-1 | – | – | 5:15, 5:47 | 69 58 58 59 | 19 %, 65 % | – | – | – |
| 1-3 | – | – | 5:35, 6:11 | 68 70 69 67 | 18 %, 82 % | – | – | – |
| 1-5 | – | – | 5:15, 5:47 | 66 70 70 65 | 12 %, 80 % | – | – | – |
| 3-1 | 56/56 % | 91 % | 5:36, 6:25 | 67 66 69 68 | 21 %, 76 % | 29.9 (251 %) | 339 % | 146 % |
| 3-3 | 57/51 % | 92 % | 5:33, 6:06 | 66 69 69 71 | 17 %, 78 % | 28.9 (258 %) | 341 % | 143 % |
| 3-5 | 83/85 % | 98 % | 5:10, 5:42 | 67 67 69 67 | 13 %, 75 % | 28.4 (272 %) | 333 % | 141 % |
| 8-1 | 70/71 % | 94 % | 5:32, 6:12 | 64 64 69 72 | 17 %, 88 % | 31.8 (230 %) | 430 % | 121 % |
| 8-3 | 51/57 % | 85 % | 5:25, 5:51 | 64 62 71 72 | 16 %, 82 % | 31.8 (233 %) | 421 % | 118 % |
| 8-5 | 54/59 % | 90 % | 5:08, 5:32 | 61 61 72 72 | 12 %, 85 % | 33.1 (246 %) | 399 % | 116 % |
| 13-1 | 59/63 % | 96 % | 5:13, 5:43 | 64 63 72 72 | 14 %, 87 % | 32.6 (221 %) | 498 % | 109 % |
| 13-3 | 48/49 % | 88 % | 5:20, 5:41 | 65 64 72 72 | 12 %, 82 % | 33.6 (230 %) | 461 % | 103 % |
| 13-5 | 49/52 % | 81 % | 5:09, 5:37 | 63 61 72 72 | 11 %, 76 % | 35.1 (239 %) | 425 % | 98 % |
| 18-1 | 77/82 % | 96 % | 5:16, 5:40 | 62 66 72 72 | 11 %, 94 % | 35.7 (231 %) | 536 % | 95 % |
| 18-3 | 50/52 % | 94 % | 5:14, 5:40 | 63 71 72 72 | 11 %, 82 % | 37.9 (248 %) | 501 % | 90 % |
| 18-5 | 23/22 % | 71 % | 5:46, 6:10 | 62 67 72 72 | 18 %, 83 % | 40.1 (259 %) | 451 % | 88 % |
| **Landscape** 1-1 | – | – | 5:22, 6:20 | 65 61 58 60 | 20 %, 56 % | – | – | – |
| 1-3 | – | – | 5:44, 6:18 | 66 70 71 68 | 19 %, 72 % | – | – | – |
| 1-5 | – | – | 5:19, 6:02 | 64 71 72 69 | 14 %, 68 % | – | – | – |
| 3-1 | 54/51 % | 90 % | 5:46, 6:33 | 65 69 71 67 | 21 %, 65 % | 48.8 (263 %) | 264 % | 130 % |
| 3-3 | 57/67 % | 89 % | 5:32, 6:19 | 65 66 71 71 | 21 %, 65 % | 47.4 (268 %) | 265 % | 130 % |
| 3-5 | 80/78 % | 96 % | 5:16, 5:42 | 65 66 69 68 | 16 %, 66 % | 47.5 (283 %) | 267 % | 127 % |
| 8-1 | 61/61 % | 92 % | 5:36, 6:19 | 62 65 70 72 | 20 %, 79 % | 51.3 (250 %) | 348 % | 111 % |
| 8-3 | 39/43 % | 82 % | 5:30, 6:00 | 61 66 71 72 | 17 %, 75 % | 53.7 (265 %) | 340 % | 107 % |
| 8-5 | 56/58 % | 84 % | 5:18, 5:43 | 63 68 72 72 | 13 %, 79 % | 54.1 (271 %) | 326 % | 105 % |
| 13-1 | 64/64 % | 94 % | 5:27, 5:55 | 60 65 72 72 | 17 %, 81 % | 54.2 (251 %) | 391 % | 101 % |
| 13-3 | 45/48 % | 85 % | 5:22, 5:51 | 59 64 72 72 | 15 %, 78 % | 55.7 (257 %) | 372 % | 99 % |
| 13-5 | 46/50 % | 86 % | 5:12, 5:38 | 61 66 72 72 | 12 %, 78 % | 56.5 (261 %) | 341 % | 95 % |
| 18-1 | 81/85 % | 97 % | 5:18, 5:51 | 61 68 72 72 | 13 %, 80 % | 58.2 (259 %) | 426 % | 91 % |
| 18-3 | 57/57 % | 94 % | 5:19, 5:42 | 58 71 72 72 | 12 %, 72 % | 60.7 (266 %) | 399 % | 89 % |
| 18-5 | 22/23 % | 77 % | 5:46, 6:26 | 59 68 72 72 | 20 %, 79 % | 62.9 (279 %) | 361 % | 86 % |

Stage 3 on 192 seeds (1 to 96 as above, and 97 to 192), the runs won, casual with the Sutra first / the Coin first, then the skilled bot and the one with a player's reactions:

| | Portrait | Landscape |
|---|---|---|
| 3-3 | 52/51 %, 91 %, 91 % | 53/60 %, 91 %, 90 % |
| 8-3 | 49/56 %, 84 %, 89 % | 43/44 %, 84 %, 85 % |
| 13-3 | 48/50 %, 87 %, 85 % | 46/49 %, 89 %, 86 % |
| 18-3 | 52/57 %, 92 %, 85 % | 59/59 %, 92 %, 88 % |

The second 96 seeds were added because the first 96 left two landscape cells outside the line (3-3 with the Coin 67 %, 8-3 with the Sutra 39 %). Taken alone the second half also has cells just outside, 18-3 with 61 % in both layouts. On 96 seeds a cell near 50 % is known only to about ±10 points, so eight or sixteen cells seldom all stay inside; the 192 are what the line is judged on, and 3-3 and 18-3 in landscape stand at its very top.

1-1 is played as a first run, by the casual bot alone: he wins 98 % (landscape 100 %), the standing one none.

**Y1's rules by the same yardstick** (the baseline, 24 seeds, the same bots, gear by the stage):

| | casual, Sutra/Coin first | skilled | median, p90 | yards, s | hall: time, mobs | on screen (of the open map) | kills | first yard |
|---|---|---|---|---|---|---|---|---|
| **Portrait** 1-1 | – | – | 5:32, 6:31 | 68 57 56 57 | 25 %, 15 % | – | – | – |
| 1-3 | – | – | 5:02, 6:05 | 69 56 44 73 | 17 %, 13 % | – | – | – |
| 1-5 | – | – | 4:29, 5:19 | 67 54 50 68 | 10 %, 10 % | – | – | – |
| 3-1 | 75/79 % | 100 % | 4:39, 5:54 | 61 51 60 53 | 15 %, 12 % | 15.4 (129 %) | 166 % | 53 % |
| 3-3 | 71/79 % | 100 % | 4:28, 6:52 | 62 55 33 35 | 24 %, 12 % | 13.4 (119 %) | 149 % | 56 % |
| 3-5 | 92/92 % | 100 % | 4:11, 5:08 | 61 47 49 71 | 11 %, 14 % | 15.2 (143 %) | 166 % | 48 % |
| 8-1 | 83/96 % | 96 % | 4:16, 5:24 | 56 52 40 72 | 11 %, 14 % | 18.0 (133 %) | 198 % | 43 % |
| 8-3 | 63/71 % | 92 % | 4:32, 5:58 | 54 54 44 46 | 17 %, 13 % | 18.2 (136 %) | 177 % | 42 % |
| 8-5 | 79/83 % | 96 % | 4:15, 5:32 | 56 58 56 57 | 10 %, 15 % | 20.0 (150 %) | 178 % | 38 % |
| 13-1 | 83/92 % | 100 % | 4:47, 5:30 | 55 59 74 62 | 11 %, 14 % | 20.0 (139 %) | 213 % | 36 % |
| 13-3 | 54/63 % | 100 % | 5:04, 6:04 | 54 56 56 58 | 18 %, 13 % | 20.0 (140 %) | 187 % | 36 % |
| 13-5 | 75/83 % | 92 % | 4:49, 5:39 | 59 63 71 76 | 8 %, 12 % | 22.9 (158 %) | 189 % | 30 % |
| 18-1 | 92/92 % | 96 % | 4:51, 5:38 | 55 62 67 87 | 8 %, 12 % | 25.1 (163 %) | 224 % | 27 % |
| 18-3 | 67/75 % | 92 % | 5:17, 6:13 | 54 58 81 90 | 15 %, 10 % | 25.0 (166 %) | 205 % | 30 % |
| 18-5 | 46/58 % | 88 % | 5:38, 6:23 | 58 69 61 90 | 14 %, 10 % | 26.3 (171 %) | 187 % | 29 % |
| **Landscape** 1-1 | – | – | 5:49, 6:44 | 61 60 60 63 | 27 %, 13 % | – | – | – |
| 1-3 | – | – | 5:10, 5:53 | 62 57 55 78 | 17 %, 12 % | – | – | – |
| 1-5 | – | – | 4:25, 5:20 | 62 50 51 77 | 10 %, 10 % | – | – | – |
| 3-1 | 79/88 % | 100 % | 4:19, 6:06 | 58 51 58 58 | 18 %, 9 % | 24.7 (133 %) | 132 % | 48 % |
| 3-3 | 75/75 % | 100 % | 5:06, 6:24 | 54 59 52 72 | 23 %, 10 % | 23.0 (130 %) | 118 % | 51 % |
| 3-5 | 100/100 % | 100 % | 4:12, 5:18 | 53 43 58 67 | 13 %, 10 % | 25.2 (148 %) | 133 % | 45 % |
| 8-1 | 88/92 % | 96 % | 4:13, 5:20 | 53 49 46 48 | 14 %, 10 % | 29.5 (144 %) | 161 % | 41 % |
| 8-3 | 75/79 % | 92 % | 4:46, 6:02 | 54 41 55 47 | 20 %, 11 % | 28.2 (140 %) | 145 % | 42 % |
| 8-5 | 67/71 % | 88 % | 4:15, 5:12 | 50 53 58 46 | 9 %, 11 % | 33.1 (165 %) | 157 % | 35 % |
| 13-1 | 88/88 % | 96 % | 4:40, 5:34 | 52 49 56 78 | 14 %, 12 % | 32.8 (155 %) | 175 % | 34 % |
| 13-3 | 79/79 % | 96 % | 5:03, 6:11 | 50 58 49 66 | 21 %, 10 % | 31.1 (145 %) | 154 % | 38 % |
| 13-5 | 58/67 % | 92 % | 4:22, 5:09 | 50 57 42 69 | 9 %, 11 % | 34.0 (159 %) | 159 % | 35 % |
| 18-1 | 88/92 % | 100 % | 4:32, 5:40 | 48 62 62 87 | 10 %, 12 % | 37.5 (169 %) | 190 % | 31 % |
| 18-3 | 63/71 % | 96 % | 5:22, 6:02 | 51 62 62 82 | 16 %, 9 % | 37.6 (165 %) | 168 % | 31 % |
| 18-5 | 29/46 % | 71 % | 5:11, 5:53 | 54 75 52 81 | 13 %, 8 % | 39.2 (176 %) | 164 % | 30 % |

Y1's doors by the same yardstick (24 seeds, stage 3; the casual bot's wins when he takes the sign wherever it shows, against his own
choice on the same seeds, in points), portrait / landscape: Sutra 0 / 0, Medicine −10 / −17, Coin +10 / +5, Elite +6 / −11,
Merchant −22 / −36, Bell −9 / −25, Blood −33 / −42 (12 runs only), Stele +3 / −10.

**The skilled bot** (Y1) plays a stage to a plan of its own (`engine/bot/stagePlay.ts`); its play on the open field and in the
prototype's modes, and every other bot, are as before, run for run. Until then it won 58 % in portrait and 54 % in
landscape. Added one after another on Y1's rules and the same 24 seeds a chapter, the four chapters together:

| | portrait | landscape |
|---|---|---|
| dodging only what is close, chance in its cards, the Elite's and the Stele's door first | 58 % | 54 % |
| the Coin's and the Sutra's door first, the Stele's last | 73 % | 70 % |
| looks 1.3 s ahead along 16 ways, but runs along the walls and fells 30 % fewer | 81 % | 82 % |
| off the walls, the horde kept in reach, cards to a plan (48 fresh seeds) | 96 % | 95 % |

The plan for the cards is to deepen the spells it has, take the passives their evolutions need, and take Alms Rice.

## Calibration

What the calibration of the first, smaller yard tried: turning the side faster (6 s) helped the gate camper (168 % of the
movers' kills at 1.7 times their hurt), and so did a larger share on the lit side; bringing the share
down from 75 to 60 % is what hurt it. Gates that let mobs in up to 220 units deep instead of 160 took
the hurt near the walls from 51 % to about 30 % in landscape.

What filling the stages (Y1.5) tried:

- **A mob's health decides how many are on screen**, not how many come: at Y1's 19 to 29 % of the ladder a mob died as it came
  in, and twice the horde showed hardly more of it. The field fills once each yard starts at `STAGE.horde.field` and the quota
  (`kills`) is high enough that the timer (`gateTicks`) ends a yard as often.
- **More mobs are more gems and more hits.** The gem share (`horde.gems`) holds the levels down; with less mob health the
  casual bot still won too often, so the hurt a mob does went up (`STAGE.hurt`).
- **The hall keeps its horde and pays little for it** (`hall.gems`): Y1 had cut the horde itself to 12 % to starve the levels, which
  left the longest part of the run the emptiest.
- **Circling needed a rule of its own** (`STAGE.chase`). Under the full field the circling bots won more than the casual one in
  chapter 3. Blows that grow while he runs hardly touched them as long as any stop set the count back to nothing: they stop for
  a moment all the time. A count that fades two ticks for every tick of standing did it, and costs the casual bot little.
- **1-1 has its own hurt** (`firstHurt`). Tuned with the other first stages, its casual bot fell from 100 to 83 % of its runs won.
- **Win rates swing by the seeds.** 24 seeds move by 10 points, 96 by 5: a number within that of an edge is settled on 192.
