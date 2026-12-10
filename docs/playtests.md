# Holy Kicker — playtests and measurements

The bot runs, playtests and data readings behind the choices in [design.md](design.md) and
[content.md](content.md), each under the title of the section it belongs to. The bots are
`npm run balance` (one chapter, many seeds) and `npm run journey` (a player's days from a new
save); engine/README.md says how to run them. Every number was true of the engine version or
date it names and is not re-run when the engine changes: read it as the reason for a choice,
not as the game's state today. How the rules themselves changed: [history.md](history.md).

## Data readings

- **Hover steering** (design.md "Flow"): desktop players who never moved the hero were most
  of the first-minute leavers (Playgama 10-25: 345 reached the move step, 150 got past it).
- **The opening** (content.md "Build in a run"): on CrazyGames (2026-10-11) two thirds of new
  players left during their first run, most on waves 1–2.
- What the server's dashboard shows and how to read it: docs/retention.md.

## Difficulty

Chapter 1 targets (design.md "Difficulty") and the result of the first tuning pass (balance
bots, without revives and without meta upgrades, 20 seeds, 2026-10-01; "with shrines" is after
the shrines came in, the bot healing below 60 % health and otherwise taking Insight):

| Player | Target | Measured | With shrines |
|---|---|---|---|
| Skilled (dodges at once) | wins almost always, real danger only at the boss | 18/20 won | 19/20 |
| Casual (reacts in 0.4 s) | about half win; deaths spread over waves 25–50 | 10/20 won, deaths at 25–50 | 14/20; deaths at 25, 28, 38, 50 ×3 |
| Standing still | falls at the mid-boss | median wave 25, never wins | the same |
| Elites / mid-boss / boss | 15–40 s / 30–60 s / 40–80 s | about the same | the same |
| Level at the end | about 30 | 30 | 30 |

- **With evolutions** (2026-10-02, same 20 seeds): skilled 20/20, casual 18/20 (deaths at 29
  and 43), about two evolutions per run. No single evolution carries it (turning any one off
  moves at most one win), and keeping the evolved damage at the level-5 numbers did not
  change the result. Left as it is for now, like the shrines; if it stays too easy once real
  players have tried it, raise the late mob health or contact damage rather than weaken the
  evolutions, which are the run's power spike.
- Shrines lift casual players over the target; left as it is until real players have tried
  it, since meta upgrades will make it easier still. Mob health (`HORDE.hpSquare`) barely
  moves the result; the Insight picks are what help.

## First run

A first run steers to the healing pool (content.md "Build in a run"). The fixed seed is 146
(`BALANCE.firstRun.seed`, was 92). Search over seeds 61–160: the casual bot that takes the
suggestion wins on 86 of them. On 6 of them a hero standing still also gets the pool (wave 15)
and lives past wave 20 (where all the rest fall). On seed 146 the still hero reaches wave 49,
and the casual bot evolves on wave 6 and never drops below 59 % health. First run, chapter 1,
no revive, seeds 1–60:

| Bot, picks | Wins before → after | Evolved (median wave) before → after |
|---|---|---|
| casual, takes the suggestion | 10 → 45 | 11 (26) → 60 (8) |
| casual, own picks | 11 → 13 | 12 (25) → 17 (15) |
| standing still, takes the suggestion | 0 → 0 (falls on wave 20) | 0 → 2 (17) |
| skilled, takes the suggestion | 28 → 57 | 26 (34) → 60 (8) |

This replaces "a first run should be lost in 5–10 minutes" (history.md "A harder curve"):
decided 2026-10-25, a new player who follows the hint should feel safe and usually clears
chapter 1 on the first run; the challenge starts from chapter 2. A player who ignores the hint
still mostly loses (casual, own picks: 13 of 60). The first run is 20 waves since 2026-11-18,
so the seed only has to carry it to the first mid-boss; these numbers are for 50 waves.

## Relics

- **Staff** (`npm run balance -- 10 skilled casual staff`): the staff only works when the player
  goes to the big ones, so the bots chase the elite and the boss with it (and still run from a
  slam). Then a chapter takes about as long as with the ball (790 s against 800–830 s), elites
  and bosses fall a little faster, and the hero takes about a third less damage (the knockback).
- **Wooden fish** (`npm run balance -- 10 skilled casual fish`): like the staff, the fish only
  reaches the big ones if the bots close in (to 220–330, inside the reach); then a chapter takes
  805 s, level with the ball, and the hero takes less damage than with it. Kept away (the ball's
  distance) the rings never reach the boss and a chapter took 960–1020 s.
  Without the chase the boss took 3–10 times as long.
- **Beads** (`npm run balance -- 10 skilled casual beads`): with the bots closing in like for the
  staff, a chapter takes 804–808 s (ball 803–829, fish 803–805); bosses fall in 25–60 s.
- **Bowl** (`npm run balance -- 10 skilled casual bowl`): kept at the ball's distance (no chase), a
  chapter takes 807 s skilled and 830 s casual (ball 814 / 823), every skilled run won; one casual
  run without the Golden Bell fell at the last boss.

