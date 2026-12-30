# The yards, measured

What was measured of the walled yards on the branch `yard-prototype`: first the empty yards of the prototype,
then the stages built on them ("The stages" below). None of it is part of the game yet: the lobby's path, the save's
stages, the server's boards and the sounds are on the branch too, but only a development build shows them (`?stages`), and `ENGINE_VERSION` stays where it was, since a run without `RunConfig.yard` plays to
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
  gate. Mode `single` plays all 20 waves in one yard. Mode `endless` is one yard without an end
  ("The endless yard" below).
- As in the arena: no shrines, ground hazards, run variety, rat tide or other set pieces (a stage has the map's own set wave,
  [yard-map-waves.md](yard-map-waves.md), and from chapter 11 on the late mobs, [yard-late-mobs.md](yard-late-mobs.md)).

## Playing it

`npm run dev -w client -- --port 5204 --strictPort --host`, then on the computer `http://localhost:5204/` or
on a phone in the same network `http://<the computer's address>:5204/` with `?direct&yard` (five yards),
`?direct&yard=single` (one yard) or `?direct&yard=open` (the same run on the open field); `?direct&arena&stages` is
the endless yard, with the save's own gear. Each of the first three is a fresh
account's first run whatever the save says, and leaves nothing in it. The view is
`client/src/game/yardView.ts` (the camera, the dark between yards) over the pure `yardLook.ts`; `yardWalls.ts` draws the
walls and the gates' light where the pure `yardPlan.ts` puts them. Their art (`client/public/art/yard/`) is generated and
cut by `tools/yard_walls.py` (sources: `art/monk/ground/yard/README.md`), and loads only for a run in a yard. `stoneView.ts` and `jarView.ts`
draw what stands inside, `doorView.ts` the doors (sheets packed by `tools/pack_yard.py`).

## Measuring

`npm run yard` plays the bots on the open field and in both modes and judges the five pass lines;
its header lists the arguments. `corner` camps in a corner, `gate` walks from one lit gate to the
next and stands there. `endless`, `arena` and `plain` are the runs without an end ("The endless yard"). On 24 seeds (2026-12-24, landscape at Y1's 3200x2000 and 680 %):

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

- **The gear is the journey's.** `build/yardGear.json` holds, for each of the hundred stages, what the casual journey's hero
  brings to his first try there: the stats of his gear and training and the sutras he has earned ("The journey"). Grit is left out:
  a first try has none.
- **Three casual ways to pick a door**: the casual bot takes the Sutra before the Coin, `greedy` the Coin first; P2 judges both.
  `human` is the skilled bot with a person's limits: it reacts in 6 to 9 ticks and sees only the screen. It is reported
  beside the skilled one and nothing is tuned for it.
- **`npm run yard -- plans`** judges the yards' ground (P6): the casual bot in stage 3 with one plan under all four yards, against the same stage
  in empty yards, each in the plan's first chapter. `plans=ring` tries one, `seeds=8` a quick look. The line is relative for the mobs' way:
  in an empty yard, too, about four mobs in five take more than 6 s to reach a hero who keeps moving, so "every mob within 6 s", as the design first had
  it, tells nothing.
- **`sign=bell`** (or `sign=all`) makes the casual bot walk through that door whenever it stands open. The `signs` line compares
  it with the bot's own choice **on the seeds where the sign came up**: the other seeds play the same either way.

The tables' columns: the casual bot's wins with the Sutra's and with the Coin's door first; the skilled bot's; then the casual
bot's won runs (median and p90 of the length, each yard's median time, the hall's share of the run and its mobs against
yard 4's); then his mobs on screen and kills a minute, against the open map's in the same chapter, and the first yard's mobs against the whole stage's.

**Y3's rules** (2026-12-27, every stage with a row of its own; wins and lengths from 96 seeds, yards, hall and crowd from 24; the
skilled bot stands where P2 judges him; Y2's numbers are in commit `20c17693`, Y1.5's, the same stages in empty yards, in `35fb607b`):

