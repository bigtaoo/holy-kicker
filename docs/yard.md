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

- The yard is 2400x2400 in portrait and 3400x2000 in landscape, with three gates in each wall.
- The horde comes 60 % through the gates of one side, the rest through any gate. The side changes
  every 10 s and its gates light up 2 s ahead.
- Two and a half times the mobs of the same wave of the open field are on the field (about 170 at the end).
- A wave ends once its horde has been felled 8.5 times over (6.5 times in landscape), or after 22.5 s.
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
next and stands there. On 24 seeds (2026-12-24):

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
| five, casual | 1523 | 35.5 | 10 | 24 | 5:16, 5:48 |
| five, skilled | 1553 | 35.9 | 8 | 24 | 5:16, 5:53 |
| five, still | 1099 | 53.7 | 80 | 5 | 6:42, 7:09 |
| five, corner | 979 | 65.4 | 8 | 24 | 6:48, 7:12 |
| five, gate | 2354 | 52.4 | 44 | 23 | 3:31, 3:52 |
| single, casual | 1589 | 38.6 | 9 | 24 | 5:11, 5:39 |
| single, still | 1354 | 55.8 | 14 | 24 | 6:09, 6:41 |

All five lines pass in both shapes and both modes but one, by a hair: in landscape `five` the casual bot
has 95 % of the open field's mobs near it (100 % asked). What they do not say:

- **The gate camper kills the most** (145 to 155 % of the moving bots) and passes only because it is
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

What the calibration of the first, smaller yard tried: turning the side faster (6 s) helped the gate camper (168 % of the
movers' kills at 1.7 times their hurt), and so did a larger share on the lit side; bringing the share
down from 75 to 60 % is what hurt it. Gates that let mobs in up to 220 units deep instead of 160 took
the hurt near the walls from 51 % to about 30 % in landscape.