## Monks

`npm run balance -- 24 casual ch=3 bonus=attack:100,maxHp:120 monk=fat`: wins of 24, ball /
staff: kicker 8 / 10, fat (health +60 then) 9 / 13, novice 10 / 12; chapter 2 with light gear
(`bonus=attack:20,maxHp:20`): kicker 15, fat 19, novice 16. A side step, a little ahead of the
free kicker; the fat monk's health was cut to +50 % after this run.

Engine 62 (one kick per monk, each with his lean, 2026-12-09; numbers in kick.md
"Engine 62 bot numbers"): chapter 8 casual, wins of 24, kicker 9, fat 11, novice 11 (engine 61: 5 / 11 / 11);
chapter 3: 19 / 19 / 23 (15 / 16 / 17).

Engine 63 (kicker crit +20 %, the fat monk's Golden Bell in his opening, the novice's flying kick
x2; kick.md "Engine 63 bot numbers"). All seven chapters together, wins of 7 x 24, casual / skilled,
same gear, on engine 62's ladder: kicker 58 / 95 → 81 / 113, fat 78 / 106 → 106 / 121, novice
68 / 115 → 65 / 120.

Engine 64 (a guard after every kick, the kicker's regen, the novice's health back; kick.md "Engine 64
changes"). All seven chapters, wins of 7 x 24, casual / skilled, same gear, on engine 63's ladder:
kicker 60 / 82 → 126 / 133, fat 65 / 88 → 93 / 117, novice 44 / 95 → 95 / 130.

## Spells

- **The 2026-10-22 reworks** (cymbals, Halo Beam, lotus; history.md "Spells and passives"). Total
  damage of the three reworks (60 s at wave 25 of chapter 3, standing / walking): cymbals lv5
  510/346 → 578/560, evolved 448/750 → 662/893; halo lv5 853/649 → 945/730, evolved
  1884/1541 → 1777/1439; lotus lv5 1172 → 1303 walking, evolved 1392 → 1506.
- **Sutras** (40 casual runs per row): 37/40 won without sutras, 37 with only Lion's Roar, 35 with
  Halo Beam, 30-31 with Lotus Steps or Focus alone (Focus alone shows that most of that is a
  thinner pool for the bot, not a weak spell), 34 with all four; skilled 20/20 with all four.

## Enemies

Each under the enemies.md "Enemies" bullet it belongs to.

- **Chapter 1's kinds implemented** (40 runs, casual): 36/40 won at level 33, against 37/40 at
  level 30 before; skilled 39/40; every relic 17–20/20 out of 20.
- **Chapter 1's temple mobs** (60 runs each, chapter 1 against ENGINE_VERSION 53): the 20-wave
  first run is unchanged for every style; skilled and casual unchanged (casual 14/60 against
  15/60); the bot that stands still wins 9/60 against 16/60, dying on waves 10–14, which is
  meant: the crow's dive and the beast punish standing still.
- **The marsh's and the snow's newer mobs** (`build/balance.mjs`, 30 seeds, attack +100 and
  health +120, skilled / casual bots): the first cut, a clam shut 65% of the time and the harder
  leech, ring, breath and snowball above it, won chapter 2 17/30 and 15/30 against 22 and 18
  before, chapter 3 12 and 8 against 16 and 12. Taking each marsh mob out in turn showed the
  clam's block cost the most damage; with it open more than shut and the rest softened to the
  numbers above, chapter 2 wins 22 and 18 again and chapter 3 14 and 11.
- **The ghost market's and Demon Peak's newer mobs** (30 seeds, attack +100 and health +120,
  skilled / casual): chapter 4 wins 9/30 and 6/30 against 5 and 4 before (the peddler's gems
  make it easier), chapter 5 5 and 2 against 4 and 3.
- **The mid-boss twins** (40 runs, casual): 35/40 won, level 34; the twins fall in 27–118 s,
  median about 50 s; skilled 39/40.
- **Chapter 2's kinds implemented** (40 runs): chapter 2 casual 21/40 won (level 31), skilled
  24/40; staff 13, beads 12, fish 10, bowl 8 out of 20; chapter 1 is unchanged (casual 35/40).
  The first tuning (toads every 6th firing every 3 s, ghosts every 4th rising 140–320 away,
  bullets and rising 8–10) had the casual bot win 7/40 and die around wave 21.
- **The toad king**: hits push it only 30 (the big jiangshi 160): with the full push it was
  knocked out of the ball's kick range and lived 60–500 s (the big jiangshi on the marsh:
  10–170 s, median about 35 s); now 3–270 s, median about 45 s. Balance (40 runs): chapter 2
  casual 22/40 (level 31), skilled 26/40; staff 13, fish 13, beads 12, bowl 8 out of 20;
  chapter 1 unchanged (35/40).
- **The empowered abbot** (40 runs, chapter 2 casual): 21/40 (22 before), skilled 25/40 (26); it
  falls in a median 76 s (the twins 72 s), and 4 runs end on waves 25–29 against 7 with the
  twins.
