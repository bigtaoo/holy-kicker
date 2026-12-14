# Holy Kicker — in-run content

The run's content as built. Companion to [design.md](design.md); the bot runs behind each item are in
[playtests.md](playtests.md), how it got this way in [history.md](history.md).
Names are working names; every name ships through the string table (en / zh-CN shown).

## Combat roles

- **Relic = the weapon.** Auto-fires, prefers elites and the boss, high single-target damage.
  It is the only way to kill elites quickly, so they force the player to position.
- **Spells clear the horde.** Area damage, deals **50 %** to elites and bosses *(tune)*.
- **Stillness**: standing still for 0.5 s enters *Zen*: relic attacks charge up (+25 % damage)
  while spells keep their normal timing. Moving drops it at once: a "move to dodge, stop to
  burst" rhythm. **Implemented** (`ZEN` in `engine/config.ts`, `relicPct` in
  `engine/systems/build.ts`): an attack is charged when it starts (the ball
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

- Level-up: pick 1 of 3. Cards for full slots and maxed items stop appearing. Outside a first run
  a new passive that would evolve a held spell (or the relic) is twice as likely as any other card
  (`PAIR_DEAL`, engine 65; docs/cards.md "As built").
- **The opening.** Most new players who leave do so during their first run, most on waves 1–2,
  so the first minute is busy and safe. The first two level-ups deal only attack spells
  (`OPENING_DEAL`: cymbals, bolt, palm, incense, talisman, bomb, knives, and from engine 65 lions and
  lanterns, not on a first run; for the fat monk also his
  Golden Bell, "Monks"), so the first picks show on screen. The first level costs 5 experience,
  the next ones at least 10 (`LEVELING.least`), about one card every 8 s in the first minute. Chapter 1 opens with a horde of 50
  (`WAVES.openingHorde`, the usual size from wave 14 on), the first wave's mobs starting 560–1200
  from the hero, partly in view; while the opening horde is bigger than the wave's own, only that
  share of the kills leaves a gem (`gemPercent`), so the crowd is as strong in all as the wave's
  own horde and each mob is just frailer. While the opening horde is on the field (waves 1–13) a
  mob that falls comes back just off a phone's screen (`WAVES.openingBack`: 600 to the side, 1020
  up or down, plus up to 200) rather than on the far ring 900–1400 out, recast as the wave's
  newcomer, so fox runners show from wave 3 ("Enemies"). How the opening got here and its bot
  runs: history.md "The opening".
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
  keep `cardScore`. The fixed seed is 146 (`BALANCE.firstRun.seed`): on it the casual bot evolves on wave 6
  and never drops below 59 % health. A new player who follows the hint should feel safe and
  usually clears chapter 1 on the first run (decided 2026-10-25); the challenge starts from
  chapter 2. A player who ignores the hint still mostly loses. The seed search and the bots
  before and after: playtests.md "First run".
  Since 2026-11-18 the first run stops at wave 20 (docs/retention.md "A shorter first run"), so
  the seed only has to carry it to the first mid-boss; the bot numbers in playtests.md are for 50 waves.
- About 30 level-ups plus 5 shrines per full run, against 45 picks to max everything, so
  not everything can be maxed and choices matter.
- **Evolution:** spell at level 5 + its paired passive (any level) → the next level-up offers
  the evolved form as a gold card. **Awakening** works the same way for the relic.
- First evolution of each pair is recorded in the Codex.
- Portrait readability: few, large slots. The HUD shows 10 icons at most (9 until engine 68 gave each monk
  his own card on a badge of its own).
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
  (open after chapter 2) shows all of them (19: 14 spells and 5 relics; 16 before engine 65), the found ones by name and the rest as "???";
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

### Card actions

Engine 59 (`engine/systems/cardActions.ts`, balance.json `cards`, `RunConfig.cards`). A level-up
hand offers three actions under its cards (`client/src/ui/hud/cardActs.ts`, `cardActionRow.ts`),
each counted per run:

