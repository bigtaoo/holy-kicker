# Holy Kicker — in-run content

Status: agreed (2026-10-01). Companion to [design.md](design.md).
Names are working names; every name ships through the string table (en / zh-CN shown).

## Combat roles

- **Relic = the weapon.** Auto-fires, prefers elites and the boss, high single-target damage.
  It is the only way to kill elites quickly, so they force the player to position.
- **Spells clear the horde.** Area damage, deals **50 %** to elites and bosses *(tune)*.
- **Stillness**: standing still for 0.5 s enters *Zen*: relic attacks charge up (+25 % damage; +50 % before ENGINE_VERSION 31)
  while spells keep their normal timing. Moving drops it at once: a "move to dodge, stop to
  burst" rhythm. **Implemented** (`ZEN` in `engine/config.ts`, `relicPct` in
  `engine/systems/build.ts`, ENGINE_VERSION 29): an attack is charged when it starts (the ball
  on the kick, the ring on the tap, the bowl on the throw, the sweep when it lands); the beads
  hit charged while the hero stands. The view lays a turning gold lotus ring at his feet
  (`client/src/game/zenView.ts`) with a soft singing-bowl cue, and the first run's second hint
  names it.

## Build in a run

| Slot | Count | Levels | Source |
|---|---|---|---|
| Relic | 1 (chosen in the lobby) | 1–5, then awakening | Level-up cards |
| Spells | up to 4 | 1–5 each, then evolution | Level-up cards |
| Passives | up to 4 | 1–5 each | Level-up cards |

