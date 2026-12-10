# Holy Kicker — history

How the rules in [design.md](design.md) and [content.md](content.md) got the way they are: the
version notes, the problems they answered and the rules they replaced. Kept so a change is not
undone by someone who does not know why it was made. Each entry was true of the engine version
or date it names; the rules as they stand are in design.md and content.md, the bot runs behind
them in [playtests.md](playtests.md).

## The documents

- design.md opened as an agreed outline (2026-10-01) and content.md as agreed content
  (2026-10-01); both have since become the record of the game as built. On 2026-12-07 their bot
  runs moved to playtests.md and their version notes here.

## Platforms

- **CrazyGames first** (2026-10-01): "CrazyGames first, then WeChat. Poki is exclusive, so it
  is the fallback only if CrazyGames does not work out." The first release targeted
  **CrazyGames** (SDK v3), from the plumbing in `D:\daydayup`.
- Sign-in on CrazyGames was its SDK account and data module (guests save locally and carry over
  on sign-in); the save waited for the SDK (bounded at 3 s) before reading. Analytics: the
  CrazyGames developer dashboard first, our own events beside it.
- "Poki later: Poki wants exclusivity, so moving there would mean taking the game off
  CrazyGames; the `SaveStore` and ad interfaces must not assume CrazyGames."
- An open question then: whether a rewarded revive on the death screen counts as interrupting
  gameplay. Gameplay is stopped at death and the player opts in, so it should be fine; confirm
  during review. (Never settled: neither game got past review.)
- International players: "Most CrazyGames traffic is outside China, so the theme must read
  without knowing it."
- What happened: the monk's Basic Launch on CrazyGames missed the benchmarks and the corgi
  reskin was turned down twice (2026-10-27, 2026-11-03), so neither game is on CrazyGames; the
  CrazyGames build is kept, not in use. GameDistribution turned the corgi's draft down
  (2026-11-03), its build kept too. The WeChat mini-game is shelved (no mainland account to
  publish from). The game ships on the web (h.gamestao.com), Playgama and iOS (platforms.md
  "Platforms, saves and server"); the corgi is frozen since 2026-12-03 (docs/reskin.md).

## The opening

The bullet as it stood before the move (content.md "Build in a run" now holds the rules):

