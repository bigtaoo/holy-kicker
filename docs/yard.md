# The yard prototype

A prototype on the branch `yard-prototype`, not part of the game: no lobby entry, no save, no
leaderboard, and `ENGINE_VERSION` stays where it was, since a run without `RunConfig.yard` plays to
the same bit as before. It asks one thing: **played in a small walled yard, does today's first run
still feel like mowing, or does it turn into standing still?**

Only the field, the spawning and the end of a wave differ from the first run (chapter 1, 20 waves,
the twins at the end). Mob kinds, health, elite waves and level-up cards are the same.

## Rules

All numbers are in the `YARD` table (`engine/yard.ts`), the rules in `engine/systems/yardStep.ts`,
the walls and gates (shared with the arena) in `engine/walls.ts`.

- The yard is 1800x1800 in portrait and 2800x1600 in landscape, with three gates in each wall.
- The horde comes 60 % through the gates of one side, the rest through any gate. The side changes
  every 10 s and its gates light up 2 s ahead.
- 30 % more mobs are on the field than in the same wave of the open field.
- A wave ends once its horde has been felled 8.5 times over (6 times in landscape), or after 22.5 s.
- Mode `five`: the doors open after waves 4, 8, 12 and 16. The small mobs burst, their gems fly to
  the hero, and after 1.5 s he stands at the entrance of the next yard. Elites come along through a
  gate. Mode `single` plays all 20 waves in one yard.
- As in the arena: no shrines, ground hazards, run variety, rat tide or other set pieces.

## Playing it

`npm run dev -w client -- --port 5204 --strictPort --host`, then on the computer `http://localhost:5204/` or
on a phone in the same network `http://<the computer's address>:5204/` with `?direct&yard` (five yards),
`?direct&yard=single` (one yard) or `?direct&yard=open` (the same run on the open field). Each is a fresh
account's first run whatever the save says, and leaves nothing in it. The view is
`client/src/game/yardView.ts` (walls, gate light, the dark between yards) over the pure `yardLook.ts`.

## Measuring

`npm run yard` plays the bots on the open field and in both modes and judges the five pass lines;
its header lists the arguments. `corner` camps in a corner, `gate` walks from one lit gate to the
next and stands there. On 24 seeds (2026-12-23):

| | kills/min | mobs on screen | hurt/min | won | median, p90 |
|---|---|---|---|---|---|
| **Portrait** open, casual | 1028 | 13.8 | 2 | 24 | 4:58, 5:04 |
| five, casual | 2273 | 29.2 | 13 | 24 | 5:30, 6:12 |
| five, skilled | 2272 | 30.2 | 13 | 24 | 5:34, 6:08 |
| five, still | 1326 | 40.3 | 80 | 5 | 7:18, 7:25 |
| five, corner | 1832 | 37.5 | 12 | 24 | 6:22, 7:03 |
| five, gate | 2970 | 45.6 | 45 | 21 | 4:18, 4:57 |
| single, casual | 2377 | 31.1 | 12 | 24 | 5:16, 5:54 |
| single, still | 1935 | 38.0 | 13 | 24 | 6:45, 7:16 |
| **Landscape** open, casual | 991 | 23.0 | 2 | 24 | 5:00, 5:05 |
| five, casual | 1498 | 37.6 | 10 | 24 | 5:46, 6:22 |
| five, skilled | 1517 | 37.1 | 9 | 24 | 5:43, 6:22 |
| five, still | 1012 | 47.4 | 70 | 6 | 7:16, 7:27 |
| five, corner | 891 | 54.4 | 9 | 24 | 7:16, 7:22 |
| five, gate | 2091 | 52.8 | 59 | 14 | 4:27, 4:50 |
| single, casual | 1573 | 40.6 | 13 | 24 | 5:41, 6:17 |
| single, still | 1278 | 52.1 | 11 | 24 | 6:51, 7:15 |

All five lines pass in both shapes and both modes. What they do not say:

- **The gate camper kills the most** (130 to 140 % of the moving bots) and passes only because it is
  hurt 3 to 6 times as much, losing 3 of 24 runs in portrait and 10 in landscape. A player who
  can take the hits is paid for standing at the lit gate.
- **Camping in a corner is safe**, only slow: it wins every run at about the movers' hurt. So does
  standing still in mode `single`. Chapter 1 is that easy on the open field too, where `still` also
  wins them all, so line 4 (the win rate) is at its ceiling and says little.
- The final level is 30 in portrait and 26 in landscape against 21 on the open field.

What the calibration tried: turning the side faster (6 s) helped the gate camper (168 % of the
movers' kills at 1.7 times their hurt), and so did a larger share on the lit side; bringing the share
down from 75 to 60 % is what hurt it. Gates that let mobs in up to 220 units deep instead of 160 took
the hurt near the walls from 51 % to about 30 % in landscape.