| Action | Per run | What it does |
|---|---|---|
| Reroll | 2 free (`rerolls`), then 2 more for a rewarded ad each (`adRerolls`) | deals the hand again from the usual draw |
| Ban | 2 (`bans`) | a mode: the next spell or passive card tapped leaves the run (`Player.banned`, never dealt again) and another from the pool takes its place; the relic, an evolution and a shrine card cannot be banned |
| Skip | 3 (`skips`) | passes on the hand and heals 10 % of max health (`skipHealPercent`) |

- **None** on a first run (`RunConfig.firstRun`), on a first run's hand-picked card (`Player.hand`)
  or on a shrine's hand: those steer a new player or are a gift.
- They are player commands (`PlayerCommand.reroll` / `ban` / `skip`), so they are in every
  replay and the server's re-simulation (`server/src/resim.ts`) plays them; a rerolled hand draws
  from the run's card stream, so it stays deterministic.
- The ad reroll shows only once the free rerolls are spent, while the host says a rewarded ad can
  play: never offline (no `net.online`) and never on an ad-free host or after the ad-free purchase
  (`runFlow.ts` passes no ad then). The ad's placement is `reroll`.
- The event `cards` (`action`, `ad`, `id`) drives the sounds (`soundCues.ts`); run_end reports
  `rerolls`, `adRerolls`, `bans` and `skips` (`client/src/net/leaveProps.ts`).
- **The bot** (`engine/bot/cardHabit.ts`) uses them plainly and without chance: it bans a new
  passive that pairs with nothing it carries, rerolls a hand of passives only, and skips a hand
  of nothing but such passives once its rerolls are gone; it never watches an ad. Bot runs, 12
  seeds each, engine 58 against 59 (2026-12-07): chapter 1 skilled 8 → 9 wins, casual 3 → 4;
  chapters 2–20 none won before or after; median waves reached, skilled / casual: ch 2 30 → 29 /
  27 → 21, ch 3 28 → 22 / 20 → 18, ch 4 26 → 23 / 18 → 20. The bot's habit wins a little in
  chapter 1 and sometimes costs waves later (a ban or reroll throws away a hand the plain pick
  did better with); a player choosing for themself should do no worse. With the actions off,
  engine 59 plays every seed as 58 did.

### Build tally

Engine 59 (`engine/tally.ts`). Every point of health a hit takes off a mob, an elite or the boss,
and every foe felled, is credited to one source of the hitter's build: the relic, each of the 11
spells, the monk (`monk`, unused since engine 62 dropped Belly Bounce; kept so the order holds), the Holy Kick (`kick`, every monk's) and the rest (`other`: shrine
blasts, thorns and the like), in the fixed order `SOURCES`. A system says whose hits come next
(`credit`) before it deals them, and `combat.ts` books them in `Player.dealt` and `Player.kills`
(integers, hashed with the state). Only health actually taken counts: a blow past a mob's last
point adds nothing, so an evolved spell's overkill does not inflate its share.

- **The build page** (`client/src/ui/hud/buildReview.ts` for the numbers, `buildPage.ts` for the
  drawing): a row per source, most damage first, with the icon, the name (the evolved name once
  evolved) over its level or "Evolved", its share of all the damage in whole percent over a bar
  (the shares add up to 100), and the foes it felled; the passives with their levels under the
  rows. The relic and every spell held always have a row; the belly, the kick and the rest only
  once they dealt or felled something.
- **Pause panel** (`hudPause.ts`, `pauseBuild.ts`): two pill tabs, Pause and Build; the Build
  tab shows the page as the run stands, with Resume under it. Reopening the panel shows Pause.
- **Results** (`ResultsScreen.ts`): the card has two tabs, Summary and Build, sitting on its top
  edge so they add no height and the summary keeps the size it had (a switch skips the reveal).
  In landscape the Build tab sets the header and the passives beside the damage rows. Not on the
  intro results, nor on challenge or arena results, which have their own screens.