- **The opening** (ENGINE_VERSION 35, 2026-10-11, from the CrazyGames numbers: two thirds of new
  players left during their first run, most on waves 1–2). The first two level-ups deal only
  attack spells (`OPENING_DEAL`: cymbals, bolt, palm, incense; talisman, bomb and knives since 2026-10-21), so the first picks show on
  screen. The first level costs 5 experience, the next ones at least 12 (`LEVELING.least`, 10 now),
  about one card every 8 s in the first minute instead of every 5. Chapter 1 opens with a horde
  of at least 50 (`WAVES.openingHorde`, the usual size from wave 14 on; 30 before 2026-10-20, 40 in engine 40), the first wave's mobs
  starting 560–1200 from the hero, partly in view; while the opening horde is bigger than the
  wave's own, only that share of the kills leaves a gem (`gemPercent`). Fox runners joined once
  the horde grew past the opening's, from wave 8 then (ENGINE_VERSION 35–40; from wave 3 since 54, see "Enemies"). Bare chapter 1, 40 runs: casual 5/40 (4/40 before),
  skilled 18/40 (14/40); a casual bot standing still now loses health in the first minute (it
  never did) but lives.
  **Busier opening** (2026-10-20): the first minute should show the game's horde, not a few
  stragglers, at no more risk. The opening horde is 50 (the usual size from wave 14 on); the
  share rule keeps the crowd as strong in all as the wave's own horde, so each mob is just
  frailer. Those frail mobs fall fast, so while the opening horde is on the field (waves 1–13)
  one that falls comes back just off a phone's screen (`WAVES.openingBack`: 600 to the side,
  1020 up or down, plus up to 200) rather than on the far ring 900–1400 out. First minute,
  20 seeds, a casual bot: mobs in the phone view by 10 s span 29 26 23 21 19 17 with the far
  ring, 30 33 31 30 28 24 with it; 20 % more kills, level 6.8 → 7.2 at 60 s, health lost
  4.3 → 4.7 %. Fox runners then joined from wave 15 (ENGINE_VERSION 41–53; since 54 the opening's crowd is recast as it falls, so foxes show from wave 3 again). Whole chapter 1, 30 runs: casual 4/30, skilled
  13/30 (3/30 and 14/30 at 30 mobs), health at wave 11 84 % (84).

## Stillness

- Zen came in with ENGINE_VERSION 29 at +50 % relic damage; ENGINE_VERSION 31 cut it to +25 %
  ("Pressure" below).

## Spells and passives

- **2026-10-22, ENGINE_VERSION 48** (livelier spells): the cymbals ricochet; the Halo Beam deals
  half and every beam's tip shoots a thin needle of light; Lotus Steps' seeds set off a seed
  they cross, so a field of seeds goes off in a chain. Damage before and after: playtests.md
  "Spells".
- **2026-10-22, ENGINE_VERSION 49** (evolution pairs): Wrath's crit chance went from +5 % to +7 %,
  Karma from XP +8 % and pickup radius +15 % to +12 % and +20 %.

## Fox runners

- From wave 3 every 4th newcomer is a fox runner. ENGINE_VERSION 35 to 40 the first only joined
  on wave 8, 41 to 53 on wave 15; since 54 fallen mobs of the opening crowd come back as foxes
  from wave 3 (`recast`).

## Mob health by chapter

Before the 20 chapters' `LADDER` (engine `chapters.ts`), each chapter's bullet named its own
mob health:

- Chapter 3: "Mob health is 140 % of the earlier chapters' (`HORDE.chapterHp`)."
- Chapter 4: "Mob health is 190 % of chapter 1's."
- Chapter 5: "Mob health is 250 % of chapter 1's."
- Chapter 3's wolf packs came every 2nd wave before ENGINE_VERSION 26 (every 3rd since).
- The mid-boss twins came on wave 25 before chapters had 50 waves (waves 20 and 35 since).

## Chapter 2 eased

- **Chapter 2 eased** (ENGINE_VERSION 20). Most chapter 2 runs died on waves 22–34 to the
  toads' fans and the empowered abbot's rings. A toad now comes every 10th newcomer (was 8th)
  and spits every 6–8 s (5–7); the abbot rests 2.2 s between slams (1.8) and rings 8 bullets
  (10). Balance (80 runs, same seeds): casual 42/80 (26 before), skilled 52/80 (36); chapter 1
  is untouched (casual 35/40).

## Chapter difficulty retuned

- **Chapter difficulty retuned for the meta game** (ENGINE_VERSION 25). Measured through whole
  player journeys (`npm run journey`, docs/design.md "Pacing targets") rather than one chapter
  with an assumed gear set: mob health by chapter is now 100/140/420/1300/2400 % of chapter 1's
  (was 100/100/140/190/250) and every hurt the hero takes is 100/100/120/155/175 %
  (`HURT.chapterPercent`, so health from gear does not make the late chapters safe). Elites
  and bosses keep their health.

## Boss arena

- **Boss arena, homing relic and the chapter ramp** (ENGINE_VERSION 26). The journeys showed
  the chapter 4 and 5 bosses all but unkillable (the relic spent its hits on the horde in
  front of them) and runs that either died early or snowballed. Now:
  - While the mid-boss or the boss stands, a fallen mob stays down while the standing horde is
    above `WAVES.bossHordePercent` (40 %) of the wave's size; the next wave brings them back.
  - The relic locks onto the boss or an elite within `BALL.lockRange` (1100): the kick aims at
    it and the ball flies through the horde, hitting only its mark.
  - A chapter's extra mob health and hurt come in over the run (`CHAPTER_RAMP`, `rampChapter`):
    none of the extra on wave 1, 180 % of it on wave 50. Mob health is 100/140/440/3000/7000 %
    and hurt 100/100/125/210/250 % at full share.
  - Chapter 3's wolf packs come every 3rd wave, and chapter 5's first elite wave brings one
    elite instead of two.

## Hard mode

- **Hard mode** (ENGINE_VERSION 27, docs/design.md "Hard mode"): with `RunConfig.hard` a
  chapter takes `HARD.hp` (16000/21000/26000/32000/40000 %) and `HARD.hurt`
  (300/320/340/360/380 %; 8000–20000 % and 240–300 % since ENGINE_VERSION 30) in place of its own, ramped in the same way; elites, the twins and
  bosses get `HARD.foeHp` (350–450 %) of their health, and every elite wave brings one more of its first elite. (Now `HARD` multiplies the chapter's `LADDER` row: mob health 250 %, hurt 122 %, elites and bosses 130 %.)
- A first pass with elites and bosses at 5–10× their health made the last boss the wall
  (playtests.md "Journeys"), so they take only 130 % now.

## A harder curve

- **A harder curve** (ENGINE_VERSION 30). Bots that moved took next to no damage in chapter 1
  and won every try; a first run should be lost in 5–10 minutes (superseded for the first run by
  "A first run steers to the healing pool", content.md "Build in a run"). Mob health grows faster late
  (`HORDE.hpSquare` 30 → 140: 360 health on wave 50 instead of 96, 97 instead of 34 on wave 25),
  mob contact hurts 3 more every 10 waves (was 1), and so that does not make the last chapters a
  wall, hurt by chapter is 100/100/125/180/180 % (was 210/250 for chapters 4 and 5). Chapter 1
  from a new save (`npm run balance -- 12`): the casual bot wins 2 of 12 and loses the rest on
  waves 20–38 (median time 7:49), the skilled bot wins 6 of 12, the still bot dies on waves 10–27.
  Hard mode's horde got the same steeper base, so `HARD.hp` is halved (8000–20000 %) and
  `HARD.hurt` is 240–300 % (was 300–380). Journeys: playtests.md "Journeys".

## Pressure

- **Pressure** (ENGINE_VERSION 31). Three holes in the pacing, measured with a new `straight`
  bot (holds one way, swerving at most 60 degrees round what is in its path) and a controlled
  run (`skilled` to 2 or 4 minutes, then each style for a minute from the same state):
  - *Running one way was safe*: mobs came back on a ring all round the hero, so most of them
    landed behind him and the 420/s hero outran the 110/s horde for good; the straight bot had
    1–3.5 mobs within 400 against 4–8 for the skilled bot and took next to no damage. Now a mob
    that falls, is left behind or joins the horde comes back ahead of a running hero
    (`HORDE.aheadArc`, 75 degrees either side of his heading, `respawnPoint` in
    systems/horde.ts), and the jiangshi walk at 125/s. The straight bot now takes more damage than
    the skilled one and dies on wave 13 (3 minutes).
  - *Standing still dealt the most damage*: with the same build it dealt 20–55 % more than
    moving. Zen was only a small part of that; the horde piled up inside the area spells,
    the Incense Ring at the hero's feet most of all, at no extra risk, since one blow a second
    lands however many mobs press in. Now a mob's blow hurts 25 % more for every other mob within
    140 of the hero, up to 4 (`HURT.crowdPercent`, `crowdDist`, `crowdMax`), Zen gives +25 %,
    and the Incense Ring burns at 80 % per tick (120 % at level 5 and evolved; was 100/150).
    Standing still now deals 0–20 % more than moving and takes several times the damage.
  - *Elites and mid-bosses were rare*: an elite every 10 waves (2.5 minutes) and one mid-boss.
    Now an elite comes every 5th wave and there are two mid-bosses, on waves 20 and 35 (the
    story's lines go with the first), so something big comes every 75 s. Elites and
    mid-bosses grow 2 % tougher per wave from wave 25's health (`WAVES.foeHpPerWave`,
    `foeHpWave`, `waveFoeHp`): the wave 5 elite has 60 %, the wave 45 one 140 %. Chapter 5's elite
    waves bring one earlier elite on the first, then the pairs in turn.
  - To keep the chapter 1 target, mob health grows less late (`HORDE.hpSquare` 140 → 85: 66
    health on wave 25, 228 on wave 50). Chapter 1 from a new save (`npm run balance -- 12`):
    skilled 5 of 12 won, casual 2 of 12 (median 7:01), still 1 of 12 (median wave 18),
    straight 0 of 12 (median wave 13).

## Pace from chapter 3

- A recorded chapter 5 run (2026-10-20) showed the late chapters going flat: the hero circled
  the horde, the pile followed about 750 behind with nothing ahead of him, and as mob health
  outgrew his damage his kills fell to single digits a wave, so his levels and spells stopped
  while the waves ran on by the clock. That brought the two rules of design.md "Pace from
  chapter 3" (ENGINE_VERSION 42/43).
- **Hurt by chapter** went from 125/180/180 % to 115/150/150 % for chapters 3–5, so the mobs
  coming back ahead do not make the chapters harder for a player who fights (content.md: "To
  keep the bots' results, hurt by chapter is 100/100/115/150/150 % (was 125/180/180 for
  3–5)."). The 20 chapters' `LADDER.hurt` (108/112/116 % for chapters 3–5) has replaced it.
  The bots before and after: playtests.md "Pace from chapter 3".

## Challenges

- The challenge engine change (ENGINE_VERSION 39) was to ship on a Monday: a version bump starts
  new boards, so pushing it mid-week splits that week's (design.md "Challenge records and engine
  versions").
- The first run's seed (ENGINE_VERSION 50): "The engine version bump split the week's challenge
  boards (docs/live-ops.md "Challenge records and engine versions"), so ship it on a Monday."
- A weekly result never takes the save's best as a gate, since it may be one the server never
  got: a build before 57e428b noted the old board's clear as the new board's best.
- design.md's challenge plan ("Order of work": server, daily client, engine, weekly client,
  measure) is all built; the section is now "As built".

## Mastery

- docs/mastery.md was approved 2026-12-06; Parts 1–4 were built and merged as engine 58 and
  shipped 2026-12-07 to the web, the Playgama sandbox (e552959) and the monk's iOS app (hot
  update 1.0.43.2).