| | casual, Sutra/Coin first | skilled | median, p90 | yards, s | hall: time, mobs | on screen (of the open map) | kills | first yard |
|---|---|---|---|---|---|---|---|---|
| **Portrait** 1-1 | 98 % | – | 5:15, 5:47 | 70 56 58 62 | 19 %, 63 % | – | – | – |
| 1-3 | 62 % | – | 5:22, 5:56 | 64 68 64 68 | 13 %, 79 % | – | – | – |
| 1-5 | 46 % | – | 5:13, 5:46 | 65 70 60 51 | 13 %, 70 % | – | – | – |
| 3-1 | 59 % | – | 5:17, 5:51 | 67 65 65 64 | 16 %, 84 % | 25.9 (292 %) | 346 % | 142 % |
| 3-3 | 50/46 % | 95 % | 5:24, 5:46 | 70 70 65 66 | 14 %, 78 % | 27.1 (304 %) | 349 % | 141 % |
| 3-5 | 36 % | – | 5:20, 5:48 | 65 68 72 53 | 15 %, 65 % | 27.1 (310 %) | 345 % | 143 % |
| 8-1 | 62 % | – | 5:11, 5:52 | 70 67 62 64 | 16 %, 91 % | 29.1 (219 %) | 435 % | 120 % |
| 8-3 | 53/52 % | 92 % | 5:13, 5:45 | 69 66 65 54 | 18 %, 87 % | 30.4 (231 %) | 407 % | 116 % |
| 8-5 | 44 % | – | 5:06, 5:39 | 68 65 70 70 | 13 %, 90 % | 31.5 (239 %) | 397 % | 112 % |
| 13-1 | 58 % | – | 5:11, 5:41 | 66 65 66 68 | 15 %, 80 % | 29.8 (203 %) | 500 % | 112 % |
| 13-3 | 50/52 % | 88 % | 5:14, 5:49 | 70 67 64 72 | 14 %, 83 % | 32.1 (218 %) | 476 % | 106 % |
| 13-5 | 45 % | – | 5:19, 5:46 | 68 66 71 72 | 11 %, 81 % | 32.8 (225 %) | 455 % | 104 % |
| 18-1 | 52 % | – | 5:11, 5:50 | 65 59 64 61 | 17 %, 94 % | 27.6 (183 %) | 664 % | 123 % |
| 18-3 | 51/51 % | 86 % | 5:22, 5:58 | 66 68 66 72 | 16 %, 83 % | 29.4 (191 %) | 588 % | 105 % |
| 18-5 | 41 % | – | 5:25, 5:56 | 70 65 72 72 | 15 %, 81 % | 31.3 (204 %) | 556 % | 100 % |
| **Landscape** 1-1 | 100 % | – | 5:22, 6:20 | 65 65 65 63 | 20 %, 57 % | – | – | – |
| 1-3 | 64 % | – | 5:31, 6:02 | 64 72 70 65 | 16 %, 57 % | – | – | – |
| 1-5 | 61 % | – | 5:21, 5:54 | 62 71 67 67 | 13 %, 68 % | – | – | – |
| 3-1 | 70 % | – | 5:14, 6:18 | 65 65 64 60 | 17 %, 59 % | 45.0 (305 %) | 277 % | 127 % |
| 3-3 | 57/60 % | 92 % | 5:19, 5:50 | 68 69 65 64 | 15 %, 58 % | 46.5 (312 %) | 271 % | 123 % |
| 3-5 | 46 % | – | 5:15, 5:48 | 67 64 72 62 | 15 %, 65 % | 48.5 (327 %) | 270 % | 123 % |
| 8-1 | 57 % | – | 5:22, 5:54 | 68 66 66 60 | 20 %, 71 % | 50.3 (249 %) | 347 % | 109 % |
| 8-3 | 52/51 % | 89 % | 5:26, 6:01 | 65 63 64 65 | 19 %, 74 % | 49.8 (249 %) | 326 % | 109 % |
| 8-5 | 39 % | – | 5:08, 5:40 | 66 63 65 67 | 15 %, 78 % | 53.7 (268 %) | 332 % | 100 % |
| 13-1 | 55 % | – | 5:13, 6:00 | 66 65 64 58 | 16 %, 70 % | 51.9 (243 %) | 419 % | 101 % |
| 13-3 | 50/51 % | 88 % | 5:18, 6:12 | 67 71 70 70 | 15 %, 71 % | 54.5 (255 %) | 378 % | 94 % |
| 13-5 | 39 % | – | 5:15, 5:53 | 67 71 72 72 | 12 %, 70 % | 56.7 (268 %) | 375 % | 94 % |
| 18-1 | 52 % | – | 5:19, 6:01 | 60 64 68 64 | 19 %, 68 % | 49.8 (229 %) | 530 % | 108 % |
| 18-3 | 48/47 % | 86 % | 5:23, 6:10 | 64 67 60 70 | 20 %, 72 % | 52.6 (234 %) | 466 % | 97 % |
| 18-5 | 40 % | – | 5:28, 6:11 | 64 67 69 72 | 16 %, 67 % | 54.4 (242 %) | 444 % | 92 % |

The bot with a player's reactions wins 96, 88, 91 and 88 % of 3-3, 8-3, 13-3 and 18-3 (landscape 94, 84, 90, 88 %). The skilled one wins stages 5 less
often: 86, 80, 86 and 82 % in portrait. A cell near 50 % is known on 96 seeds only to about ±10 points.

**Stage 5 of every chapter** (2026-12-29, with the set waves and the late mobs; the casual bot's first tries in the journey's gear, 96 seeds from 9000
a cell; the reference is 35 to 55 %):