- **The Black Carp King**: it comes to the hero, so it is kicked far more than the abbot the bot
  keeps away from (the abbot on wave 50 lived a median 181 s; the carp with 2400 health 52 s,
  less than the mid-boss), so it has 4000: a median 88 s casual, 78 s skilled. Balance (40 runs,
  chapter 2): casual 17/40 (21 with the abbot), 5 runs lost on wave 50 (1); skilled 24/40 (25),
  3 lost on wave 50.
- **Chapter 3, the Snow Pass** (mob health then 140 % of the earlier chapters', history.md
  "Mob health by chapter"; 40 runs each): with the gear a player holds after chapter 2 (all
  common, about 10 training nodes) casual 29/40, skilled 37/40; bare 7/40 (median wave 22); with
  tier-1 gear 39/40. The empowered carp falls in a median 98 s and the witch in about 80 s; at
  the abbot's pace (100) the bot outran her and fights ran to 13 min.
- **Chapter 4, the Ghost Market** (40 runs each) with the gear expected after chapter 3: casual
  37/40, skilled 36/40; bare (20 runs) casual 1/20 (median wave 24), skilled 6/20. The door god
  falls in a median 50 s, the empowered witch in 75 s and the Judge in about 105 s.
- **Chapter 5, Demon Peak** (40 runs, the ball) with the gear expected after chapter 4: casual
  37/40, skilled 40/40; with chapter 4's gear casual 30/40. The empowered Judge falls in a median
  64 s, the Inner Demon in 88 s.
- **Guard after a pick** (bots, 12 seeds, before → after): chapter 1 skilled 5 → 6, casual 3 → 2,
  still 0 → 0; chapter 3 all 0 → 0, same median waves.

## Pace from chapter 3

The two rules of design.md "Pace from chapter 3". Moving the mobs left behind all at once
walled every play style in: the casual bot died around wave 30 in chapters 3–5, whatever the mob
health or contact damage.

Balance bots (24 seeds each, no revives, journey bonuses for each chapter, `circle` kites the
whole horde round one loop; won and median wave, before → after):

| Chapter | Casual | Skilled | Circle |
|---|---|---|---|
| 3 | 4/24, 40 → 4/24, 40 | 9/24, 47 → 11/24, 50 | 0/24, 18 → 0/24, 19 |
| 4 | 4/24, 43 → 5/24, 41 | 6/24, 50 → 14/24, 50 | 0/24, 18 → 0/24, 22 |
| 5 | 1/24, 34 → 3/24, 37 | 11/24, 50 → 9/24, 50 | 4/24, 50 → 1/24, 33 |

Before, circling was the best way through chapter 5 (more wins than the casual bot, its median
run reached the boss); now it is the worst. The price is time: waves in chapters 4–5 mostly run
to the 22.5 s cap, so a skilled chapter 5 run takes about 26 minutes of game time instead of 20
(its waves at most 18½ minutes instead of 12¼, the rest the mid-bosses and the boss) and gains
about one level. Chapter 4 hurt was first 160 %: the casual bot with the weaker bonuses of its
first days there fell from median wave 37 to 33 and the journey took three days longer; at 150
% it wins as often as before or more (first days 2/24 → 4/24, median wave 37 → 35; clearing
bonuses 4/24 → 5/24), the skilled bot clearly more. Hard mode (fixed waves, its own hurt) with
the chapter 5 bonuses: chapter 3 casual stays at median wave 29, circle falls from 35 to 20;
chapter 1 is unchanged.