- Level-up: pick 1 of 3. Cards for full slots and maxed items stop appearing.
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
- **A first run steers to the healing pool** (ENGINE_VERSION 50, 2026-10-24). A new player who
  follows the suggested card (the hand, or the desktop highlight) reached no evolution in chapter
  1, and lost. The first run's first eleven level-ups each deal one fixed card first, while it can
  still be taken (`FIRST_RUN_DEALS` in `engine/content.ts`): bomb, incense, knives, talisman,
  incense, rice, incense, knives, incense, bomb, incense. The other two cards still come from the
  usual random draw, and evolutions come before both. With five incense levels and the rice (its
  evolution's pair) the evolved incense (Healing Incense / Repair Pool) heals the hero standing
  in it from about wave 8. The 5 auto picks (`BALANCE.firstRun.autoPicks`) take the fixed card
  (bomb, incense, knives, talisman, incense), not the bot's choice, so the player picks as often
  as before. Until chapter 1 is cleared once, the suggestion steers too (`steerScore` in
  `engine/bot/bot.ts`, `RunWatchDeps.steer`): the evolved incense first, the rice once, the
  incense, and below half health whichever heals. Later runs, and the balance bot's own picks,
  keep `cardScore`. The fixed seed is 146 (`BALANCE.firstRun.seed`, was 92). Search over seeds
  61–160: the casual bot that takes the suggestion wins on 86 of them. On 6 of them a hero
  standing still also gets the pool (wave 15) and lives past wave 20 (where all the rest fall).
  On seed 146 the still hero reaches wave 49, and the casual bot evolves on wave 6 and never drops below 59 %
  health. First run, chapter 1, no revive, seeds 1–60:

  | Bot, picks | Wins before → after | Evolved (median wave) before → after |
  |---|---|---|
  | casual, takes the suggestion | 10 → 45 | 11 (26) → 60 (8) |
  | casual, own picks | 11 → 13 | 12 (25) → 17 (15) |
  | standing still, takes the suggestion | 0 → 0 (falls on wave 20) | 0 → 2 (17) |
  | skilled, takes the suggestion | 28 → 57 | 26 (34) → 60 (8) |

  This replaces "a first run should be lost in 5–10 minutes" (A harder curve, below): decided
  2026-10-25, a new player who follows the hint should feel safe and usually clears chapter 1 on
  the first run; the challenge starts from chapter 2. A player who ignores the hint still mostly
  loses (casual, own picks: 13 of 60).
  Since 2026-11-18 the first run stops at wave 20 (docs/retention.md "A shorter first run"), so
  the seed only has to carry it to the first mid-boss; the bot numbers above are for 50 waves.
  The engine version bump split the week's challenge boards (docs/design.md "Challenge records and
  engine versions"), so ship it on a Monday.
- About 30 level-ups plus 5 shrines per full run, against 45 picks to max everything, so
  not everything can be maxed and choices matter.
- **Evolution:** spell at level 5 + its paired passive (any level) → the next level-up offers
  the evolved form as a gold card. **Awakening** works the same way for the relic.
- First evolution of each pair is recorded in the Codex.
- Portrait readability: few, large slots. The HUD shows 9 icons at most.
- **Implemented** (`engine/content.ts`, `engine/systems/build.ts`): the experience curve and
  pick 1 of 3, cuju levels 1–5, the five starting spells and the six starting passives of the
  time (eight and seven since, see "Spells" and "Passives"). The
  Golden Bell recharges only after it breaks; Flying Cymbals are thrown one after another
  (0.12 s apart) at the nearest enemies, pierce, and glance off the first foe each was aimed at
  to the nearest unhit one within 500, twice (2026-10-22: the even star was rarely picked and
  read as one flash; a volley that keeps clanging round the horde reads like the knives).
- **Evolutions implemented** (`SPELL_EVOLVED`, `RELIC_AWAKENED`, `EVOLVE` in `engine/content.ts`):
  a ready evolution is always dealt first on the next level-up (or Insight) as a gold card; the
  evolved row keeps the level-5 numbers and adds the mechanic. Mountain Palm leaves a print
  that pins mobs for 2 s and burns at 30 % (its stone hand only slams, holds 0.3 s and sinks
  into the print, which shows the pin alone: three standing hands hid the horde); Endless Chain forks to the nearest other enemy at
  every jump; Healing Incense heals 2.4 % health per second inside; Golden Body guards 2 s
  after it breaks with a bigger blast; Cymbal Wheel keeps 4 cymbals circling at 260 (a target
  is hit again every 0.5 s, mobs pressed against the hero are inside the ring and safe from
  it) and flings a ricocheting cymbal from its rim at the nearest enemy every 0.5 s; Meteor Ball sends 2 one-hit splinters at other targets on every bounce; Bottomless Bowl
  swallows up to 8 mobs a throw for their experience.
  The three spells added on 2026-10-21 (paired talisman–calm, bomb–eye, knives–wrath): the
  Heavenly Seal bursts where each talisman strikes, hitting everything else within 150 at 60 %
  (the monk's talisman stays stamped big in the air for 0.3 s); Thunder Rain throws 3 bombs at a
  time at different enemies (each blast 280 in radius at 170 %, every 1.1 s); the Thousand Blades fly back
  to the hero after their pierce, cutting again on the way, rejoin the circle and volley again
  once all 10 are home.
- **Codex implemented** (`client/src/meta/codex.ts`, `client/src/ui/lobby/codexTab.ts`): the save keeps
  every evolution and awakening done at least once; a run reports what it evolved when it is
  settled (also on giving up), and the results name the new entries. The lobby's Codex tab
  (open after chapter 2) shows all of them (16: 11 spells and 5 relics), the found ones by name and the rest as "???";
  tapping one shows what it does and its recipe, which is never hidden.
- **Techniques** (engine 58, `RunConfig.technique`, `engine/systems/build.ts` `startTechnique`;
  `client/src/meta/techniques.ts`, `ui/lobby/techniqueRow.ts`; docs/mastery.md "Part 1"): a spell the hero
  starts the run with at level 1, in his first spell slot (and at level 2: it is his first
  level-up's card, so that level-up is skipped), chosen in the lobby by its badge beside the monk,
  apart from the relic row (a tap opens the open techniques and None). A spell opens once the Codex has its
  evolution (a sutra's spell with that sutra earned too), and the first run's results open one more:
  the pick between the two spells that run raised highest (a tie to the earlier slot; gaps from
  incense, then cymbals), which
  the next run starts with. A found spell's Codex detail has "Start with it". The weekly never has
  one; the daily and the arena use the player's. Bots: `npm run balance -- 40 casual ch=N tech=fav`
  plays each seed bare and then with the spell the bare run raised highest.
- **Build strip on the HUD** (`client/src/ui/hud/buildSlots.ts`, `buildBar.ts`): under the
  experience bar, the relic, 4 spell and 4 passive slots (empty ones as dim discs), each with its
  level as 5 pips. Evolved items get a gold rim and gold pips; an item whose evolution comes on the
  next level-up pulses gold; a maxed item still missing its passive shows that passive small on
  its corner. Level-up cards show the item icon, with the passive a spell evolves with (or the
  owned items a passive would evolve) small on the corner, so the recipe is learned without text.

## Relics (5)

Unlocked by clearing chapters 1, 3, 7 and 15 (`BALANCE.relics`; the cuju ball is the starter).

| Relic | en / zh-CN | Attack | Awakens with | Awakened |
|---|---|---|---|---|
| Cuju ball | Cuju Ball / 蹴鞠 | Kicked, bounces between 3 targets (implemented) | Arhat Legs | **Meteor Ball** / 流星鞠: every bounce sends 2 splinters at other targets |
| Staff | Staff / 禅杖 | Close 180° sweep with knockback (implemented) | Iron Head | **Ruyi Staff** / 如意禅杖: sweep grows to a full circle and longer reach (implemented) |
| Wooden fish | Wooden Fish / 木鱼 | Each tap sends a sound ring around the hero (implemented) | Alms Rice | **Stunning Bell** / 晨钟: every 4th ring stuns for 1 s (implemented) |
| Prayer beads | Prayer Beads / 念珠 | Beads orbit the hero, hit on contact (implemented) | Calm Mind | **108 Beads** / 百八念珠: two rings, opposite directions (implemented) |
| Alms bowl | Alms Bowl / 钵盂 | Thrown, returns, drags small mobs along (implemented) | Karma | **Bottomless Bowl** / 无底钵: swallows small mobs, drops their XP at once (implemented) |

Unlock order: ball (start), staff (chapter 1), wooden fish (chapter 3), beads (chapter 7), bowl (chapter 15), so the first clear already changes how the game plays.

- **Staff implemented** (`STAFF_LEVELS`, `STAFF_AWAKENED` in `engine/content.ts`,
  `engine/systems/staff.ts`): the swing starts when a target is within 115 % of the reach and
  lands at the kick's strike time over the half circle toward it, hitting everything inside the
  reach (270 → 340, awakened 440) at 220 → 400 % and knocking the horde back 90 → 130 (awakened 150); the elite
  and the boss are not knocked back, so the staff keeps hitting them. The relic is chosen in the
  lobby under the chapter card (`save.relic`, unlocked by clearing chapters 1 / 3 / 7 / 15 (`docs/unlocks.md`), announced on
  the results); `RunConfig.relic` sets it for the run, `?relic=staff` forces it in dev.
- Balance (`npm run balance -- 10 skilled casual staff`): the staff only works when the player
  goes to the big ones, so the bots chase the elite and the boss with it (and still run from a
  slam). Then a chapter takes about as long as with the ball (790 s against 800–830 s), elites
  and bosses fall a little faster, and the hero takes about a third less damage (the knockback).
- **Wooden fish implemented** (`FISH_LEVELS`, `FISH_AWAKENED`, `FISH` in `engine/content.ts`,
  `engine/systems/fish.ts`): the hero taps when a target is within 90 % of the reach; a ring
  grows from where he stood at 1500 units/s to its reach (360 → 460, awakened 520) and hits each
  enemy it passes once at 150 → 280 %, the elite and the boss at full relic damage, with no
  knockback. The Stunning Bell (with Alms Rice) makes every 4th ring stun the mobs and the elite
  it passes for 1 s (they stand frozen; the boss is not stunned). A mob it kills respawns
  unstunned, so the stun matters on the tougher late waves and the elite.
- Balance (`npm run balance -- 10 skilled casual fish`): like the staff, the fish only reaches the
  big ones if the bots close in (to 220–330, inside the reach); then a chapter takes 805 s,
  level with the ball, and the hero takes less damage than with it. Kept away (the ball's
  distance) the rings never reach the boss and a chapter took 960–1020 s.
  Without the chase the boss took 3–10 times as long.
- **Prayer beads implemented** (`BEADS_LEVELS`, `BEADS_AWAKENED`, `BEADS` in `engine/content.ts`,
  `engine/systems/beads.ts`): 3 → 6 beads circle the hero at 150 (one turn every 1.6 → 1.2 s)
  and hit each enemy a bead touches (within 85 of it) once per pass, at 70 → 120 %, the elite and
  the boss at full relic damage, with no knockback. The ring covers 65–235 from the hero, where
  the horde (70), the boss (150) and the elite (220) stop, so the hero never swings: he only has
  to stand close. 108 Beads (with Calm Mind) adds a second ring of 6: the inner one at 115, the
  outer at 250 turning the other way (gold beads), reaching 335.
- Balance (`npm run balance -- 10 skilled casual beads`): with the bots closing in like for the
  staff, a chapter takes 804–808 s (ball 803–829, fish 803–805); bosses fall in 25–60 s.
- **Alms bowl implemented** (`BOWL_LEVELS`, `BOWL_AWAKENED`, `BOWL` in `engine/content.ts`,
  `engine/systems/bowl.ts`): thrown at a target within its reach (the boss and the elite first),
  the bowl flies the reach (480 → 600, awakened 640) at 1400 units/s and comes back to the hero,
  hitting each enemy within 80 of it once each way at 150 → 280 %, the elite and the boss at full
  relic damage, with no knockback. On the way out it drags up to 3 → 6 mobs it hit and leaves
  them at the far end, clearing room. One bowl is in the air at a time: the next throw waits for
  the catch and the cooldown (1 → 0.85 s). The Bottomless Bowl (with Karma) swallows up to 8 mobs
  a throw instead: they go down without a gem and their experience goes straight to the hero.
- Balance (`npm run balance -- 10 skilled casual bowl`): kept at the ball's distance (no chase), a
  chapter takes 807 s skilled and 830 s casual (ball 814 / 823), every skilled run won; one casual
  run without the Golden Bell fell at the last boss.
- **Forms** (`engine/forms.ts`, docs/mastery.md Part 2, engine 58): each relic has two forms opened
  by its mastery (50 and 150 waves cleared with it), sidegrades picked in the lobby and sent as
  `RunConfig.form`: ball Skimming Kick / Heavy Kick, staff Whirl / Thrust, wooden fish Quick
  Taps / Great Bell, beads Wide Ring / Flung Bead, bowl Twin Bowls / Spinning Bowl. A form is the
  relic's level table with a few numbers changed plus at most one behaviour flag; the awakening
  applies on top, and where they clash the form wins (an awakened Thrust still jabs).

## Monks (3)

The monk is who plays the run; the relic is what he fights with, and any monk takes any relic.
Chosen and bought in the lobby's monk panel (the avatar at the top left, `client/src/ui/panels/monkPanel.ts`).
The kicker is free; the others are bought once with jade (`balance.json` "monks"), which gives
jade a long-term sink, once their chapter is cleared (novice 5, fat monk 10; `unlocks.monks`). A red dot on the avatar says one is affordable.

| Monk | Price | Stats (`MONK_STATS`) | Passive (`MONK_PASSIVE`, `engine/systems/monks.ts`) |
|---|---|---|---|
| Kicker Monk 蹴鞠僧 | free | none | none: the all-rounder |
| Fat Monk 胖和尚 | 500 jade | health +50 %, speed −15 % | Belly Bounce: every blow he takes hits everything within 300 for 150 % (the elite and the boss half) and throws the horde back 240 |
| Little Novice 小沙弥 | 300 jade | health −30 %, speed +20 %, XP +15 % | Light Feet: while he runs, every 3rd blow misses him (and leaves him untouchable for the hurt cooldown, as a blow would) |

- The monk's stats join the gear's and training's at the bottom of the stat stack (`monkBonus`),
  so a −30 % health monk with +30 % health from gear has none left over.
- Balance (`npm run balance -- 24 casual ch=3 bonus=attack:100,maxHp:120 monk=fat`): wins of 24,
  ball / staff: kicker 8 / 10, fat (health +60 then) 9 / 13, novice 10 / 12; chapter 2 with light
  gear (`bonus=attack:20,maxHp:20`): kicker 15, fat 19, novice 16. A side step, a little ahead
  of the free kicker; the fat monk's health was cut to +50 % after this run.
- Art (`art/monk/monks/README.md`): both are edit_image redraws of the hero's A-pose, split on
  the hero's bones so they play his clips; the novice is drawn at 88 % of the hero's height.
  Their rigs are the `monks` art pack (a WeChat subpackage), fetched before the first run as him.

## Spells (11) and evolutions

Eight spells are in the pool from the start; three are unlocked by sutras (achievements).

| Spell | en / zh-CN | Shape | Pairs with | Evolution |
|---|---|---|---|---|
| Buddha Palm | Buddha Palm / 如来掌 | Giant palm slams the densest group (`meteor`) | Wisdom Eye | **Mountain Palm** / 五指山: a stone hand slams and sinks, its print pins mobs for 2 s |
| Vajra Bolt | Vajra Bolt / 金刚雷 | Lightning chains through 5 mobs (`chain`) | Wrath | **Endless Chain** / 雷音: the chain does not weaken and forks |
| Incense Ring | Incense Ring / 香火阵 | Burning zone at the hero's feet (`field`) | Alms Rice | **Healing Incense** / 万家香火: standing in it heals |
| Golden Bell | Golden Bell / 金钟罩 | Blocks one hit every 8 s; breaking it blasts (`nova`) | Iron Head | **Golden Body** / 金身: 2 s of immunity after it breaks, larger blast |
| Flying Cymbals | Flying Cymbals / 飞钹 | 2–4 cymbals thrown at the nearest enemies ricochet between them | Arhat Legs | **Cymbal Wheel** / 钹轮: cymbals circle the hero permanently |
| Binding Talismans | Binding Talismans / 降魔符 | 3–8 talismans home in on different enemies | Calm Mind | **Heavenly Seal** / 天罡符阵: every talisman that strikes bursts in a seal |
| Thunder Fire | Thunder Fire / 霹雳火 | A lobbed bomb blasts, pushes back and bursts into bomblets | Wisdom Eye | **Thunder Rain** / 霹雳雷雨: several bombs at once, at different enemies |
| Blade Circle | Blade Circle / 戒刀阵 | Knives gather circling the hero, then fly out | Wrath | **Thousand Blades** / 万刃归宗: the knives fly back, cutting both ways |
| Lotus Steps *(sutra)* | Lotus Steps / 莲步 | Walking drops lotus seeds that burst when stepped on | Karma | **Lotus Path** / 步步生莲: every step blooms, and blooms pull XP |
| Halo Beam *(sutra)* | Halo Beam / 佛光 | A beam rotates around the hero | Focus | **Boundless Light** / 普照: three beams |
| Lion's Roar *(sutra)* | Lion's Roar / 狮子吼 | Cone shout at the nearest enemy, pushes back | Focus | **Thunder Roar** / 狮王吼: full circle, shatters bullets |

Lotus Steps rewards moving and Halo Beam rewards standing still, so both fit Stillness.

- **Sutras implemented** (`engine/systems/sutras.ts`, ENGINE_VERSION 13). A sutra is earned by an
  achievement (`client/src/meta/unlocks.ts` `earnedSutras`, goals in `balance.json` `sutras`,
  kept in `save.sutras` once earned): Lotus Steps for reaching wave 25, Halo Beam for clearing chapter 11,
  Lion's Roar for clearing chapter 2, Focus for 10 finished runs. A run's `RunConfig.sutras`
  adds their cards to the pool; a locked sutra spell shows its goal in the Codex.
- **Lotus Steps**: every cooldown while the hero walks he drops a seed (life 2.5–3 s). It arms
  after 0.4 s and blooms when an enemy comes within 130 of it; at the end of its life it
  blooms anyway if an enemy is inside its bloom radius, else it withers. Seeds that bloomed only
  when stepped on were too rare (the horde follows, it rarely walks over a seed). Lotus Path
  drops one every 0.2 s and each bloom sends the gems within 450 to the hero. Each bloom also
  scatters 5 petals (40 % of its damage, 0.5 s, homing on the Lotus Path) that hit each foe once
  and set off a seed they cross, so a field of seeds goes off in a chain (2026-10-22).
- **Halo Beam**: always turning (one turn per 1.6 s down to 1.1 s, faster with Calm Mind), hits
  each target once per sweep; on the move the beam is 70 % as long, so it rewards standing.
  Since 2026-10-22 the beam deals half and every beam's tip shoots a thin needle of light every
  0.12 s (every 0.24 s with more than one beam) that flies on to 1.8 times its length at 60 %,
  hitting each foe once: the spell reads as a sprinkler instead of a lone stick.
  Total damage of the three reworks (60 s at wave 25 of chapter 3, standing / walking): cymbals
  lv5 510/346 → 578/560, evolved 448/750 → 662/893; halo lv5 853/649 → 945/730, evolved
  1884/1541 → 1777/1439; lotus lv5
  1172 → 1303 walking, evolved 1392 → 1506. Darts are small and see-through and the volley's
  ricochet sparks are the first effects culled on a busy screen.
- **Lion's Roar** aims at the nearest enemy rather than the move direction: the player mostly
  walks away from the horde, so a roar ahead hit nothing. The 120° cone pushes the mobs it does
  not fell back by 220.
- **Focus**: there is no knockback on the hero, so its second half is guard: the untouchable
  time after a hit +20 % per level, next to spell duration +10 % (prints, cymbal flights,
  incense rings, lotus seeds).
- Balance (40 casual runs per row): 37/40 won without sutras, 37 with only Lion's Roar, 35 with
  Halo Beam, 30-31 with Lotus Steps or Focus alone (Focus alone shows that most of that is a
  thinner pool for the bot, not a weak spell), 34 with all four; skilled 20/20 with all four.

## Passives (8)

| Passive | en / zh-CN | Per level *(tune)* |
|---|---|---|
| Calm Mind | Calm Mind / 禅心 | Spell cooldown −8 % |
| Iron Head | Iron Head / 铁头功 | Max health +15 % |
| Arhat Legs | Arhat Legs / 罗汉腿 | Move speed +8 % |
| Wisdom Eye | Wisdom Eye / 慧眼 | Area +10 % |
| Alms Rice | Alms Rice / 斋饭 | Regenerate 0.4 % health per second |
| Wrath | Wrath / 怒目 | Crit chance +7 % (was 5 until 2026-10-22) |
| Focus | Focus / 定力 | Duration +10 %, guard after a hit +20 % (implemented) |
| Karma | Karma / 善缘 | XP +12 %, pickup radius +20 % (8 and 15 until 2026-10-22) |

Seven are in the pool from the start; Focus comes from a sutra. Karma was planned as a sutra
unlock but is in the pool from the start, since the alms bowl awakens with it (2026-10-03).
Experience gains keep their fraction (`Player.xpPart`), so +12 % counts on 1-point gems.

## Shrines (waves 5, 15, 25, 35, 45)

Between waves the horde pauses; three cards, pick one:

| Card | Effect |
|---|---|
| **Heal** | Restore 50 % health |
| **Insight** | A free level-up pick (1 of 3) |
| **Offering** | +30 % copper at the results of this run *(tune)*, paid only if the player reaches the next shrine alive |

- **Implemented** (`engine/systems/build.ts` `openShrine`, `SHRINE` in `engine/config.ts`):
  the run stands still on the three cards like a level-up; Insight deals a level-up offer
  without a level; an Offering taken on wave 45 is won by clearing the chapter. The won
  offerings are paid in `settleRun` (`offeringPercent` in balance.json).

The Offering is a bet against your own survival: it fits "copper is scarce" and gives
skilled players a way to farm faster.

## Enemies

**Mechanics first, art second.** Each chapter introduces one new enemy mechanic; later
chapters mix old ones. Mobs are baked frame sequences (`tools/bake_mob.py`), so a recolour
or a new single image is cheap; elites and bosses cost a rig each. Every monk mob and elite
is baked from a small cut-out rig (bosses keep their skeletal rigs) (spec key `"rig"`, `tools/mob_rig.py`): parts claimed by
polygon from one drawing and posed per frame instead of warping the whole sheet, which read as a
sheet of paper scaling. Each part's colour is painted under the parts in front of it, cut edges
fade into the part behind, narrow interior gaps are inpainted and wide holes stay open and
outlined, so poses open no seams; a part with `"drop": true` takes its pixels out of the figure
(stray ground or paper between legs). `"holes"` seeds stay clear even where the rig's seal
closes their mouth (the lantern's tail curl). Every monk mob also carries the sticker
outline (`"sticker": {"drawn": units, "flat": false}`, the same even 2.2-unit edge as the corgi's
bugs, docs/reskin.md), which keeps them readable on dark or night-tinted ground; only the toad is
also flattened (no `"flat": false`), because its source drawing is grainy, while flattening the
others blotched the carp's scales, the fox's fur and the jiangshi's robe.
The monk's standing ground props, the icon sheet and the relic and spell pictures in the
world (staff, ruyi staff, bell, palm, fish, mountain) carry the same outline, added in place on the
shipped sheets by `tools/sticker_sheet.py` (it outlines again on every run, so restore a sheet
before rerunning). Left soft: the flat decals, the glowing props and icons, the round ground patch
and the lanterns. The thin grass tuft, reeds and snow shrub, whose blade tips a traced outline
turns into specks, get one round their clump instead: the blades closed into one silhouette, the
gaps filled with the clump's shadow colour, the tips left showing past the line (`CLUMP_DECO`).
The temple's horde jiangshi come in three robes, by pool slot: their own teal, a dusk blue and a
grey lilac (multiply tints, `JIANGSHI_TINTS` in `cast.ts`; chapter 3's stay frosted). The temple
ground tile was calmed on 2026-11-19 at the same brightness: `tools/make_tile.py --highlight`
damps only the bright side of the contrast and `--sat-spread` greys the flowers and dirt spots
toward the grass (the command is in `art/monk/ground/grass.txt`).
The ghosts get one cold colour per kind, so a mixed horde reads kind by kind: the water ghost
blue-green, the long-tongue ghost grey violet, the paper effigy and its scraps ice white
(`WATER_TINT`, `TONGUE_TINT`, `EFFIGY_TINT` in `cast.ts`); against them the marsh was turned
khaki olive and the street a warmer sand grey (`art/monk/ground/*/README.md`). The monk heroes
carry a runtime outline round their outer contour only (spec key `"outline"`, `TaoActor.outline`:
every part stamped in ink round a ring under the whole body, so no line shows at the joints),
fading out with the hurt pulse. Enemy bullets are 32 units across with a pale violet core
(`threatView.ts`), well inside their hit circle; at 40 with a white core they outshouted the horde.

A mob that dies is copied into a corpse (`Corpses`, `mobView.ts`; the maths in `mobAnim.ts`):
it flashes white, is stretched by the blow, flies back along the hit tipping over, squashes flat
as it lands, then shrinks and drifts up as it fades (0.65 s), keeping its tint.

| Mechanic | Behaviour | Engine status |
|---|---|---|
| Chaser | Walks at the hero | Done (horde; the jiangshi) |
| Runner | Fast, low health | Done (the fox: 185/s, 60 % health) |
| Swarm | Many tiny, die in one hit | Done (the ghost wisp: packs of 10) |
| Shooter | Stops at range, fires a 3-bullet fan | Done (the toad, chapter 2) |
| Zone caster | Marks a ground circle, blasts after a warning | Done (the toad king's pools; threats test) |
| Charger | Telegraphs a line, then dashes along it | Done (the big jiangshi elite) |
| Emerger | Appears from a ground mark next to the hero | Done (the water ghost, chapter 2) |
| Splitter | Splits into 2 small ones on death | Done (the skeleton into bone crawlers, chapter 3; the paper effigy into scraps, chapter 4) |
| Shielder | Blocks the relic from the front, spells still hit | Done (the door god, chapter 4; the fallen monk, chapter 5) |

- **Chapter 1's kinds implemented** (`MOB_KINDS`, `MIX`, `ELITE` in `engine/config.ts`,
  `engine/systems/elite.ts`, ENGINE_VERSION 14). Every mob has a kind it keeps for the run
  (respawns included). From wave 3 every 4th newcomer is a fox runner (ENGINE_VERSION 35 to 40 the first only joined on wave 8, 41 to 53 on wave 15; since 54 fallen mobs of the opening crowd come back as foxes from wave 3, `recast`); from wave 6, every 4th
  wave (not a boss wave) brings a bunched pack of 10 ghost wisps on top of the horde, up to 40.
  Wisps have 1 health, hurt for 3 and only a quarter of them leave a gem: without that cut the
  packs lifted the casual bot from level 30 to 38 at the end. The elite is now the big
  jiangshi charger: within 750 of the hero it stops and marks a lane at him (violet, 0.8 s),
  dashes 1050 along it hurting for 22, rests 0.7 s and charges again after 2.5 s; the lane is
  fixed when it aims, so a step aside dodges it. From the aim to the dash's end it has super
  armor (ENGINE_VERSION 51): hits hurt it but neither knock it back nor stun it. The fox is no longer the elite. The wisp is
  drawn in code (`client/src/game/wispSheet.ts`), the big jiangshi is the jiangshi sheet
  scaled and tinted steel blue. Balance (40 runs, casual): 36/40 won at level 33, against
  37/40 at level 30 before; skilled 39/40; every relic 17–20/20 out of 20.
- **Chapter 1's temple mobs** (`TEMPLE` and `CHAPTER_MOBS` in `engine/mobs.ts`, `engine/systems/temple.ts`,
  ENGINE_VERSION 54, 2026-12-04). One jiangshi kind for the first five minutes read as a demo, so
  five small kinds join the fox: the **ghost jar** (from wave 7, every 7th newcomer, 90% health)
  breaks into 3 wisps as it falls, while fewer than 40 stand; **rat tides** (wave 4, then every 3rd
  wave but the boss waves) run a line of 10 rats straight across the screen, falling to any hit and
  gone once past; the **hungry ghost** (wave 9, every 45th, 110%) walks to the nearest gem within 700
  and eats it, dropping what it ate and half as much again when it falls; the **night crow** (wave 11,
  every 11th, 50%) hovers 420 from the hero and every 4–6 s stares along a line at him (0.6 s) and
  dives down it; the **tomb beast** (wave 13, every 24th, triple health) is slow, shoves through the
  crowd, hits half again as hard and drops 3 gems. On the first three maps (the temple's, and since ENGINE_VERSION 55 the marsh's and the snow's) a horde mob coming back takes
  the kind of the wave's newcomer of its place (`recast`), so the crowd standing since the opening
  takes in the new kinds as it is felled. Map 5's chapters (10, 15, 20) take them in through the
  mix rule from act 2. Art: baked sheets in `client/public/art/ch1/mobs/` (the `ch1` WeChat
  subpackage, about 320 KB; sources in `art/monk/mobs/temple/`); a web first run fetches them
  behind its late art (`client/src/lateArt.ts`), as they first come on wave 4. The corgi, frozen,
  draws them as its jiangshi and fox. Balance (60 runs each, chapter 1 against ENGINE_VERSION 53):
  the 20-wave first run is unchanged for every style; skilled and casual unchanged (casual 14/60
  against 15/60); the bot that stands still wins 9/60 against 16/60, dying on waves 10–14, which is
  meant: the crow's dive and the beast punish standing still. If it is too harsh, soften
  `TEMPLE.crow` (cooldown, diveSpeed) or `TEMPLE.beast` first.
- **The marsh's and the snow's newer mobs** (`MARSH`, `FROST` and `CHAPTER_MOBS` in `engine/mobs.ts`,
  `engine/systems/bog.ts` and `frost.ts`, ENGINE_VERSION 55, 2026-12-05). Chapter 1's five kinds
  made it read alive while maps 2 and 3 still had two kinds each, so each gets three more, each
  with one idea. The marsh: the **clam** (from wave 9, every 13th newcomer, 110% health) crawls
  shut, when every hit glances off it (the block spark), for 1.6–2.4 s, then sits open over its
  pearl for 2.2 s, when it can be hurt, and drops 3 gems (aimed attacks, the Bottomless Bowl's swallow and the kick pass a shut clam over, `aimTarget`, ENGINE_VERSION 56); the **leech** (wave 5, every 8th, 70%)
  latches on within 70 of the hero and rides along at his side, so running does not shake it off
  (it keeps hurting as a mob in contact; at most 2 on him; a knock past 200 lets go); **mosquito
  rings** (wave 8, then every 5th wave but the boss waves) put 10 mosquitoes in a circle 520 out
  that hover 1.2 s, then close in fast, falling to any hit (pooled like the rats, at most 36). The
  snow: the **frost child** (wave 5, every 7th, 90%) breathes a ring of frost 230 in radius that slows
  the hero by 20% inside it; the **snowball** (wave 8, every 9th, 110%) rolls faster and bigger
  for 5 s, up to twice its speed, bursts on the hero for up to 1.5 times a mob's blow (not while he is still untouchable from the last one) and rolls in
  again from the ring; the **ice tomb** (wave 12, every 14th, 160%) stands frozen, where it neither
  takes nor deals a hit, up to 14 s, and bursts out when the hero comes within 340,
  running hasted for 1.5 s (it trembles in its last 1.5 s). From act 2 the map before takes them in through the mix rule: the temple's chapters (6, 11, 16) the marsh's, the marsh's chapters (7, 12, 17) the snow's. Art: baked
  sheets in `client/public/art/ch2/mobs/` and `ch3/mobs/` (the clam and the ice tomb each with a
  second sheet, open and freed, `MobView.useAlt`; sources in `art/monk/mobs/marsh/` and `snow/`,
  concepts in `art/review/snow_marsh_mobs_concepts.png`). The corgi, frozen, draws them as its jiangshi.
  Balance (`build/balance.mjs`, 30 seeds, attack +100 and health +120, skilled / casual bots): the
  first cut, a clam shut 65% of the time and the harder leech, ring, breath and snowball above it,
  won chapter 2 17/30 and 15/30 against 22 and 18 before, chapter 3 12 and 8 against 16 and 12.
  Taking each marsh mob out in turn showed the clam's block cost the most damage; with it open
  more than shut and the rest softened to the numbers above, chapter 2 wins 22 and 18 again and
  chapter 3 14 and 11. If the marsh feels a chore, shorten `MARSH.clam.shut` first.
- **The ghost market's and Demon Peak's newer mobs** (`MARKET`, `PEAK` and `CHAPTER_MOBS` in
  `engine/mobs.ts`, `engine/systems/market.ts` and `peak.ts`, ENGINE_VERSION 57, 2026-12-05). Maps 4
  and 5 get three kinds each, like the marsh and the snow. The market: **Wuchang pairs** (from wave
  6, then every 4th wave but the boss waves, at most 4 standing, 250% health) come in 360 apart, the
  white and the black (`MobView.useAlt`) chained: the chain hurts a hero within 34 of it as a mob in
  contact does, and stretched past 480 it pulls the two together; fell one and the other rages (the
  howl's haste) until it falls. The **paper umbrella** (wave 7, every 8th newcomer, 60%) flies
  straight on at 240, aimed within 30° of the hero when it starts, past him, and turns back at the
  edge of his screen. The **ghost peddler** (wave 5, then every 6th wave) turns up 380 from the hero
  with its sack and flees him at 260, slower than he walks, so a chase catches it; felled within 10 s it spills 8 gems worth
  2 each, else it vanishes in smoke (a stun stops it running, not its time). The peak: the **drum demon** (wave 6, every 10th, 140%) beats
  every 4–5.5 s with a hero within 700, and the mobs within 320 run hasted for 1.5 s; the **eye
  pillar** (wave 12, every 41st, 400%) walks in until the hero is within 480, then stands for good
  and sweeps a beam 600 long and 80 wide once round every 10 s, starting turned away from him (it
  hurts for 150% of a blow; a stunned pillar holds its beam and shows none); the **soul hook** (wave
  9, every 13th, 90%) stops 360 off, and every 5–7 s with the hero within 560 and itself on his screen fixes its line on him
  for 0.8 s (a red line that fills in, like the crow's dive; a stunned one holds it), then throws: a hero still on the line
  is hurt and pulled 260 toward it (never nearer than 110; one hook pulls at a time). Chapters 9 and 10 (and 14/15, 19/20) play them again; from act 2 the umbrella also joins the snow's chapters (8, 13, 18) and the peak's three the market's (9, 14, 19) through the mix rule, while the Wuchang pairs and the peddler stay on map 4. Art: baked sheets in `client/public/art/ch4/mobs/` and `ch5/mobs/` (sources in
  `art/monk/mobs/ghost/` and `demon/`, concepts in `art/review/ghost_demon_mobs_concepts.png`); the
  chain, the beam and the hook's line are drawn on the horde's ground marks
  (`client/src/game/marketPeakFx.ts`). Balance (30 seeds, attack +100 and health +120, skilled /
  casual): chapter 4 wins 9/30 and 6/30 against 5 and 4 before (the peddler's gems make it easier),
  chapter 5 5 and 2 against 4 and 3. If the hook plays badly, shorten `PEAK.hook.pullTicks` first,
  or take it out of `CHAPTER_MOBS`.
- **The mid-boss twins** (`WAVES.twinHp`, `WAVES.twinDelay`, ENGINE_VERSION 15). The state
  holds a list of elites (targets number mobs, then the elites, then the boss). Wave 25 (waves 20 and 35 since chapters have 50 waves)
  brings two big jiangshi from opposite sides of the hero, 650 health each (the stand-in
  abbot had 1200), the second's first charge 1.5 s later; they take turns, one aims only
  while the other is not charging, so two lanes never cross the hero at once. The wave
  lasts until both fall; they share a health bar ("Twin Jiangshi" / 双煞僵尸) and the
  second is tinted slate violet; both stand a fifth bigger than a wave's elite (view only,
  `TWIN_SWELL`). Balance (40 runs, casual): 35/40 won, level 34; the twins
  fall in 27–118 s, median about 50 s; skilled 39/40.
- **Chapter 2's kinds implemented** (`RunConfig.chapter`, `CHAPTER_MOBS`, `EMERGE`, `SHOOTER`
  in `engine/config.ts`, `engine/systems/marsh.ts`, ENGINE_VERSION 16). Each chapter has its
  own newcomer rules; chapter 2 drops the fox for the water ghost (emerger: every 5th
  newcomer from wave 2) and the toad (shooter: every 10th from wave 3), and its plain walkers
  are drawn as water ghosts too. A water ghost waits under the ground (2–5 s after it falls
  or joins, untouchable), then marks a spot 180–340 from the hero for 1 s (violet ripples)
  and rises there with a splash, hurting a hero within 80 for 6. The toad walks slower
  (95/s, 80 % health), stops 460 from the hero and every 6–8 s swells for 0.5 s and spits a
  3-bullet fan (6 per hit); it only starts to swell with the hero within 720. The bot now
  reads a bullet's path a second ahead and keeps clear of marks. Both are baked frame loops
  (`tools/bake_mob.py`, specs and drawings in `art/monk/mobs`). Balance (40 runs): chapter 2
  casual 21/40 won (level 31), skilled 24/40; staff 13, beads 12, fish 10, bowl 8 out of 20;
  chapter 1 is unchanged (casual 35/40). The
  first tuning (toads every 6th firing every 3 s, ghosts every 4th rising 140–320 away,
  bullets and rising 8–10) had the casual bot win 7/40 and die around wave 21.
- **The toad king** (`CHAPTER_ELITES`, `TOAD_KING` in `engine/config.ts`, `stepToadKing` in
  `engine/systems/marsh.ts`, ENGINE_VERSION 17). Elites have a kind; each chapter has its
  own, and the last elite wave (40; now the last before each boss wave, 15, 30 and 45, on maps 2–4) brings the previous chapter's along (the big jiangshi on
  the marsh). The toad king (400 health) walks at 120/s to 380 from the hero and, with him
  within 800 and its 2 s cooldown done, swells for 0.8 s, then in turn spits a 5-bullet fan
  at him or marks 3 poison pools (radius 140: one on him, two within 140–300 of him) that go
  off after the usual 1.2 s warning for 12, and sits 0.6 s. Zones now carry their own
  damage and age in every run, not only the threats test. Hits push it only 30 (the big
  jiangshi 160): with the full push it was knocked out of the ball's kick range and lived
  60–500 s (the big jiangshi on the marsh: 10–170 s, median about 35 s); now 3–270 s, median
  about 45 s. The bot keeps 90 clear of a marked zone. It is a bigger slate-teal toad
  with a jade crown and a purple cape (`art/monk/mobs/toad_king.json`), drawn 150 tall (the big jiangshi 140). Balance (40 runs): chapter 2 casual 22/40
  (level 31), skilled 26/40; staff 13, fish 13, beads 12, bowl 8 out of 20; chapter 1
  unchanged (35/40).
- **The empowered abbot** (`EMPOWERED` in `engine/config.ts`, ENGINE_VERSION 18). From
  chapter 2 on, wave 25 (now 20 and 35) brings the Fallen Abbot instead of the twins, and the wave lasts
  until it falls: 1500 health (the chapter boss 3000), 2.2 s between slams (2.5 s), and every
  slam also sends a ring of 8 bullets out from the rim of its circle (turned by the tick,
  so rings differ), to slip through between them. On screen it is tinted dusky violet, stands
  in a dark aura (`client/src/game/darkAura.ts`: a breathing violet haze behind it, a dark
  pool under its feet, wisps rising off it) and its bar reads "Fallen Abbot, Empowered" / 狂化方丈. Balance (40 runs, chapter 2 casual):
  21/40 (22 before), skilled 25/40 (26); it falls in a median 76 s (the twins 72 s), and
  4 runs end on waves 25–29 against 7 with the twins.
- **The Black Carp King** (`CARP`, `CHAPTER_BOSSES` in `engine/config.ts`, `stepCarp` in
  `engine/systems/carp.ts`, ENGINE_VERSION 19). Bosses have a kind; chapter 2's last wave
  brings the carp. It swims after the hero at 110/s to 160 from him and every 3 s dives: for
  1.2 s it is out of reach (no kicks, no contact) and swims under him at 520/s, then locks a
  circle of radius 240 where he stands and rises under it for 1 s. Surfacing hurts him inside
  for 25 and sends a ring of 12 bullets out from the rim; it then lies winded for 1.2 s, the
  time to kick it. It comes to the hero, so it is kicked far more than the abbot the bot keeps
  away from (the abbot on wave 50 lived a median 181 s; the carp with 2400 health 52 s, less
  than the mid-boss), so it has 4000: a median 88 s casual, 78 s skilled. On screen it is a baked
  frame loop (`art/monk/mobs/carp.json`): a fat ink-slate carp waddling upright on stubby feet,
  purple fins, barbels, red eyes and a jade crown; under water a dark shape with ripples and a
  fin, its circle in the attack violet, a splash when it dives and surfaces; the bar reads
  "Black Carp King" / 黑鱼精. `BossStage` (client) sends the boss events to the abbot's or the
  carp's view by kind. Balance (40 runs, chapter 2): casual 17/40 (21 with the abbot), 5 runs
  lost on wave 50 (1); skilled 24/40 (25), 3 lost on wave 50.
- **Chapter 2 eased** (ENGINE_VERSION 20). Most chapter 2 runs died on waves 22–34 to the
  toads' fans and the empowered abbot's rings. A toad now comes every 10th newcomer (was 8th)
  and spits every 6–8 s (5–7); the abbot rests 2.2 s between slams (1.8) and rings 8 bullets
  (10). Balance (80 runs, same seeds): casual 42/80 (26 before), skilled 52/80 (36); chapter 1
  is untouched (casual 35/40).
- **Chapter 3, the Snow Pass** (ENGINE_VERSION 22). The horde is frosted jiangshi (tinted ice
  blue) and ice wraiths (`caster`, `CASTER`): they stop at 520 and every 5–7 s, with the hero
  in reach, raise their arms for 0.6 s and mark a frost circle under him that goes off after
  the usual warning (HURT.frost 12). The wisp packs give way to wolf packs (`CHAPTER_PACKS`):
  6 fast wolves every 3rd wave from wave 3 (every 2nd before ENGINE_VERSION 26), at most 36, on top of the horde size. The elite
  is the wolf leader (`WOLF_LEADER`, 600 health): it charges down the big jiangshi's lane and,
  every other time, howls instead, sending every mob within 900 running at 160 % for 4 s
  (snow puffs at their feet, violet rings out of it). The mid-boss is the empowered Black
  Carp King (`EMPOWERED_CARP`: 2600 health, dives every 2.4 s, rings 16 bullets), tinted and
  wrapped in the dark aura. The boss is the Bone Witch (`WITCH`, systems/witch.ts): she walks
  to 240 from the hero at 160 and, every 2.6 s, raises her staff and in turn calls 3 skeletons
  up around her (at most 6 standing) or throws a 7-bullet bone fan. A skeleton splits into 2
  bone crawlers (`shard`) when it falls; skeletons and shards fall for good and lie under the
  ground until called up again, so they never grow the horde. Mob health is 140 % of the
  earlier chapters' (`HORDE.chapterHp`). Balance (40 runs each): with the gear a player holds
  after chapter 2 (all common, about 10 training nodes) casual 29/40, skilled 37/40; bare 7/40
  (median wave 22); with tier-1 gear 39/40. The empowered carp falls in a median 98 s and the
  witch in about 80 s; at the abbot's pace (100) the bot outran her and fights ran to 13 min.
- **Chapter 4, the Ghost Market** (ENGINE_VERSION 23). The horde is long-tongue ghosts
  (chasers, and emergers that rise under the hero), lantern ghosts (`shooter`) and paper
  effigies (`effigy`, `EFFIGY`): an effigy tears into 2 paper scraps (`scrap`, fast and
  frail) as it falls and comes back on the ring; scraps fall for good, at most 24 standing.
  Wisp packs as in chapter 2. The elite is the door god (`DOOR_GOD`, systems/ghost.ts, 600
  health): it turns toward the hero at 100°/s and its shield takes every relic hit from
  within 70° of its front (the ball's, the staff's, a ring's, a bead's, the bowl's point
  decides; spells always land), so the player goes round it or lets the spells work. Every
  2.4 s with the hero within 420 it smashes a circle 190 ahead of it (HURT.smash 20) and
  stands winded for 1.6 s with its shield down. The mid-boss is the empowered Bone Witch
  (`EMPOWERED_WITCH`: 2600 health, staff every 2.2 s, 4 skeletons at a time, at most 8,
  9-bullet fans). The boss is the Underworld Judge (`JUDGE`, systems/judge.ts, 4400 health):
  he keeps 320 from the hero and every 2.4 s in turn writes a line of 7 verdict zones from
  himself through the hero, going off one after another (HURT.verdict 14), or flicks a
  5-bullet ink fan. Below half his health he throbs violet, acts every 1.9 s and in turn
  crosses two lines on the hero (13 zones, the middle one first) or throws a 14-bullet ring.
  Mob health is 190 % of chapter 1's. Chapter 4's art is the WeChat subpackage `ch4`
  (`client/public/art/ch4`, fetched by `loadChapterArt` before the run), so the main package
  stays under 4 MB. Balance (40 runs each) with the gear expected after chapter 3: casual
  37/40, skilled 36/40; bare (20 runs) casual 1/20 (median wave 24), skilled 6/20. The door
  god falls in a median 50 s, the empowered witch in 75 s and the Judge in about 105 s.
- **Chapter 5, Demon Peak** (ENGINE_VERSION 24). The horde mixes every earlier kind (walkers
  drawn as jiangshi, long-tongue and water ghosts in turn; lantern ghosts, ice wraiths, effigies,
  emergers) with shadows (`runner`, drawn dark) and fallen monks (`monk`, `MONK`,
  systems/demon.ts): a shielder mob whose gong faces its nearest hero and takes 3 relic hits from
  within 60° of him (spells always land, hits from behind land), then cracks until it falls.
  Wolf packs every 3rd wave from wave 4. Elite waves bring two earlier elites at once
  (`ELITE_PAIRS`: the big jiangshi alone on wave 5, then wolf leader + toad king, door god +
  big jiangshi, door god + wolf leader). The mid-boss is the empowered Judge (`EMPOWERED_JUDGE`: 3000 health,
  rests 2.1 s, 1.7 s enraged). The last boss is the Inner Demon (`DEMON`, 5200 health), the
  hero's own rig recoloured cold (`tools/recolor_cold.py`): it circles him at 330 and every
  2.3 s (1.7 s below half health) in turn turns his own relic on him (the ball: 3 volleys of
  3-bullet fans; the staff: a leap onto a marked circle, then a 10-bullet ring; the fish: 2
  staggered 14-bullet rings; the beads: a 6-ring spiral; the bowl: a 9-bullet fan) or casts a
  dark spell of 3 zones on and around him. Mob health is 250 % of chapter 1's. Its art is the
  subpackage `ch5` (0.34 MB; the run also loads `ch4`). Balance (40 runs, the ball) with the
  gear expected after chapter 4: casual 37/40, skilled 40/40; with chapter 4's gear casual
  30/40. The empowered Judge falls in a median 64 s, the Inner Demon in 88 s.
- **Chapter difficulty retuned for the meta game** (ENGINE_VERSION 25). Measured through whole
  player journeys (`npm run journey`, docs/design.md "Pacing targets") rather than one chapter
  with an assumed gear set: mob health by chapter is now 100/140/420/1300/2400 % of chapter 1's
  (was 100/100/140/190/250) and every hurt the hero takes is 100/100/120/155/175 %
  (`HURT.chapterPercent`, so health from gear does not make the late chapters safe). Elites
  and bosses keep their health.
- **Hard mode** (ENGINE_VERSION 27, docs/design.md "Hard mode"): with `RunConfig.hard` a
  chapter takes `HARD.hp` (16000/21000/26000/32000/40000 %) and `HARD.hurt`
  (300/320/340/360/380 %; 8000–20000 % and 240–300 % since ENGINE_VERSION 30) in place of its own, ramped in the same way; elites, the twins and
  bosses get `HARD.foeHp` (350–450 %) of their health, and every elite wave brings one more of its first elite. (Now `HARD` multiplies the chapter's `LADDER` row: mob health 250 %, hurt 122 %, elites and bosses 130 %.)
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
- **A harder curve** (ENGINE_VERSION 30). Bots that moved took next to no damage in chapter 1
  and won every try; a first run should be lost in 5–10 minutes (superseded for the first run by
  "A first run steers to the healing pool", above). Mob health grows faster late
  (`HORDE.hpSquare` 30 → 140: 360 health on wave 50 instead of 96, 97 instead of 34 on wave 25),
  mob contact hurts 3 more every 10 waves (was 1), and so that does not make the last chapters a
  wall, hurt by chapter is 100/100/125/180/180 % (was 210/250 for chapters 4 and 5). Chapter 1
  from a new save (`npm run balance -- 12`): the casual bot wins 2 of 12 and loses the rest on
  waves 20–38 (median time 7:49), the skilled bot wins 6 of 12, the still bot dies on waves 10–27.
  Hard mode's horde got the same steeper base, so `HARD.hp` is halved (8000–20000 %) and
  `HARD.hurt` is 240–300 % (was 300–380). Journeys: docs/design.md "Pacing targets".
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
- **Pace from chapter 3** (ENGINE_VERSION 42, 43 for chapter 4 at 150 %; docs/design.md "Pace from chapter 3"). A hero who
  circled the horde kept his path clear and, once his kills fell behind the mobs' health, his
  levels stopped while the waves ran on. From chapter 3 a normal-mode wave waits until half its
  horde has fallen (15–22.5 s, `PACE.gate*`), and a mob kept off screen for 3 s that got no
  nearer comes back ahead of the hero, one a second (`PACE.lag*`, `outrun` in systems/horde.ts).
  To keep the bots' results, hurt by chapter is 100/100/115/150/150 % (was 125/180/180 for 3–5).
- **Guard after a pick** (ENGINE_VERSION 44). Picking a card takes the thumb off the stick, and
  the horde stood frozen right next to the hero, so the first tick after the pick could land a
  blow nobody could dodge. Closing the last offer now leaves the hero untouchable for 0.5 s
  (`HERO.pickGuard`, through `hurtCd`, never shortening a longer guard). Any guard (after a blow,
  a revive, a pick or the bell) shows as a soft 3 Hz pulse of the hero's alpha down to 55 %
  (`client/src/game/guardPulse.ts`), not a hard strobe. Bots, 12 seeds, before → after: chapter 1
  skilled 5 → 6, casual 3 → 2, still 0 → 0; chapter 3 all 0 → 0, same median waves.

### Proposal: three late-chapter kinds (not built)

Recorded 10-29 after comparing the CrazyGames horde-survival field (Ninja Tide and the like):
from chapter 6 on our chapters replay the five maps with the same mobs, only tougher, and the
one strategy that clears everything is still circling the horde (memory: the kiting player).
Three new mechanics would make the later acts read as new places and punish a long circle
without punishing standing your ground. One joins at a time from chapter 11 (11, 13, 16),
mixed into the replayed map's horde as every 8th–10th newcomer:

| Kind | Behaviour | Answers |
|---|---|---|
| Trail serpent (血迹蛇) | A fast slithering mob that leaves a hurting trail behind it for 3 s | Circling: the loop the hero runs fills with trail |
| Fuse ghost (引火鬼) | Walks at the hero; within 260 it stops, marks a circle (radius 200, 1.2 s) and bursts, hurting the hero and every mob inside | Standing in a crowd; a kill tool for the player who baits it |
| Mask dancer (傩面鬼) | Keeps 600 off; every 5 s marks a spot 200 ahead of the hero's heading (0.8 s), then blinks there | Running one way; the mark gives a step aside |

- **Engine.** New `MobKind`s and per-chapter `CHAPTER_MOBS` entries, an ENGINE_VERSION bump
  (52 when written), shipped on a Monday: weekly boards are keyed by the engine version and a
  bump mid-week splits them. The fuse ghost's burst hurting mobs is the first friendly-fire
  zone; zones today only test the hero.
- **Art.** Baked frame loops (`tools/bake_mob.py`) for both themes: the corgi set needs its own
  three (`client/themes/corgi.json`), cold palette, red eyes. Trail and fuse circle use the
  attack violet, never warm colours.
- **Proof.** `npm run balance` on chapters 11–20 with every bot style: the moving bots' win rate
  must not fall more than a few runs (10-21's flanking test cost the moving bot 20–30 % of its
  kills and was dropped, memory: kiting and play time); the `straight` and circling bots should
  lose more. Journeys (`npm run journey`) keep the day-60 clear.
- **Open.** Whether the codex gets three entries (yes, likely: it is a reason to reach act
  three) and whether hard mode brings them earlier.

## Maps (5)

Twenty chapters play these five maps in turn: chapter c plays map ((c − 1) mod 5) + 1 (`mapOf` in
`engine/chapters.ts`).

Cold palette everywhere (teal, purple, grey; red eyes); grounds must not swallow the cyan
mobs (lesson from the readability test: grass works best).

| # | Ground | Mobs | Elites | Mid-boss (20, 35) | Boss (50) |
|---|---|---|---|---|---|
| 1 | **Ruined Temple** / 荒寺: grass and broken stones | Jiangshi, the hopping vampire (chaser), fox spirit (runner), ghost wisp (swarm), ghost jar, rat tide, hungry ghost, night crow, tomb beast (implemented) | Big jiangshi (charger, implemented) | Two big jiangshi (implemented) | **Fallen Abbot** / 堕落方丈 (implemented): slam |
| 2 | **Misty Marsh** / 雾沼: reeds, shallow water (implemented: tile, props and drifting low mist) | Water ghost (emerger), toad (shooter), wisp, clam, leech, mosquito ring (implemented) | Toad king (shooter + zone, implemented) | Fallen Abbot, empowered (implemented) | **Black Carp King** / 黑鱼精 (implemented): dives, surfaces with a shockwave |
| 3 | **Snow Pass** / 雪岭: snow, pines (implemented: tile and props) | Snow wolf (runner pack), ice wraith (zone), jiangshi recolour, frost child, snowball, ice tomb (implemented) | Wolf leader (charger + howl buffs, implemented) | Black Carp, empowered (implemented) | **Bone Witch** / 白骨精 (implemented): summons skeletons (splitters) |
| 4 | **Ghost Market** / 鬼市: night street, blue lanterns (implemented: tile and props) | Paper effigy (splitter), lantern ghost (shooter), long-tongue ghost (emerger), Wuchang pair, paper umbrella, ghost peddler (implemented) | Door god statue (shielder, implemented) | Bone Witch, empowered (implemented) | **Underworld Judge** / 判官 (implemented): writes zones in lines, crosses them below half health |
| 5 | **Demon Peak** / 魔窟: dark rock, purple fire (implemented: tile and props) | Fallen monk (shielder), shadow (runner), every earlier type, drum demon, eye pillar, soul hook (implemented) | Two elites at once (implemented) | Underworld Judge, empowered (implemented) | **Inner Demon** / 心魔 (implemented): a cold-coloured copy of the hero, uses the player's own relic |

- The Inner Demon reuses the hero rig with a cold recolour, which saves a full boss rig and
  is the story beat: the last enemy is yourself.
- Elite waves (every 5th that is not a boss wave: 5/10/15/25/30/40/45) use the chapter's elites; on maps 2–4 the last before each boss wave (15, 30, 45) adds the previous map's, and map 5 brings two earlier ones at once (`ELITE_PAIRS`) (implemented).
- Art budget at launch: about 12 new mob images, 5 elites, 4 new boss rigs.

## Story (light)

A cheerful, slightly dim monk kicks a cuju ball through a land where the temple's abbot has
fallen to darkness. One line of text before each boss, one after; no cut-scenes. Tone:
funny outside, serious threat (as agreed for the art).

- **Implemented** (`client/src/ui/hud/story.ts`, lines under `story` in the string tables): the boss
  wave's banner carries the boss's line (on wave 20 of chapter 1 the monk's, facing the mute
  twins; the second mid-boss, on wave 35, has none); the mid-boss's line after rides wave 21's banner, which only starts once it fell; after
  the chapter boss the won run stands still 3.5 s on the monk's line, then the results. The
  thread: the abbot fell, the darkness leads from the marsh up the snow pass and through the
  ghost market (the judge's book names Demon Peak), and the last boss is the monk himself.
  Hard mode replays the same lines.
- **The later acts** (chapters 6–20, one act every 5, docs/design.md "Acts") push the story on
  with one set of lines an act instead of the map's (`story.a2`–`a4`), spoken by the chapter's
  own foes, plus an opening line on wave 1: in act 2 the Inner Demon's shadows possess the old
  foes at night (the night tint); in act 3 its fragments corrupt them (the affixes); in act 4 it
  calls them all back one by one (the boss rush, whose leader speaks first). Chapter 20's boss
  lines are their own (`story.finale`): the demon leads every old foe into the final battle. The
  corgi tells the same arc with Mecha-Biscuit's signal and chips.

## International players

Most CrazyGames traffic is outside China, so the theme must read without knowing it.

- **English names say what a thing does** (Mountain Palm, Endless Chain, Bone Witch); the
  Chinese names keep the references (五指山, 雷音, 白骨精). Each language gets its own good
  name rather than a literal translation.
- **Every card shows its effect in one short line with numbers** and an icon; the name is
  flavour. Nothing needs lore to be understood.
- **Teach with pictures, not text:** the tutorial is a joystick hint and visible effects;
  enemy attacks are read from telegraphs (red circles, lines), never from text.
- **Use the theme's widely known pieces:** kung-fu monk, hopping vampire, fox spirit, kicked
  ball, ghost lanterns. Lesser-known figures (judge, bone witch) are shown by their look.
- **Respectful with religion:** the comedy comes from the monk, never from the Buddha or
  sacred practice. No real scripture text, no 卍 symbol anywhere (misread in the West), no
  Buddha figure as an enemy; the villains are fallen people and demons.
- **No Chinese characters that carry meaning in the art** (signs, talismans, banners stay
  blank or use abstract marks), so art needs no localization and nobody is left out.
- **Story in one line per boss**, translated like any other string; humour is visual
  (slapstick, faces), which travels better than wordplay.