| won, % | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| portrait | 45 | 50 | 42 | 40 | 48 | 43 | **43** | 47 | 44 | 35 | 42 | **39** | 33 | 57 | 33 | 54 | **37** | 47 | 45 | 61 |
| landscape | 50 | 47 | 49 | 42 | 38 | 39 | **45** | 33 | 43 | 33 | 51 | **38** | 33 | 57 | 41 | 54 | **43** | 52 | 51 | 58 |

Landscape is not the harder screen: 45 % in the mean against 44, and the late mobs' chapters 11 to 20 stand at 48 there. The bold cells are on new hurts
("Every stage its row") and 144 other seeds; before, 7-5, 12-5 and 17-5 were won in 24, 24 and 27 %, landscape 22, 27 and 33.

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

## The Merchant's door

**It was a losing choice, and since 2026-12-29 its cleared yard pays a free pick**, which brings it inside the line. This section is the measurement
behind that; "today" in it is the door before the pick. Stage 3 of chapters 3, 8, 13 and 18, the casual bot, by the `signs` line's method: he takes the sign wherever
it shows, against his own choice on the same seeds, counting only the runs where he took it. In points of runs won, ± one standard error
of the paired difference, the runs in brackets. The line allows 12.

| Sign | Seeds | Portrait | Landscape | Both |
|---|---|---|---|---|
| Merchant | 192 | **−14.0 ± 3.3** (215) | −5.9 ± 3.5 (220) | −9.9 ± 2.4 (435) |
| Merchant | the first 96 | −16.4 ± 4.6 (116) | −6.0 ± 4.9 (117) | −11.2 ± 3.4 (233) |
| Medicine | 96 | −10.2 ± 2.1 (323) | −8.7 ± 2.1 (323) | −9.4 ± 1.5 (646) |
| Blood | 96 | −4.6 ± 5.5 (108) | −2.7 ± 5.5 (110) | −3.7 ± 3.9 (218) |
| Stele | 96 | −4.4 ± 3.4 (136) | −11.0 ± 4.4 (136) | −7.7 ± 2.8 (272) |

The seeds are 9000 to 9095, and for the Merchant 9096 to 9191 as well, the same in every chapter. So it lost, by about 10 points, and in portrait it was over the
line. The Medicine loses as surely, but inside it. The skilled bot wins 93 % with the Merchant and 95 % without (−2.1 ± 1.6, 234 runs):
he has no wins to lose there.

**Why: the door is weak, not the shopper.** From the 233 runs of the first 96 seeds:

- **The wares are worth next to nothing at a cleared yard.** The casual bot bought in 227 shops: the wine 146 times, the reroll 73, the tea 8. He has 93 % of
  his health there on average (under 60 % in 10 of 227), so the tea has nothing to heal; the kick is 59 % charged when he takes the wine;
  he uses 0.14 rerolls a run and has two for free.
- **Shopping better does not help.** Against today's Merchant on the same runs, buying nothing costs 2.1 ± 1.9 points, and getting **all three wares
  at once** changes −0.4 ± 2.1. With all three the door still stands at −11.6 ± 3.3 (portrait −15.5).
- **What it displaces lasts.** It pushes out the Coin (153 of 435 runs), the Sutra (150) and the Medicine (130). Instead of the Coin it costs 15.7 ± 4.0 points,
  instead of the Sutra 8.7 ± 4.0, instead of the Medicine 3.8 ± 4.5. Its yard is the plain horde with neither a pick nor more gems, so he
  ends 0.8 levels lower, and most of the runs it loses are lost in the hall.
- **Copper plays no part.** The price is settled after the run and never stops a purchase, so none is left over in a run and no price can
  move this line. (Until later that day a stage did not settle it at all: the wares were free, and what the Coin, the Bell and the
  Stele promise was never paid. `stagePay` now does both, yard-design.md "What a stage pays".)

**What would mend it**, each tried in a copy of the engine on 192 seeds; the free pick is the one adopted. The last two columns are the bot's wins over all 768 runs a screen
of stage 3, whether the door showed or not, portrait / landscape; today 53.1 / 51.2 % for the usual casual bot, 49.0 / 49.5 % for the one who takes the Merchant.

| Change | Portrait | Landscape | Both | Against today's Merchant | Usual bot | Takes the Merchant |
|---|---|---|---|---|---|---|
| none | −14.0 ± 3.3 | −5.9 ± 3.5 | −9.9 ± 2.4 | | 53.1 / 51.2 % | 49.0 / 49.5 % |
| its cleared yard pays one free pick | −6.5 ± 3.6 | +2.3 ± 3.2 | −2.1 ± 2.4 | +7.8 ± 2.3 | 53.1 / 51.2 % | 51.0 / 51.8 % |
| its mobs leave 150 % of the gems | −5.1 ± 3.4 | +1.4 ± 3.2 | −1.8 ± 2.3 | +8.0 ± 2.3 | 53.1 / 51.0 % | 51.4 / 51.6 % |
| 125 % of the gems | −7.4 ± 3.6 | −2.3 ± 3.2 | −4.8 ± 2.4 | +5.1 ± 2.5 | 53.1 / 51.2 % | 50.8 / 50.5 % |