(These are five-chapter runs; the hurt by chapter has since become the 20 chapters' `LADDER.hurt`.)

## Late mobs and map mechanics

Engine 60 (enemies.md "Late mobs", "Map mechanics"; design.md "Running is not a plan"). Balance
bots on 16 seeds per chapter, with each chapter's journey bonuses, no revives, and the engine 59
build as "before". Four more styles join casual and skilled:
- `kite` keeps away from the horde, running about 92 % of the run.
- `kitewide` and `circle` keep running round one big loop.
- `straight` runs one way.

Each cell is wins and median wave before → after. The two running styles show their median run
time in game minutes, where 30 min is the time limit:

| Chapter | Casual | Skilled | Kite | Kite wide | Straight |
|---|---|---|---|---|---|
| 6 | 6, 48 → 5, 43 | 7, 50 → 6, 48 | 0, 27 → 0, 27 | 0, 30 min → 0, 30 min | 0, 30 min → 0, 30 min |
| 7 | 4, 40 → 3, 38 | 4, 43 → 4, 41 | 0, 30 → 0, 28 | 2, 24 min → 2, 26 min | 0, 30 min → 0, 30 min |
| 8 | 7, 49 → 7, 47 | 8, 50 → 9, 50 | 1, 34 → 1, 33 | 1, 11 min → 0, 12 min | 0, 9 min → 0, 9 min |
| 9 | 5, 42 → 3, 41 | 6, 43 → 6, 47 | 1, 29 → 0, 30 | 0, 27 min → 0, 29 min | 0, 30 min → 0, 30 min |
| 10 | 2, 39 → 2, 38 | 4, 41 → 3, 40 | 0, 24 → 0, 26 | 0, 19 min → 0, 16 min | 0, 30 min → 0, 30 min |
| 11 | 9, 50 → 8, 50 | 10, 50 → 9, 50 | 1, 31 → 1, 30 | 0, 30 min → 0, 13 min | 0, 30 min → 0, 12 min |
| 12 | 3, 37 → 2, 40 | 4, 43 → 4, 42 | 0, 29 → 0, 29 | 1, 30 min → 1, 9 min | 0, 30 min → 0, 14 min |
| 13 | 3, 43 → 3, 44 | 8, 50 → 8, 50 | 1, 31 → 0, 30 | 1, 14 min → 0, 8 min | 0, 9 min → 0, 2 min |
| 14 | 7, 48 → 4, 43 | 4, 49 → 7, 50 | 1, 30 → 2, 29 | 0, 30 min → 0, 12 min | 0, 30 min → 0, 2 min |
| 15 | 4, 40 → 5, 40 | 8, 50 → 7, 50 | 1, 28 → 0, 28 | 0, 30 min → 0, 10 min | 0, 30 min → 0, 3 min |
| 16 | 7, 47 → 5, 33 | 8, 50 → 8, 50 | 2, 30 → 0, 24 | 0, 30 min → 0, 10 min | 0, 30 min → 0, 2 min |
| 17 | 1, 32 → 1, 31 | 1, 41 → 3, 34 | 0, 30 → 0, 26 | 0, 30 min → 0, 8 min | 0, 30 min → 0, 3 min |
| 18 | 2, 44 → 6, 41 | 8, 50 → 8, 50 | 4, 32 → 0, 30 | 1, 30 min → 1, 8 min | 0, 9 min → 0, 3 min |
| 19 | 1, 37 → 1, 42 | 2, 41 → 2, 42 | 1, 30 → 0, 27 | 0, 30 min → 0, 9 min | 0, 30 min → 0, 3 min |
| 20 | 3, 41 → 3, 41 | 5, 50 → 4, 44 | 3, 31 → 0, 27 | 0, 30 min → 0, 9 min | 0, 30 min → 0, 4 min |

Chapters 1–5 play the same as before, run for run: the late ground is off there, so their states
and hashes are unchanged, as the tests check. Chapters 6–10 have the map mechanics only.

- **Chapters 11–20:**
  - casual 40 → 38 wins and skilled 58 → 60, within seed noise. Neither runs (1–3 % of a
    run), and late mobs deal under 1 % of the damage they take. Single chapters swing by up to
    four wins either way (casual chapter 14 7 → 4, chapter 18 2 → 6), as 16 seeds do: one
    sd is about 1.8 wins. Where casual wins half its runs and loses the rest at the wave-30
    wall, one seed changing sides moves the median wave by 10 or more (chapter 16 47 → 33,
    wins 7 → 5).
  - kite 14 → 3, its median wave 1–6 earlier. Late mobs deal it 3.6 times what they deal
    casual (7973 against 2216 over the ten chapters).
  - kitewide 3 → 2 and straight 0 → 0, and every run ends. Kitewide's median falls from the
    30-minute limit to 8–13 minutes, and straight dies in 2–4 minutes from chapter 13 on (12–14
    in chapters 11–12, where only the mask dancer comes).
  - circle stays at 0, its median wave within a wave or three of before. Its loop is tight
    enough that a mask dancer's mark falls behind it.
- **Tuning, in three passes:**
  - **No chase (first pass):** the first pass had a fixed cap. It cut kite to 10, but
    kitewide and straight ran to the time limit in most chapters.
  - **Caps rise:** the caps then rose by one with each 20 s of running. Running styles still
    stalled at wave 20 to the time limit in chapters 11, 12, 15 and 20, healing faster than
    the late mobs hurt them.
  - **Blows grow (third pass):** late blows on a hero who keeps running now also grow by a
    quarter each 20 s, without end (`chaseHurt`).
  - **Sight range:** on a wide loop, chapter 11's mask dancers stayed out of their 900 sight
    range, so they now see 1200.
  - **Gas bubble:** its warning went from 0.2 s to 0.5 s in the second pass.

The casual journey (`npm run journey -- casual days=70`, seeds 1–14) reaches the 20th clear on
days 44, 54, 55, 61, 42, 50, 58, 62, 50, 49, 63, 51, 57, 35 (median 52.5). On engine 59 it took
59, 60, 48, 58, 51, 52, 62, 48, 53, 47, after 70 days, 53, 55, 44 (median 53). Chapters 1–5 match
day for day on every seed. From chapter 6 the seeds part, and one seed's day can move ten days
either way, so the two engines play the journey alike. Both mostly miss the 54–64 target, on the
fast side: 7 seeds of 14 land in it on the new engine, 5 on the base.
- **Tries to clear:** the per-chapter median is within 2–3 of the base everywhere but chapter
  18 (13 against 22) and chapter 16 (8 against 4). The most is 28 for chapter 18 (base 38).
- **Altar copper:** the journey does not count it (nor offerings), so a real player's copper
  in chapters 6, 11 and 16 runs up to 60 % ahead of the journey's (ten altars at most, each
  three waves' copper).
- **If the second act plays too easy:** lower the ghost soldiers' `mobPercent` first, then
  `altarWaves`.

## Night bosses

Engine 61 (enemies.md "Night bosses"), against engine 60 as "before": E3's final engine-60 build
(608714bf, its review fixes in), and engine 61 is that build with the night bosses merged on top.
Each chapter's runs use the stats the casual journey (seed 1) had on the day it cleared that
chapter, on 16 seeds, no revives.

**Duels** (`npm run balance -- 32 casual skilled ch=N bonus=… from=W`, engine/bot/duel.ts): each run
plays up to that wave's boss, then fights it. The targets: casual fells it in 30–70 s (median), no
fight takes over 180 s, and casual takes at least twice the damage skilled does (reading the attacks
pays).

| Chapter | Wave | Boss | Casual fight | Skilled fight | Hurt, casual / skilled | Misses |
|---|---|---|---|---|---|---|
| 6 | 35 | Bell | 44 s (max 93) | 39 s (max 108) | 85 / 22 | – |
| 7 | 35 | Softshell | 40 s (max 94) | 34 s (max 69) | 77 / 24 | – |
| 8 | 35 | Ogre | 44 s (max 95) | 48 s (max 77) | 80 / 24 | – |
| 9 | 35 | Puppeteer | 33 s (max 87) | 38 s (max 111) | 52 / 42 | at least 2x |
| 10 | 35 | Bell | 35 s (max 82) | 32 s (max 53) | 121 / 66 | at least 2x |
| 11 | 20 | Softshell | 49 s (max 175) | 45 s (max 96) | 62 / 8 | – |
| 11 | 35 | Bell | 36 s (max 41) | 42 s (max 81) | 134 / 64 | – |
| 12 | 20 | Bell | 56 s (max 120) | 44 s (max 112) | 105 / 48 | – |
| 12 | 35 | Softshell | 46 s (max 49) | 35 s (max 70) | 144 / 102 | at least 2x |
| 13 | 20 | Softshell | 43 s (max 92) | 48 s (max 92) | 32 / 16 | – |
| 13 | 35 | Ogre | 45 s (max 102) | 46 s (max 125) | 185 / 92 | – |
| 14 | 20 | Ogre | 64 s (max 111) | 65 s (max 173) | 92 / 51 | at least 2x |
| 14 | 35 | Puppeteer | 54 s (max 209) | 75 s (max 258) | 201 / 137 | casual skilled; at least 2x |
| 15 | 20 | Puppeteer | 30 s (max 83) | 37 s (max 75) | 17 / 5 | – |
| 15 | 35 | Softshell | 26 s (max 41) | 40 s (max 70) | 112 / 84 | 30-70s; at least 2x |
| 16 | 20 | Bell | 33 s (max 60) | 31 s (max 87) | 100 / 62 | at least 2x |
| 17 | 20 | Softshell | 35 s (max 75) | 41 s (max 82) | 70 / 27 | – |
| 18 | 20 | Ogre | 38 s (max 88) | 36 s (max 69) | 76 / 48 | at least 2x |
| 19 | 20 | Puppeteer | 44 s (max 112) | 46 s (max 138) | 100 / 45 | – |
| 20 | 20 | Ogre | 44 s (max 93) | 49 s (max 132) | 116 / 60 | at least 2x |

- **Fight length:** every casual median is 30–64 s but one: chapter 15's wave-35 softshell falls in
  26 s (32 s before E3's review fixes were merged in; the runs reach it a little stronger now).
- **Long tails:** only the puppeteer of chapter 14's wave 35 runs past 180 s, to 209 s (casual) and
  258 s (skilled) in its slowest seeds. They are the runs that reach the boss weak and kite it with
  the horde around. Chapter 13's ogre, which had one casual fight of 340 s, now ends by 102 s.
- **Reading pays:** skilled takes half or less of casual's damage in 11 of 20 fights. Where it
  misses, the damage in the fight is mostly the horde's (the hold leaves 40 % of it), not the
  boss's blows.
- **Review fixes** (same engine 61): the leash counts one cut a tick and never pulls the hero into a
  prop, and torn puppets pay no kills; the softshell and puppeteer rows were rerun for them.

**Chapters 6–20**, wins and median wave before → after; the two running styles show their median
run time in game minutes (30 min is the time limit):

| Chapter | Casual | Skilled | Kite | Kite wide | Straight |
|---|---|---|---|---|---|
| 6 | 6, 46 → 6, 43 | 8, 50 → 8, 47 | 1, 28 → 1, 28 | 0, 30 min → 0, 30 min | 0, 30 min → 0, 30 min |
| 7 | 3, 41 → 2, 42 | 5, 44 → 7, 49 | 0, 31 → 0, 31 | 4, 22 min → 5, 20 min | 0, 30 min → 0, 30 min |
| 8 | 4, 41 → 5, 42 | 6, 46 → 7, 46 | 0, 28 → 0, 28 | 0, 9 min → 0, 9 min | 0, 9 min → 0, 9 min |
| 9 | 3, 43 → 4, 41 | 7, 48 → 8, 50 | 1, 29 → 1, 29 | 0, 22 min → 0, 27 min | 0, 30 min → 0, 30 min |
| 10 | 4, 40 → 4, 40 | 5, 46 → 6, 45 | 0, 26 → 0, 26 | 0, 21 min → 0, 21 min | 0, 30 min → 0, 30 min |
| 11 | 6, 40 → 3, 30 | 8, 46 → 6, 33 | 0, 23 → 0, 23 | 0, 7 min → 0, 7 min | 0, 6 min → 0, 8 min |
| 12 | 0, 30 → 0, 30 | 1, 32 → 0, 34 | 0, 24 → 0, 23 | 0, 7 min → 0, 6 min | 0, 5 min → 0, 6 min |
| 13 | 3, 35 → 3, 31 | 6, 42 → 4, 41 | 0, 26 → 0, 24 | 0, 7 min → 0, 6 min | 0, 3 min → 0, 3 min |
| 14 | 3, 32 → 3, 33 | 4, 42 → 5, 45 | 1, 25 → 0, 24 | 0, 11 min → 0, 8 min | 0, 3 min → 0, 3 min |
| 15 | 4, 36 → 4, 32 | 5, 42 → 5, 41 | 0, 26 → 0, 24 | 0, 10 min → 0, 7 min | 0, 3 min → 0, 3 min |
| 16 | 3, 30 → 3, 29 | 7, 40 → 4, 32 | 0, 23 → 0, 22 | 0, 6 min → 0, 5 min | 0, 3 min → 0, 3 min |
| 17 | 2, 39 → 1, 40 | 4, 44 → 2, 41 | 0, 30 → 0, 28 | 0, 14 min → 1, 7 min | 0, 3 min → 0, 3 min |
| 18 | 2, 41 → 2, 33 | 4, 42 → 5, 42 | 0, 26 → 0, 25 | 0, 8 min → 0, 9 min | 0, 3 min → 0, 3 min |
| 19 | 1, 30 → 1, 31 | 3, 38 → 2, 40 | 0, 25 → 0, 24 | 0, 8 min → 0, 7 min | 0, 3 min → 0, 3 min |
| 20 | 5, 40 → 3, 40 | 5, 47 → 5, 47 | 0, 27 → 0, 27 | 0, 10 min → 0, 9 min | 0, 3 min → 0, 3 min |

Chapters 1–5 and the arena play the same as before, run for run: no night boss comes there, so
their states and hashes are unchanged (the replay fixture of engine 60 still replays).

- **Casual and skilled wins by act:** act 2 51 → 57 (+12 %), act 3 40 → 33 (−18 %), act 4 36 → 28
  (−22 %). Acts 3 and 4 miss the ±15 % target, as they did before E3's review fixes came in (then
  −18 % and −23 %). Chapter 16 (bell on wave 20) skilled 7 → 4 and chapter 17 (softshell) 4 → 2
  make up most of act 4's loss. The runs do not die at the boss (they fell it in about half a
  minute) but between waves 24 and 34, at a lower level (chapter 16 skilled median level 34 → 28).
  A night boss falls sooner than the empowered old boss it replaces, so a run likely reaches the
  wave-30 wall having farmed less. The difference of two act sums has an sd of about 7 wins, so −8
  is about one sd.