- **run_end** carries `dealt` (each source's share in percent) and `felled` (each source's
  kills) as one short line each, most first, e.g. `palm62,relic30,bolt8` (`tallyLine` in
  `leaveProps.ts`, at most 64 characters).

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
- **Wooden fish implemented** (`FISH_LEVELS`, `FISH_AWAKENED`, `FISH` in `engine/content.ts`,
  `engine/systems/fish.ts`): the hero taps when a target is within 90 % of the reach; a ring
  grows from where he stood at 1500 units/s to its reach (360 → 460, awakened 520) and hits each
  enemy it passes once at 150 → 280 %, the elite and the boss at full relic damage, with no
  knockback. The Stunning Bell (with Alms Rice) makes every 4th ring stun the mobs and the elite
  it passes for 1 s (they stand frozen; the boss is not stunned). A mob it kills respawns
  unstunned, so the stun matters on the tougher late waves and the elite.
- **Prayer beads implemented** (`BEADS_LEVELS`, `BEADS_AWAKENED`, `BEADS` in `engine/content.ts`,
  `engine/systems/beads.ts`): 3 → 6 beads circle the hero at 150 (one turn every 1.6 → 1.2 s)
  and hit each enemy a bead touches (within 85 of it) once per pass, at 70 → 120 %, the elite and
  the boss at full relic damage, with no knockback. The ring covers 65–235 from the hero, where
  the horde (70), the boss (150) and the elite (220) stop, so the hero never swings: he only has
  to stand close. 108 Beads (with Calm Mind) adds a second ring of 6: the inner one at 115, the
  outer at 250 turning the other way (gold beads), reaching 335.
- **Alms bowl implemented** (`BOWL_LEVELS`, `BOWL_AWAKENED`, `BOWL` in `engine/content.ts`,
  `engine/systems/bowl.ts`): thrown at a target within its reach (the boss and the elite first),
  the bowl flies the reach (480 → 600, awakened 640) at 1400 units/s and comes back to the hero,
  hitting each enemy within 80 of it once each way at 150 → 280 %, the elite and the boss at full
  relic damage, with no knockback. On the way out it drags up to 3 → 6 mobs it hit and leaves
  them at the far end, clearing room. One bowl is in the air at a time: the next throw waits for
  the catch and the cooldown (1 → 0.85 s). The Bottomless Bowl (with Karma) swallows up to 8 mobs
  a throw instead: they go down without a gem and their experience goes straight to the hero.
- **Forms** (`engine/forms.ts`, docs/mastery.md Part 2, engine 58): each relic has two forms opened
  by its mastery (50 and 150 waves cleared with it), sidegrades picked in the lobby and sent as
  `RunConfig.form`: ball Skimming Kick / Heavy Kick, staff Whirl / Thrust, wooden fish Quick
  Taps / Great Bell, beads Wide Ring / Flung Bead, bowl Twin Bowls / Spinning Bowl. A form is the
  relic's level table with a few numbers changed plus at most one behaviour flag; the awakening
  applies on top, and where they clash the form wins (an awakened Thrust still jabs).
- The staff, the wooden fish and the beads reach the elite and the boss only when the player
  closes in; the ball and the bowl fight from range. Each relic's balance runs: playtests.md "Relics".

## Monks (3)

The monk is who plays the run; the relic is what he fights with, and any monk takes any relic.
Chosen and bought in the lobby's monk panel (the avatar at the top left, `client/src/ui/panels/monkPanel.ts`).
The kicker is free; the others are bought once with jade (`balance.json` "monks"), which gives
jade a long-term sink, once their chapter is cleared (novice 5, fat monk 10; `unlocks.monks`). A red dot on the avatar says one is affordable.