- Both of the first two bring it inside the line on both screens; chance does not let them be told apart. Neither moves stage 3: the usual casual bot
  walks through that door in 2 of 2993, since a safe sign always comes first for him.
- **Adopted: the free pick**, `SIGN_YARD.picks.merchant: 1`, dealt after his wares, whether or not he buys. It is the smaller change and the one a player
  sees. The engine with it plays the same runs as the copy that was measured (138 of 138 compared).
  Its price: the Merchant then pays what the Sutra pays, and the wares on top, and they cost their copper (2 or 3 waves a ware).
- The gems need a second rule beside the Coin's, and the door then does what the Coin's does.

**The seeds matter as much as the door.** On these 192 the casual bot wins stage 3 in 53 % of his runs, landscape 51; the 96 seeds of `cells` gave 58 and 57 with the
same engine, and give them again.

## The journey

`npm run journey -- stages` plays whole journeys through the hundred stages (`client/src/meta/stageJourney.ts`,
`build/stageJourney.mjs`): two sessions a day of four runs each (`runs=4`; in the first, `stars=2` of them go back for stars he
lacks), the lobby between them as in the open field's journey, and each stage's pay, drops, chest, stars and grit by
the rules of `client/src/meta/stagePay.ts`. The save he plays on is the real one, but the stage progress is the journey's own until the
save knows stages (Y4). `seeds=6 days=90` says how many journeys and how long, `log` prints every day.

- **`model=60,50,45,42,39`** puts win rates in the bots' place (a chapter's five stages; after a `/` those of the next chapters,
  the last row for the rest). A hundred stages take seconds then, not hours: the way to see what a win rate, a pay or a drop comes to in days.
  `grit=3` is what a loss there adds to the next try's win rate, in points, `clean=55` the clears in a hundred that bring the third star. Both are
  measured: with the first guesses, 1 and 30, the model came out a week later than the bots.