- **Chapter 12** had a single win before (skilled) and none now; chapter 14's kite lost its single
  win. Both are one seed.
- **Chapter 11** lost the most: casual 6 → 3 and median wave 40 → 30. Its runs too die after the
  softshell of wave 20, at waves 28–34 and a lower level (casual 36 → 29).
- **Chapter 9's kite wide** runs to the time limit once more than before (8 of 16, was 7), which
  tips its median from 22 to 27 min: some runs stall at the puppeteer of wave 35, kiting him without felling him.
  Act 2 has no late ground, so running is not punished there yet.
- **Running styles** still end: from chapter 11 on the kite wide and straight medians stay at 3–9
  minutes. Two straight runs of chapter 11 stall at the softshell on wave 20 to the time limit:
  straight never fights, and the softshell's spins miss a hero who keeps running one way. One kite
  wide run of chapter 17 now wins.

The casual journey (`npm run journey -- casual days=70`, seeds 1–7) reaches the 20th clear on days
55, 54, 58, not within 70 days, 38, 57 and not within 70 days (seeds 4 and 7 stand at chapter 19 on
day 70; median 57, counting those two as past 70). On engine 60 it took 48, 57, 61, 61, 46, 51, 62
(median 57). The target is 54–64: four seeds land in it against five on engine 60, one falls short
(38 days) and two run past. The most tries for one chapter is 37 (engine 60: 31). Both engines run
the same journey script, with main's dyes and season trial in it, which is why engine 60's days are
not the 44–61 written in "Late mobs and map mechanics" above. (`build/journey.mjs` now gives its
bundle the build constants, `__HK_THEME__` and the rest: since the dyes it stopped at load.)