| Monk | Price | Stats (`MONK_STATS`) | His Holy Kick (engine 62–64, `MONK_KICK` in `engine/kick.ts`, `systems/kickMoves.ts`) | Lean (`MONK_LEAN`) |
|---|---|---|---|---|
| Kicker Monk 蹴鞠僧 | free | crit chance +10 %, heals 0.5 % of his health a second (engine 64), health +15 % (engine 68) | **Clean Strike** 正踢: a crit kill fills 2 of the charge (any other kill 1); the kick is the line kick, and it can crit; with a boss up the kicked body flies at the boss; he stands untouchable 2 s after it (engine 64) | Wrath, Thunder Fire, Wisdom Eye, the relic |
| Fat Monk 胖和尚 | 500 jade | health +20 % (+50 % until engine 68), speed −15 % | **Belly Bump** 肚撞: a kill within 320 of him fills 2; his kick throws every mob within 360 (the 12 nearest) straight out from him, 700 far, each through 4 mobs, as kicked bodies; he stands untouchable 2 s after it (engine 64) | Golden Bell, Buddha Palm, Iron Head, Halo Beam, Lion's Roar |
| Little Novice 小沙弥 | 300 jade | speed +20 %, XP +15 % (health −20 % until engine 64) | **Flying Kick** 飞踢: every 150 of ground he runs fills 1; his kick flies *him* 900 along the aim in 0.4 s, untouchable (1.5 s more after, engine 64: he lands in the horde), each mob within 110 of his path takes twice the kick's damage (engine 63) and is pushed 240 aside; an elite or the boss stops him (big damage, stun) | Arhat Legs, Lotus Steps, Incense Ring, Alms Rice |

- The kick is the same button for all (Space, X, a quick tap; `KICK.full` 40, one point a kill);
  the monk changes what fills it and what it does. Belly Bounce and Light Feet were dropped for it
  (2026-12-08): they hardly fired (a fat monk bot took 4–27 blows a run). The lean is the cards
  each kick feeds or keeps alive: the bot adds `MONK_WANT` (12) to them, a tilt within its 0–24
  noise, so the card hint points a player at them too, and the monk panel shows them under his
  kick line. Each card sits in one lean only (the relic and the sutras aside), so the three builds
  differ; the numbers behind the lists are in kick.md "Engine 62 bot numbers".
  The first two level-ups deal from the opening spells (`OPENING_DEAL`) and the monk's lean spells
  outside the sutras, which adds the fat monk's Golden Bell (engine 63; `openingSpells` in
  `systems/build.ts`).

- **His own card** (engine 68, docs/monk-personality.md): each monk draws one passive the others never
  see (`MONK_CARD` in `engine/monkCards.ts`), first in his lean: the kicker's **One-Inch Strike** 寸劲
  (`inch`: his crits deal ×3.3 at level 1, +0.3 a level), the fat monk's **Heavy Stomp** 千斤坠 (`stomp`:
  every 1.5 s, 30 % of a hit a level to everything within 260 of him, shoved 120 out), the novice's
  **Swift Wind** 疾风 (`wind`: while he moves, his hits deal 8 % more a level, and a blow leaves him untouchable 10 % longer a level). Not on a first run (`NEW_CARDS`). It takes
  none of the four passive slots: the build strip shows it on a tenth badge of its own. The card says "… only", the Codex names his monk, and his row on monk select shows it.
- The monk's stats join the gear's and training's at the bottom of the stat stack (`monkBonus`),
  so a monk with −15 % speed and +15 % speed from gear has none left over.
- A side step, a little ahead of the free kicker (balance runs: playtests.md "Monks").
- Art (`art/monk/monks/README.md`): both are edit_image redraws of the hero's A-pose, split on
  the hero's bones so they play his clips; the novice is drawn at 88 % of the hero's height.
  Their rigs are the `monks` art pack (a WeChat subpackage), fetched before the first run as him.

## Spells (11) and evolutions

Engine 65 (G1) adds three spells, three passives and tags with synergies: [cards.md](cards.md)
holds them (this section and "Passives" describe the engine-64 cards).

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
  and set off a seed they cross, so a field of seeds goes off in a chain.
- **Halo Beam**: always turning (one turn per 1.6 s down to 1.1 s, faster with Calm Mind), hits
  each target once per sweep; on the move the beam is 70 % as long, so it rewards standing.
  The beam deals half, and every beam's tip shoots a thin needle of light every
  0.12 s (every 0.24 s with more than one beam) that flies on to 1.8 times its length at 60 %,
  hitting each foe once: the spell reads as a sprinkler instead of a lone stick.
  Darts are small and see-through and the volley's
  ricochet sparks are the first effects culled on a busy screen.