- **What it comes to** (2026-12-29, 13 journeys, seeds 61 to 73, the doors' copper paid): chapter 20 on day 59 in the median, 52 to 62 in all;
  chapter 1 on day 2 (1 to 3), chapter 3 on day 6 (5 to 9), chapter 5 on day 11, chapter 10 on day 27 (24 to 32), chapter 15 on day 44.
  468 runs, 38 minutes a day, 37 hours in all, 295 of the 300 stars.
- **What the doors' copper does to it.** They bring the casual bot 3.1 waves of copper a run on average, beside the 18 his yards pay: 17 % more
  (300 runs with the journey's gear, chapters 2, 5, 9, 13 and 17; none came out below 0, since he hardly ever visits the Merchant).
  The same seeds without it, earlier that day, took 60 days (52 to 63) and 476 runs, one day more, which is within chance.
  `modelPlays` draws no doors.
- **Earlier the same day**: just before the seven numbers of that day ("Every stage its row") the same seeds took 62 days (58 to 73)
  and seeds 41 to 53 took 61 (52 to 68); on 2026-12-27, before the set waves and the late mobs, 60 and 61.
- **`yardGear.json` still describes the middle hero**: made anew from the 60-day journeys, each stat stays within a point or two of the file in the mean
  over the hundred stages, and the sutras are the same everywhere. Single chapters differ by up to 17 points of attack or magnet,
  up and down. The file was left as it is.
- **`gear`** writes what the hero brought to each stage (the median of the journeys) into `yardGear.json`. The stages are tuned
  with that gear and the gear comes from journeys at the tuned win rates, so after a change of either the other is made again.

## Every stage its row

What makes a stage hard is a table of its own, `engine/stageRows.ts`: twenty chapters by five stages.

- **`hurt`** sets the win rate. **`hpShare`** (the share of the chapter's extra health) and **`hallHp`** (the health of the
  hall's foe) set the length; they were chosen first, so that a stage takes 5 to 6 minutes, and then left alone.
- **`HARD_HURT`** is what hard mode makes of a chapter's hurts. With it goes `STAGE.hardHp`, 160 %.

**How the hurts were set.** The casual bot plays every stage with the journey's gear at several hurts, every stage on seeds of its own.
A logistic fit over all the runs together (one slope, a level per stage, an effect per seed) gives the hurt at which he wins his target, and
whole journeys then show how many tries each stage takes, grit and all. The even stages were moved until both were right.
From chapter 4 on the targets are about 58, 27, 43 to 50, 25 and 39 % of first tries; the first three chapters are kinder. Tries a stage in the
journeys of 2026-12-29:

| chapter | stage 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| 1 | 1.0 | 1.2 | 1.4 | 2.5 | 1.7 |
| 2 | 1.3 | 2.5 | 1.7 | 2.4 | 1.9 |
| 3 | 2.1 | 3.3 | 1.8 | 1.3 | 1.8 |
| 4 to 20 | 1.7 | 3.6 | 1.8 | 3.3 | 2.3 |

The second and the fourth stage, each ending at a mid-boss, are the hard ones: those of the first, third and fifth lie within P2's
bands, so the journey's length is set by the other two. Won in 46 and 39 % of first tries they brought chapter 20 a week early,
in 31 and 28 % still two days. They are gentler up to chapter 7, since a wall would cost players, who mostly leave in the
first chapters. A few still take more than the design's four tries in the mean: over the 39 journeys of that day 11-2, 11-4 and 12-2 took
4.7 to 4.9, and 5-2, 6-2, 12-4, 13-4, 17-4 and 20-4 just over four. A single set of 13 is known only to about ±1 try.
The longest any journey stood before one stage was 18 tries (11-2).

**Seven numbers moved on 2026-12-29**, after the set waves and the late mobs had come in. Stages 5 were measured in every chapter, the even
ones only where the journeys had stalled; a number was changed where the miss was over two standard errors. The casual bot's first
tries, portrait / landscape, before on 96 seeds (from 20000), after on 144 (48 of them, from 60000, not used to choose the number):

| | hurt | before | after | target |
|---|---|---|---|---|
| 7-5 | 265 → 205 | 28 / 23 % | 43 / 45 % | 39 % |
| 12-5 | 265 → 235 | 34 / 31 % | 39 / 38 % | 39 % |
| 17-5 | 315 → 285 | 34 / 35 % | 37 / 43 % | 39 % |
| 13-4 | 605 → 455 | 11 / 11 % | 23 / 22 % | 25 % |
| 14-4 | 625 → 545 | 22 / 15 % | 28 / 26 % | 25 % |
| 20-2 | 1155 → 1005 | 19 / 21 % | 26 / 31 % | 27 % |
| `HARD_HURT`, chapter 15 | 125 → 100 | 34 % | 50 % | about 50 % (the skilled bot, below) |

Looked at and left: 11-2 (35 / 34 %), 12-2 (19 / 25), 6-2 (31 / 18) and 20-4 (26 / 22) are on target within chance, whatever the journeys' tries say. So is
13-5 (39 / 39 on these seeds). 14-5 and 20-5 are a little easy (57 to 61 %).

**Grit is smaller in a stage** (`BALANCE.stages.grit`: 1 % attack and 1 % health for each loss, where a chapter's run gives 3 and 4). A stage is
half as long as a chapter's run was and is won in fewer tries; the old step added 3 to 4 points of win rate a loss up to chapter 10, which made
every second and third try easier than the stage was tuned to be. The new one adds about 1.

Numbers between two neighbours differ more than their targets do, since what a stage asks differs more: its map, its elites, its hall and the
gear that has just been won. A row is a measurement, not a curve; smoothing it makes stages too easy or too hard.

- **Stages must not share their seeds.** The first round played all hundred on the same few; a kind seed lifted all of them at once, and
  the next round, on others, disagreed by up to 20 points.
- **Hard mode cannot take the open field's percents.** At 250 % health the timer ends the late yards and the hall kills:
  the skilled bot won 88 to 100 % in chapter 1 and 0 to 13 % in chapters 8 and 12. At 160 %, and with a hurt per chapter, the
  skilled bot with the gear of a chapter later wins about half of his tries: 54 % in portrait, 49 % in landscape (2026-12-29, with set waves and late
  mobs; 24 seeds a stage and screen from 9000, stages 5 on 48, the stages with new numbers on 96 others). His wins by stage, and by chapter over its five stages:

  | won, % | stage 1 | 2 | 3 | 4 | 5 |
  |---|---|---|---|---|---|
  | portrait | 68 | 43 | 58 | 43 | 56 |
  | landscape | 60 | 38 | 56 | 36 | 54 |

  | chapter | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 |
  |---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
  | won, % | 65 | 50 | 46 | 45 | 55 | 35 | 46 | 54 | 56 | 57 | 58 | 52 | 48 | 45 | 50 | 51 | 53 | 48 | 67 | 46 |

  Chapter 6 is the hardest and 19 the easiest; 19-1, 19-3 and 19-5 are won in 83 to 92 %, 19-2 in 33 and 17. 14-4 stays hard,
  26 and 17 %, on its new hurt. None of these was moved: a chapter has one `HARD_HURT`, and it is right for the rest of them.
- **With what a player really wears after nineteen hard chapters** hard mode is easy but for its end. The gear is the middle hero's at his first
  try of hard 20-4, when the journey goes on through hard mode at one try in two won: against `yardGear.json`'s 20-5 attack 281 instead
  of 257, area 20 for 14, health 238 for 229, the same sutras. The skilled bot, 24 seeds, portrait / landscape (2026-12-29, before that day's changes):

  | won, % | 5 | 10 | 15 | 18 | 19 | 20 |
  |---|---|---|---|---|---|---|
  | stage 2 | 100 / 100 | 100 / 100 | 88 / 88 | 67 / 75 | 75 / 63 | 42 / 46 |
  | stage 3 | 100 / 100 | 100 / 100 | 92 / 100 | 88 / 96 | 92 / 96 | 63 / 67 |
  | stage 5 | 100 / 100 | 100 / 100 | 92 / 88 | 92 / 92 | 92 / 92 | 54 / 67 |

After a change that moves the difficulty (a mob, a spell, a plan, the gear) the lines come first (`npm run yard -- lines`):
only if they fail are the rows fitted again.

## The season trial's stages

The trial ([economy.md](economy.md) "Season trial", "As stages") plays the hard stages above with a mutator and no revives.
Its hardest case is a player who has cleared chapter 20 and goes through hard mode with what they wear then. The first table is
measured on the gear of 20-5 (`build/yardGear.json`), all five stages of five hard chapters, half portrait, half
landscape; 80 runs a cell for the skilled bot, 40 for the other two (`human` is the skilled one with a person's limits).
The `elites` rows and all of H15 and H20 are of 2026-12-28, with the late mobs of chapters 11 and up and the second elite in
the yards; H1 to H10 of the other rows are of 2026-12-27, since nothing in them has changed (the casual bot's 120 runs without a
mutator, played again on the same seeds, gave the same wins stage for stage).

| won, % | | H1 | H5 | H10 | H15 | H20 |
|---|---|---|---|---|---|---|
| skilled | no mutator | 100 | 100 | 100 | 90 | 44 |
| | swift | 100 | 100 | 100 | 84 | 31 |
| | elites | 100 | 100 | 100 | 94 | 44 |
| | glass | 100 | 100 | 100 | 94 | 63 |
| human | no mutator | 100 | 100 | 100 | 78 | 25 |
| | swift | 98 | 100 | 100 | 83 | 20 |
| | elites | 100 | 100 | 100 | 85 | 38 |
| | glass | 98 | 100 | 100 | 93 | 43 |
| casual | no mutator | 68 | 98 | 98 | 48 | 10 |
| | swift | 65 | 100 | 100 | 40 | 5 |
| | elites | 65 | 100 | 100 | 45 | 5 |
| | glass | 58 | 98 | 100 | 63 | 35 |

**With the gear a player really has there**, after nineteen hard chapters (2026-12-29, on that day's numbers; 12 seeds from 60000 a stage and screen,
120 runs a cell):

| won, % | | H15 | H20 |
|---|---|---|---|
| skilled | no mutator | 98 | 59 |
| | swift | 98 | 47 |
| | elites | 99 | 56 |
| | glass | 99 | 70 |
| human | no mutator | 95 | 54 |
| | swift | 97 | 46 |
| | elites | 98 | 58 |
| | glass | 98 | 66 |
| casual | no mutator | 90 | 18 |
| | swift | 79 | 17 |
| | elites | 80 | 18 |
| | glass | 92 | 33 |

- **All three can be won.** Up to H10 there is hardly a loss but the casual bot's in H1; with the real gear H15 is no hurdle either. H20 takes the
  skilled bot two tries a stage and is a wall for the casual one, mutator or none: 17 to 33 %, three to six tries a stage.
- **The mutator matters less than the chapter.** `swift` costs up to 13 points in H20. `glass` helps from H15 on: with
  this gear its double XP seems worth more than the base health it takes. Only the casual bot in H1 clearly loses by it.
- **`elites` holds in every stage** since 2026-12-28: each of a stage's three elite waves (one in each yard after the first) brings one
  more of the yard's elite (`yardElites` in `systems/waves.ts`), beside what the elites' halls of stages 1 and 3 add. Before, it did
  nothing in stages 2, 4 and 5, nor in the stage daily, always a second stage. It costs next to nothing: 5 points at most
  against no mutator, and the human bot won more with it, which on 40 runs a cell may be chance.
- **Stage 4 is the hard one in H20, and the elites are not why.** With the gear of 20-5 the skilled bot won 11 of 64 runs over the four mutators;
  he wins even less without one (6 % of 96). With the real gear and `elites` he wins 30 %, three or four tries. Stages 2 and 4 end at a mid-boss
  and carry the highest hurts from chapter 4 on (840 and 1005 in chapter 20, against 415 to 535 in the odd stages), and `HARD_HURT` comes on top; he falls
  in the hall, to the crowd rather than its foe, the casual bot in waves 13 to 17.
- **Proposed, not done: chapter 20's `HARD_HURT` from 115 to 100.** Measured with `elites`, the real gear and seeds from 30000 (96 a cell in
  stages 2 and 4, 24 in the others), portrait / landscape, now and at 100; 20-2 still had its old hurt of 1155:

  | won, % | skilled | human | casual |
  |---|---|---|---|
  | 20-1 | 71 / 67 → 75 / 79 | 54 / 63 → 67 / 79 | 21 / 33 → 33 / 38 |
  | 20-2 | 48 / 40 → 58 / 46 | 31 / 43 → 43 / 50 | 8 / 13 → 11 / 20 |
  | 20-3 | 58 / 63 → 67 / 67 | 63 / 58 → 71 / 71 | 25 / 25 → 25 / 38 |
  | **20-4** | 29 / 30 → 35 / 40 | 19 / 28 → 25 / 43 | 5 / 4 → 6 / 7 |
  | 20-5 | 58 / 67 → 75 / 75 | 50 / 50 → 63 / 75 | 25 / 21 → 33 / 38 |

  It takes most of a try off stage 4 for a good player and leaves it a wall for the casual one. Hard chapter 20 itself,
  in the gear of 20-5, would go from 37 to 49 % for the skilled bot (48 seeds a stage and screen, the same seeds, the old 20-2). A lower
  `STAGE.hardHp` would ease every chapter.
- **The late mobs moved little**: without a mutator H15 and H20 are within 13 points of the day before, up and down.

## The endless yard

The arena's successor for when the stages are live (`engine/endless.ts`; [design.md](design.md) "Arena"): one yard with this page's rules, chapter 1's
horde on the temple ground, and waves until the hero falls. No doors, obstacles, variety or set pieces; elites on every
5th wave, mid-bosses on 20 and 35. Runs are ranked by waves, then by time, on a board of their own.

A wave takes 22.5 s at most, and the chapter's health and hurt grow too slowly past wave 40 to end anybody, so the
table `ENDLESS` goes on where the chapter's stops:

| | from wave | each wave |
|---|---|---|
| a blow | 20 | +5 % |
| the horde's speed | 30 | +6 %, up to 400 % (500 a second; a hero without gear runs 420) |
| the Holy Kick's untouchable time | 30 | -2 %, none left from wave 80 |
| the health of mobs and elites | 40 | +20 % |
| running round without a stop | (any) | +25 % to a blow for every 10 s, up to +200 % (the stages' rule, `STAGE.chase`) |

**Why the kick's rule.** With the rest of the table but not this row a few circling runs still never ended, whatever a blow took. One of
them, played again: he kicked 160 to 200 times a minute and each kick left him untouchable for 2 s, so after the first five minutes
no blow landed, with the horde standing on him. Every other run keeps the kick as it is.

**Measured** 2026-12-28 on 96 seeds a row (the open field on 24, stopped after 20 minutes). "No gear" is a new account; "best gear" is what
the journey wears at 20-5 (`build/yardGear.json`). An hour is the bots' limit.

| | kills/min, minutes 0-5 | 5-10 | whole run | lasted: median, p90, most | wave, median | still going |
|---|---|---|---|---|---|---|
| **Portrait, no gear** open, casual | 1094 | 2494 | | | | 24/24 at 20 min |
| old arena, casual | 566 | 1180 | 1305 | 30:36, 39:47, 52:26 | 122 | 0 |
| old arena, skilled | 570 | 1164 | 1302 | 33:44, 50:26, 60:00 | 136 | 3/96 |
| old arena, still | 653 | 1464 | 1353 | 9:46, 29:40, 41:16 | 40 | 0 |
| old arena, circle | 809 | 2030 | 2296 | 40:34, 60:00, 60:00 | 163 | 14/96 |
| endless, casual | 2211 | 4221 | 3794 | 14:30, 16:59, 20:03 | 50 | 0 |
| endless, skilled | 2168 | 4092 | 3755 | 15:15, 17:20, 19:02 | 51 | 0 |
| endless, still | 1775 | 3557 | 3112 | 13:37, 15:38, 18:23 | 44 | 0 |
| endless, corner | 1360 | 1993 | 2244 | 18:10, 20:13, 22:28 | 50 | 0 |
| endless, kite | 2999 | 8005 | 5626 | 10:26, 13:24, 16:03 | 45 | 0 |
| endless, circle | 3743 | 8911 | 5808 | 8:01, 12:10, 17:29 | 42 | 0 |
| **Landscape, no gear** open, casual | 1076 | 2459 | | | | 24/24 at 20 min |
| old arena, casual | 560 | 1169 | 1298 | 31:30, 43:42, 52:54 | 126 | 0 |
| old arena, skilled | 564 | 1168 | 1315 | 33:10, 50:17, 60:00 | 133 | 2/96 |
| old arena, still | 651 | 1441 | 1365 | 11:13, 30:07, 44:30 | 46 | 0 |
| old arena, circle | 804 | 2078 | 2375 | 40:34, 60:00, 60:00 | 163 | 22/96 |
| endless, casual | 1873 | 3539 | 3130 | 13:26, 16:00, 18:28 | 48 | 0 |
| endless, skilled | 1814 | 3409 | 3160 | 14:35, 16:45, 17:47 | 50 | 0 |
| endless, still | 1519 | 2903 | 2465 | 12:35, 14:40, 17:01 | 42 | 0 |
| endless, corner | 1117 | 1679 | 1822 | 16:58, 18:42, 20:32 | 49 | 0 |
| endless, kite | 2557 | 5787 | 4157 | 9:29, 11:43, 13:28 | 44 | 0 |
| endless, circle | 3105 | 7014 | 4377 | 6:51, 10:41, 15:06 | 36 | 0 |
| **Portrait, best gear** endless, casual | 3185 | 6935 | 5651 | 16:06, 18:49, 24:26 | 68 | 0 |
| skilled | 3151 | 6370 | 5501 | 17:44, 23:14, 31:09 | 71 | 0 |
| still | 2858 | 7350 | 5484 | 14:43, 18:34, 22:26 | 62 | 0 |
| corner | 1506 | 2975 | 3420 | 24:12, 29:08, 39:20 | 70 | 0 |
| kite | 7262 | 11483 | 9592 | 9:05, 11:26, 13:35 | 60 | 0 |
| circle | 8280 | 11227 | 10386 | 8:17, 10:14, 11:55 | 60 | 0 |
| **Landscape, best gear** endless, casual | 2680 | 5849 | 4761 | 15:26, 18:36, 24:57 | 67 | 0 |
| skilled | 2599 | 5399 | 4683 | 16:57, 23:16, 30:12 | 71 | 0 |
| still | 2240 | 5452 | 4295 | 14:47, 19:21, 23:49 | 62 | 0 |
| corner | 1340 | 2567 | 2875 | 22:40, 26:29, 33:24 | 69 | 0 |
| kite | 5576 | 9016 | 7780 | 8:49, 10:42, 12:05 | 60 | 0 |
| circle | 6525 | 9266 | 8370 | 7:58, 9:22, 10:13 | 58 | 0 |

- **It ends.** All 2,304 runs did, the longest after 39:20, against 41 of the old arena's 768 still going after an hour. The styles
  left out here, `gate` and `kitewide`, had no run over 16 minutes on 24 seeds.
- **It is dense from the start**: twice (landscape 1.7 times) the open field's kills a minute in the first five minutes and 1.7 (1.4)
  times in the next five; three to four times the old arena's.
- **Circling and kiting fell the most and fall the soonest.** They no longer reach the furthest waves, as circling did in the old arena.
- **Standing still pays less than moving**, in kills over the whole run and in waves, by a fifth without gear. With the best gear in
  portrait the kills are nearly even (3 %), and in minutes 5 to 10 he is ahead.
- **The corner camper lasts longest**: 17 to 24 minutes where the casual bot has 13 to 16, with 40 % fewer kills a minute, and he
  reaches about the same wave (at most two more). As the board ranks by waves, then by time, a camper can tie with a mover there. Not changed.
- **Copper** stays at the arena's 40 a minute up to 1200. The casual bot's median run is now worth about 580 without gear and 640
  with the best, where the old arena paid him the whole 1200, and only the longest runs with the best gear, a skilled bot's or a corner camper's, come to the cap. A run
  takes half as long, so an hour of play pays the same. Whether that still fits is open.
- **Not measured**: real phones, and people.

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
  casual bot still won too often, so the hurt a mob does went up (now `hurt` in `engine/stageRows.ts`).
- **The hall keeps its horde and pays little for it** (`hall.gems`): Y1 had cut the horde itself to 12 % to starve the levels, which
  left the longest part of the run the emptiest.
- **Circling needed a rule of its own** (`STAGE.chase`). Under the full field the circling bots won more than the casual one in
  chapter 3. Blows that grow while he runs hardly touched them as long as any stop set the count back to nothing: they stop for
  a moment all the time. A count that fades two ticks for every tick of standing did it, and costs the casual bot little.
  Y3's harder 3-5 let them past him again in portrait (45 % of the runs won to his 36 %, on 192 seeds). Heavier or quicker steps
  did not mend that; eight steps instead of four did (28 %), and no other bot's result changed by a single run.
- **1-1 has its own hurt** (`firstHurt`). Tuned with the other first stages, its casual bot fell from 100 to 83 % of its runs won.
- **Stones plug where mobs queue** (Y2). On open ground a mob waits behind the one ahead; at the corner of a wall all of them wait for the same
  few cells. 25 of 46 plans lost more than a tenth of the mowing until mobs on their way round a stone stopped queueing.
- **Stones also shelter** (Y2). With part of the horde behind them at any time the casual bot won about 8 points more, so the hurts
  went up by 7.5 %. The first and the last stage's hall foe (now `hallHp` in `engine/stageRows.ts`) were set again for the length.
- **A set wave that counts for no kill makes a stage harder** by the horde it stands in for: 24 mosquitoes took 5 points off map 2's
  wins, 12 take 3 (`yard-map-waves.md` section 5).
- **Win rates swing by the seeds.** 24 seeds move by 10 points, 96 by 5: a number within that of an edge is settled on 192.