- **If act 4 plays too hard:** lower the act-4 wave-20 slots first (the bell in chapter 16, the
  softshell in chapter 17), or their health (`engine/night.ts`).

## Twenty chapters

The `twenty-chapters` experiment (2026-10-21, design.md "Chapters (the run)"): with the acts a casual
player clears chapter 20 around day 60 (`npm run journey -- casual days=70`), most chapters in
2–16 tries.

Engine 62 (2026-12-09): the Holy Kick in every run took the casual journey's chapter-20 clear
from a median day 57 (engine 61) to day 44 (7 seeds, 38–48). Mob health (`LADDER.hp`) took it
back, chapter 1 untouched: x1.20 from chapter 2 gave day 54, x1.27 day 56.5 (14 seeds, 44 to one
not by day 75), x1.35 about 65; shipped x1.07, x1.15, x1.22 on chapters 2–4 and x1.30 from
chapter 5, day 59.5 (10 seeds, 48–68). Without the kick, engine 62 fell far behind (chapters
14–19); without the monks' leans it ran about as fast as with them.

Engine 63 (2026-12-09): the kicker's crit chance +20 % took it to day 48 (10 seeds, 37–54). Mob
health took it back again, chapter 1 untouched: `LADDER.hp` x1.0625, x1.125 and x1.1875 on
chapters 2–4, then x1.25 from chapter 5: day 59.5 (10 seeds, 47–68; kick.md "Engine 63 bot numbers").