- **Lion's Roar** aims at the nearest enemy rather than the move direction: the player mostly
  walks away from the horde, so a roar ahead hit nothing. The 120° cone pushes the mobs it does
  not fell back by 220.
- **Focus**: there is no knockback on the hero, so its second half is guard: the untouchable
  time after a hit +20 % per level, next to spell duration +10 % (prints, cymbal flights,
  incense rings, lotus seeds).
- Balance runs with and without the sutras: playtests.md "Spells".

## Passives (8)

| Passive | en / zh-CN | Per level *(tune)* |
|---|---|---|
| Calm Mind | Calm Mind / 禅心 | Spell cooldown −8 % |
| Iron Head | Iron Head / 铁头功 | Max health +15 % |
| Arhat Legs | Arhat Legs / 罗汉腿 | Move speed +8 % |
| Wisdom Eye | Wisdom Eye / 慧眼 | Area +10 % |
| Alms Rice | Alms Rice / 斋饭 | Regenerate 0.4 % health per second |
| Wrath | Wrath / 怒目 | Crit chance +7 % |
| Focus | Focus / 定力 | Duration +10 %, guard after a hit +20 % (implemented) |
| Karma | Karma / 善缘 | XP +12 %, pickup radius +20 % |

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

## Wayside sites and curse steles (engine 67)

Between the shrines, a chapter run past the first meets wayside sites (a wandering merchant, a blood
altar, a trial bell) and, from chapter 2, curse steles that trade a harder run for copper. Their cards
(`'wayside'` and `'curse'`) are dealt like a shrine's: no reroll, ban or skip. In
[run-variety.md](run-variety.md).

## Enemies

In [enemies.md](enemies.md): mobs, elites, bosses, "Late mobs" and "Night bosses".

## Maps (5)

Twenty chapters play these five maps in turn: chapter c plays map ((c − 1) mod 5) + 1 (`mapOf` in
`engine/chapters.ts`).

Cold palette everywhere (teal, purple, grey; red eyes); grounds must not swallow the cyan
mobs (lesson from the readability test: grass works best).

| # | Ground | Mobs | Elites | Mid-boss (20, 35) | Boss (50) |
|---|---|---|---|---|---|
| 1 | **Ruined Temple** / 荒寺: cold grey moss and the temple's ruins: roof tiles, a stone lantern, steps, a fallen bell | Jiangshi, the hopping vampire (chaser), fox spirit (runner), ghost wisp (swarm), ghost jar, rat tide, hungry ghost, night crow, tomb beast (implemented) | Big jiangshi (charger, implemented) | Two big jiangshi (implemented) | **Fallen Abbot** / 堕落方丈 (implemented): slam |
| 2 | **Misty Marsh** / 雾沼: reeds, shallow water, a stilt shrine (implemented: tile, props and drifting low mist) | Water ghost (emerger), toad (shooter), wisp, clam, leech, mosquito ring (implemented) | Toad king (shooter + zone, implemented) | Fallen Abbot, empowered (implemented) | **Black Carp King** / 黑鱼精 (implemented): dives, surfaces with a shockwave |
| 3 | **Snow Pass** / 雪岭: snow, pines, a mountain gate (implemented: tile and props) | Snow wolf (runner pack), ice wraith (zone), jiangshi recolour, frost child, snowball, ice tomb (implemented) | Wolf leader (charger + howl buffs, implemented) | Black Carp, empowered (implemented) | **Bone Witch** / 白骨精 (implemented): summons skeletons (splitters) |
| 4 | **Ghost Market** / 鬼市: night street, blue lanterns, an effigy stall (implemented: tile and props) | Paper effigy (splitter), lantern ghost (shooter), long-tongue ghost (emerger), Wuchang pair, paper umbrella, ghost peddler (implemented) | Door god statue (shielder, implemented) | Bone Witch, empowered (implemented) | **Underworld Judge** / 判官 (implemented): writes zones in lines, crosses them below half health |
| 5 | **Demon Peak** / 魔窟: dark rock, purple fire, a broken pagoda in ghost fire (implemented: tile and props) | Fallen monk (shielder), shadow (runner), every earlier type, drum demon, eye pillar, soul hook (implemented) | Two elites at once (implemented) | Underworld Judge, empowered (implemented) | **Inner Demon** / 心魔 (implemented): a cold-coloured copy of the hero, uses the player's own relic |