Engine 64 (2026-12-10): the guards after kicks took the kicker to day 22.5 (10 seeds, 17–32; fat
monk 17, novice 24). `LADDER.hp` x1.35, x1.7, x2.05 on chapters 2–4 and x2.4 from chapter 5 took it
back: kicker day 61 (49–68), fat monk 25.5 (21–30), novice 45 (36–50) (`npm run journey -- casual
days=120 monk=<id>`, 10 seeds each).

## Gear and training

Balance check (balance bots, 40 runs, chapter 2 casual, no revives): 24/40 bare; 36/40 with
every slot Common and 10 training nodes; 40/40 with about all-Fine gear and 25 nodes.

## Copper chests

Measured (2026-10-26, casual journey, seed 1): chapter 20 falls on day 65 (66 without the
chests) and the copper on hand at the end drops from ~11.6k to ~3.4k; single chapters move a few
days either way, within the bot's noise.

## Dyes and the trial

Measured (2026-12-07, ENGINE_VERSION 59, `npm run journey -- casual ads days=100 seed=N`, seeds
1–3; the bot plays the season trial as each day's first run once chapter 20 falls, without its
mutator, farms chapter 20 with the other runs, opens no jade chest once gear is full and buys
dyes, copper ones first, then jade ones cheapest first; it never buys the other two monks, so it
has one monk's dyes to buy, the fewest sinks a player can have and the strictest case for the jade
check):

| Seed | Ch 20 | Gear full | Highest jade (day) | Week's income then | Jade chests with gear full | Dyes on day 100 |
|---|---|---|---|---|---|---|
| 1 | day 59 | day 63 | 1 140 (91) | 510 | 0 | 13 |
| 2 | day 60 | day 66 | 1 180 (94) | 540 | 0 | 13 |
| 3 | day 48 | day 60 | 1 160 (89) | 520 | 0 | 13 |

The jade held never passes the dearest dye (1 200) plus a week's income: it climbs to a dye and
drops. The bot clears the trial in both seasons it meets (a season dye for each of the three monks
each time), so its 13 dyes on day 100 are six trial dyes and seven of the kicker's own eight: the
three cloth ones, the three mineral ones and one gold one; at about 70 jade a day with ads
(without the challenges) the second gold dye and the season ones are still ahead on day 100, and
a player with all three monks has three times the jade dyes to buy. Copper is another matter: the
kicker's three cloth dyes (300 000) are bought by about day 70, and from then copper piles up
again (1.3 to 1.7 million on day 100, some 48 000 a day with nothing to buy). A player with all
three monks has 600 000 more of cloth dyes, about two weeks' copper. The offering lamps now take
the late game's copper ("Copper in the late game" below).

### Copper in the late game

Measured (2026-12-08, the same journeys, seeds 1–3; copper a day, averaged over the 7 days up to
the day; spent is the day's stock before plus what came in, less the stock after):

| Day | Came in | Spent | Held |
|---|---|---|---|
| 10 | 17–18k | 17–19k | 1–4k |
| 30 | 30–34k | 30–35k | 1–6k |
| 60 | 45–55k | 43–55k | 2–54k |
| 90 | 47–48k | 0–1k | 0.86–1.50M |
| 100 | 47k | 0–1k | 1.33–1.98M |

Copper runs out every day until gear is full (day 53–66) and the cloth dyes are bought (around
day 70); from then on about 48k comes in a day (49k between days 71 and 100) and nothing takes it.
With the offering lamps (docs/economy.md "Offering lamps"; measured 2026-12-09, the same journeys,
seeds 1–3, the runs stopped between days 88 and 96): from about day 60 the bot lights lamps with
whatever copper gear, training and the dyes leave, and the stock no longer piles up.

| Day | Lamps lit | Copper held |
|---|---|---|
| 70 | 6–16 | 7–46k |
| 80 | 14–19 | 40–69k |
| 88–90 | 19–22 | 0–84k |

About one lamp every two days by day 90 (lamp 20 costs 96 000), so the 12 titles stretch over
well past a year of play, and the first offering dye (lamp 36, 2.1 million more from lamp 20)
comes around day 130.

Before the first run, `npm run journey` stopped at `__HK_THEME__` (the Lantern Fair's dye reads the
theme since 2026-12-07); `build/journey.mjs` now builds the journey as the monk's.

## Journeys

The five-chapter ladder's journeys (design.md "Pacing targets"; the 20 chapters: "Twenty
chapters" above).

**Measured** (2026-10-05, ENGINE_VERSION 30, `npm run journey`: the casual bot from a new
save, merging, training, using the shop, patrol and daily tasks between runs and always
pushing the highest open chapter; no revives; 6 seeds). Days to clear, median (range):

| Player | Ch 1 | Ch 2 | Ch 3 | Ch 4 | Ch 5 |
|---|---|---|---|---|---|
| 2 sessions × 2 runs a day, every ad | 1 (1–2) | 2 (2–4) | 4.5 (4–6) | 7.5 (6–9) | 12 (8–15) |
| 2 sessions × 1 run a day, no ads | 2 (1–3) | 5 (4–7) | 9 (7–11) | 16 (12–19) | 26.5 (15–30) |

**Measured again** (2026-10-06, ENGINE_VERSION 31: spawns ahead of a running hero, crowd
blows, an elite every 5th wave and mid-bosses on 20 and 35, `hpSquare` 85; history.md
"Pressure"), same setup and seeds:

| Player | Ch 1 | Ch 2 | Ch 3 | Ch 4 | Ch 5 |
|---|---|---|---|---|---|
| 2 sessions × 2 runs a day, every ad | 1 (1–2) | 3.5 (2–4) | 7 (5–10) | 10.5 (8–15) | 15 (12–20) |
| 2 sessions × 1 run a day, no ads | 1 (1–2) | 4 (2–5) | 8.5 (6–12) | 11 (9–17) | 15.5 (12–26) |

**Measured again** (2026-10-07, ENGINE_VERSION 34, same setup and seeds):

| Player | Ch 1 | Ch 2 | Ch 3 | Ch 4 | Ch 5 |
|---|---|---|---|---|---|
| 2 sessions × 2 runs a day, every ad | 1 | 3.5 | 8.5 | 13.5 | 18 (13–24) |
| 2 sessions × 1 run a day, no ads | 2 | 7.5 | 17.5 | 26.5 | 44 (36–54) |

The no-ads row of the 2026-10-06 table does not reproduce: the ENGINE_VERSION 31 commit run again
the same way clears chapter 5 on days 26–42 (median 36, 1 of 6 not by day 45), so most of the gap
was already there. Of the later changes, elites that only become targets once on screen
(13a30ac) cut a chapter 4 try's damage by about 14%. The walls are the last chapters' bosses: the
Judge ends chapter 4's lost tries on wave 49, and chapter 5's on the wave 20 mid-boss or the
Inner Demon. Both players are slower than the targets (design.md "Pacing targets"); this is kept
for launch on purpose, and the last two chapters get tuned from the players' numbers
(docs/retention.md) rather than the bots'.

ENGINE_VERSION 30 made the curve harder: at 26–29 the casual bot won chapter 1 on its first
try and took next to no damage, and the clears came on days 1/1/2/4/8 with ads and 1/2/4/8/16.5
without (history.md "A harder curve").

Before ENGINE_VERSION 26 the no-ads player had cleared chapter 5 in 2 of 6 journeys by day 45:
the chapter 4 and 5 bosses were all but unkillable through their horde, and a try died on the
first elite or the mid-boss or else won, so luck set the pace. With the chapter ramp lost tries
on chapter 5 end anywhere from wave 17 to the Inner Demon on 49. With grit at +4/+6 the ads
player cleared chapter 5 on days 5–7.

**Hard mode measured** (2026-10-05, ENGINE_VERSION 30, the same journeys run on through hard
mode, 60 days; 6 seeds). Day the hard chapter is cleared, median (range):

| Player | Hard 1 | Hard 2 | Hard 3 | Hard 4 | Hard 5 |
|---|---|---|---|---|---|
| 2 sessions × 2 runs a day, every ad | 16.5 (12–28) | 20 (15–38) | 31 (22–43) | 44 (27–51) | 49 (42–59; 1 of 6 not by day 60) |

The no-ads player was last measured at ENGINE_VERSION 27 (hard 5 on day 54.5, 52–66) and has
not been run again since the harder curve.

Lost hard tries end anywhere from wave 10 to 48. A first pass with elites and bosses at 5–10×
their health made the last boss the wall (most lost tries died on wave 49), so elites and bosses
now take only 130 % (`HARD.foe`) and the walls are in the horde and grit.