- The Inner Demon reuses the hero rig with a cold recolour, which saves a full boss rig and
  is the story beat: the last enemy is yourself.
- Elite waves (every 5th that is not a boss wave: 5/10/15/25/30/40/45) use the chapter's elites; on maps 2–4 the last before each boss wave (15, 30, 45) adds the previous map's, and map 5 brings two earlier ones at once (`ELITE_PAIRS`) (implemented).
- Art budget at launch: about 12 new mob images, 5 elites, 4 new boss rigs.

### Map mechanics (act 2 on, ENGINE_VERSION 60)

Each map has a mechanic of its own from chapter 6, never in the arena (`MAP_RULES`, engine/maps.ts;
`systems/props.ts`, `systems/hazards.ts`). Hazards warn as a ring, then strike; props are things
on the field, not foes (no aim, spell or kill count touches them): a hero touching one for 6 ticks
breaks it, and so does a hazard that hurts mobs. Props keep 450–1000 from the hero and come back
there once 1600 behind.

| Map | Mechanic | What it asks |
|---|---|---|
| 1 Ruined Temple | **Incense altar**: on wave 3 and every 5th after, a ring of 260 lights 500 from the hero; standing in it 8 s (it burns back down outside) before 30 s run out pays the copper of 3 waves (`balance.json altarWaves`) | Hold a spot for a reward |
| 2 Misty Marsh | **Gas bubbles**: one every 6 s, at most 4; kicked, gas of 220 round after 0.5 s for 3 s, every 10 ticks 30 % of a blow to heroes and 15 % of a mob's health to the horde | Kick it among the horde, then step out |
| 3 Snow Pass | **Ice pillars**: 5 solid pillars (heroes and mobs walk round them); broken, every mob within 250 freezes 2 s | A wall to fight behind, a freeze to spend |
| 4 Ghost Market | **Ghost soldiers**: on wave 2 and every 5th after, a column 240 wide and 2600 long marches through the hero's spot one of four ways after a 1.5 s warning: 200 % of a blow every 5 ticks, and the horde inside falls (10× a mob's health) | Step aside, let it mow the horde |
| 5 Demon Peak | **Ghost-fire vents**: 5 vents round the hero erupt every 4 s, staggered, each a circle of 150 after 1 s: 150 % of a blow, half a mob's health; a new vent's first eruption is at least 2 s off (no glow before it), and a vent left behind stays over its eruption until it has died down | Read the beat |

- The balance bot (`bot/groundSense.ts`) reads warning and striking hazards, a lit fuse
  ghost's dash and a crossing serpent's way as danger; a calm seeking bot steps into a lit altar
  near it and breaks props within 300. Circling bots ignore props and altars.
- Bot runs: playtests.md "Late mobs and map mechanics".
- **Look** (`art/monk/ground/late/`, one sheet `art/ch1/ground/late`): `game/groundView.ts` owns
  one floor Graphics under the horde and splits the drawing: `propView.ts` the props as sprites
  (an altar burning, bubbles and pillars shrinking as a kick wears them, a vent flat on the
  ground that glows teal through its beat, the ghost soldiers standing faint through the warning,
  then marching solid in two ranks), `hazardView.ts` the decals (a red disc filling as a timer
  for every ring, a red arrow lane for the soldiers' column; stripes in the colour-blind mode),
  the gas cloud with its pulse and the altar's gold ring and progress arc (the only warm thing:
  it is the hero's reward), `groundFx.ts` the one-tick strikes and breaks. No full-screen effect.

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
  corgi tells the same arc with Mecha-Biscuit's signal and chips. A night boss (engine 61, "Night
  bosses" above) speaks the act's mid-boss line on wave 20 and a line of its own on wave 35
  (`story.night.*`).

## International players

Most of the game's players (the web portals, Playgama, the App Store) are outside China, so the
theme must read without knowing it.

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
