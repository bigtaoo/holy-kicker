# Holy Kicker — enemies

Every mob, elite and boss, the late mobs of chapters 11–20 and the night bosses. Split out of
[content.md](content.md) on 2026-12-10 with the section names kept; maps and their mechanics stay
there ("Maps").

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
  (respawns included). From wave 3 every 4th newcomer is a fox runner (fallen mobs of the opening crowd come back as foxes too, `recast`); from wave 6, every 4th
  wave (not a boss wave) brings a bunched pack of 10 ghost wisps on top of the horde, up to 40.
  Wisps have 1 health, hurt for 3 and only a quarter of them leave a gem: without that cut the
  packs lifted the casual bot from level 30 to 38 at the end. The elite is now the big
  jiangshi charger: within 750 of the hero it stops and marks a lane at him (violet, 0.8 s),
  dashes 1050 along it hurting for 22, rests 0.7 s and charges again after 2.5 s; the lane is
  fixed when it aims, so a step aside dodges it. From the aim to the dash's end it has super
  armor (ENGINE_VERSION 51): hits hurt it but neither knock it back nor stun it. The fox is no longer the elite. The wisp is
  drawn in code (`client/src/game/wispSheet.ts`), the big jiangshi is the jiangshi sheet
  scaled and tinted steel blue. Bot runs: playtests.md "Enemies".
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
  draws them as its jiangshi and fox. Bot runs: playtests.md "Enemies"; standing still is meant to be punished by the crow's dive and the beast. If it is too harsh, soften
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
  Bot runs: playtests.md "Enemies". If the marsh feels a chore, shorten `MARSH.clam.shut` first.
- **In a stage of yards** the rat tide (30, three abreast), the mosquitoes (12) and the Wuchang pair come through the gates on waves 7 and 11
  (`STAGE.set`, `engine/systems/setPiece.ts`); the peddler does not come there: [yard-map-waves.md](yard-map-waves.md).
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
  (`client/src/game/marketPeakFx.ts`). Bot runs: playtests.md "Enemies". If the hook plays badly, shorten `PEAK.hook.pullTicks` first,
  or take it out of `CHAPTER_MOBS`.
- **The mid-boss twins** (`WAVES.twinHp`, `WAVES.twinDelay`, ENGINE_VERSION 15). The state
  holds a list of elites (targets number mobs, then the elites, then the boss). The mid-boss waves (20 and 35) of chapter 1
  bring two big jiangshi from opposite sides of the hero, 650 health each (the stand-in
  abbot had 1200), the second's first charge 1.5 s later; they take turns, one aims only
  while the other is not charging, so two lanes never cross the hero at once. The wave
  lasts until both fall; they share a health bar ("Twin Jiangshi" / 双煞僵尸) and the
  second is tinted slate violet; both stand a fifth bigger than a wave's elite (view only,
  `TWIN_SWELL`). Bot runs: playtests.md "Enemies".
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
  (`tools/bake_mob.py`, specs and drawings in `art/monk/mobs`). Bot runs and the first tuning: playtests.md "Enemies".
- **The toad king** (`CHAPTER_ELITES`, `TOAD_KING` in `engine/config.ts`, `stepToadKing` in
  `engine/systems/marsh.ts`, ENGINE_VERSION 17). Elites have a kind; each chapter has its
  own, and the last elite wave (40; now the last before each boss wave, 15, 30 and 45, on maps 2–4) brings the previous chapter's along (the big jiangshi on
  the marsh). The toad king (400 health) walks at 120/s to 380 from the hero and, with him
  within 800 and its 2 s cooldown done, swells for 0.8 s, then in turn spits a 5-bullet fan
  at him or marks 3 poison pools (radius 140: one on him, two within 140–300 of him) that go
  off after the usual 1.2 s warning for 12, and sits 0.6 s. Zones now carry their own
  damage and age in every run, not only the threats test. Hits push it only 30 (the big
  jiangshi 160): with the full push it was knocked out of the ball's kick range. The bot keeps 90 clear of a marked zone. It is a bigger slate-teal toad
  with a jade crown and a purple cape (`art/monk/mobs/toad_king.json`), drawn 150 tall (the big jiangshi 140). Bot runs: playtests.md "Enemies".
- **The empowered abbot** (`EMPOWERED` in `engine/config.ts`, ENGINE_VERSION 18). From
  chapter 2 on, wave 25 (now 20 and 35) brings the Fallen Abbot instead of the twins, and the wave lasts
  until it falls: 1500 health (the chapter boss 3000), 2.2 s between slams (2.5 s), and every
  slam also sends a ring of 8 bullets out from the rim of its circle (turned by the tick,
  so rings differ), to slip through between them. On screen it is tinted dusky violet, stands
  in a dark aura (`client/src/game/darkAura.ts`: a breathing violet haze behind it, a dark
  pool under its feet, wisps rising off it) and its bar reads "Fallen Abbot, Empowered" / 狂化方丈. Bot runs: playtests.md "Enemies".
- **The Black Carp King** (`CARP`, `CHAPTER_BOSSES` in `engine/config.ts`, `stepCarp` in
  `engine/systems/carp.ts`, ENGINE_VERSION 19). Bosses have a kind; chapter 2's last wave
  brings the carp. It swims after the hero at 110/s to 160 from him and every 3 s dives: for
  1.2 s it is out of reach (no kicks, no contact) and swims under him at 520/s, then locks a
  circle of radius 240 where he stands and rises under it for 1 s. Surfacing hurts him inside
  for 25 and sends a ring of 12 bullets out from the rim; it then lies winded for 1.2 s, the
  time to kick it. It comes to the hero, so it is kicked far more than the abbot the bot keeps
  away from, so it has 4000 health. On screen it is a baked
  frame loop (`art/monk/mobs/carp.json`): a fat ink-slate carp waddling upright on stubby feet,
  purple fins, barbels, red eyes and a jade crown; under water a dark shape with ripples and a
  fin, its circle in the attack violet, a splash when it dives and surfaces; the bar reads
  "Black Carp King" / 黑鱼精. `BossStage` (client) sends the boss events to the abbot's or the
  carp's view by kind. Bot runs: playtests.md "Enemies".
- **Chapter 3, the Snow Pass** (ENGINE_VERSION 22). The horde is frosted jiangshi (tinted ice
  blue) and ice wraiths (`caster`, `CASTER`): they stop at 520 and every 5–7 s, with the hero
  in reach, raise their arms for 0.6 s and mark a frost circle under him that goes off after
  the usual warning (HURT.frost 12). The wisp packs give way to wolf packs (`CHAPTER_PACKS`):
  6 fast wolves every 3rd wave from wave 3, at most 36, on top of the horde size. The elite
  is the wolf leader (`WOLF_LEADER`, 600 health): it charges down the big jiangshi's lane and,
  every other time, howls instead, sending every mob within 900 running at 160 % for 4 s
  (snow puffs at their feet, violet rings out of it). The mid-boss is the empowered Black
  Carp King (`EMPOWERED_CARP`: 2600 health, dives every 2.4 s, rings 16 bullets), tinted and
  wrapped in the dark aura. The boss is the Bone Witch (`WITCH`, systems/witch.ts): she walks
  to 240 from the hero at 160 and, every 2.6 s, raises her staff and in turn calls 3 skeletons
  up around her (at most 6 standing) or throws a 7-bullet bone fan. A skeleton splits into 2
  bone crawlers (`shard`) when it falls; skeletons and shards fall for good and lie under the
  ground until called up again, so they never grow the horde. Mob health and hurt come from the chapter's place on the ladder (`LADDER`,
  docs/design.md "Chapters (the run)"). Bot runs: playtests.md "Enemies".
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
  Chapter 4's art is the WeChat subpackage `ch4`
  (`client/public/art/ch4`, fetched by `loadChapterArt` before the run), so the main package
  stays under 4 MB (so are `art/mobs`, the baked mobs, and `art/boss_monk`, the abbot's rig, which `loadArt`
  fetches first: 3.15 MB on 2026-12-10). Bot runs: playtests.md "Enemies".
- **Chapter 5, Demon Peak** (ENGINE_VERSION 24). The horde mixes every earlier kind (walkers
  drawn as jiangshi, long-tongue and water ghosts in turn; lantern ghosts, ice wraiths, effigies,
  emergers) with shadows (`runner`, drawn dark) and fallen monks (`monk`, `MONK`,
  systems/demon.ts): a shielder mob whose gong faces its nearest hero and takes 3 relic hits from
  within 60° of him (spells always land, hits from behind land), then cracks until it falls.
  Wolf packs every 3rd wave from wave 4. The elite is the rock yaksha (`YAKSHA` in `engine/foes.ts`,
  systems/yaksha.ts, ENGINE_VERSION 66; 600 health): it keeps 380 from the hero and, within 900, heaves
  a boulder for 0.6 s and throws it at where he stands, a circle of 150 marked while it flies (16),
  which bursts into a ring of 8 shards; then it stands 1 s with empty arms. Elite waves bring it
  alone on wave 5, then with an earlier elite (`ELITE_PAIRS`: yaksha + toad king, door god +
  yaksha, yaksha + wolf leader). Before engine 66 map 5 had no elite of its own and brought two
  earlier ones at once. Art: a baked cutout rig in the `ch5` pack (`art/monk/mobs/elite/`). The mid-boss is the empowered Judge (`EMPOWERED_JUDGE`: 3000 health,
  rests 2.1 s, 1.7 s enraged). The last boss is the Inner Demon (`DEMON`, 5200 health), the
  hero's own rig recoloured cold (`tools/recolor_cold.py`): it circles him at 330 and every
  2.3 s (1.7 s below half health) in turn turns his own relic on him (the ball: 3 volleys of
  3-bullet fans; the staff: a leap onto a marked circle, then a 10-bullet ring; the fish: 2
  staggered 14-bullet rings; the beads: a 6-ring spiral; the bowl: a 9-bullet fan) or casts a
  dark spell of 3 zones on and around him. Its art is the
  subpackage `ch5` (0.34 MB; the run also loads `ch4`). Bot runs: playtests.md "Enemies".
- **Hard mode** (docs/design.md "Hard mode"): with `RunConfig.hard`, `HARD` multiplies the
  chapter's `LADDER` row (mob health 250 %, hurt 122 %, elites and bosses 130 %), and every elite
  wave brings one more of its first elite.
- **Boss arena, homing relic and the chapter ramp** (ENGINE_VERSION 26; why: history.md "Boss arena"):
  - While the mid-boss or the boss stands, a fallen mob stays down while the standing horde is
    above `WAVES.bossHordePercent` (40 %) of the wave's size; the next wave brings them back.
  - The relic locks onto the boss or an elite within `BALL.lockRange` (1100): the kick aims at
    it and the ball flies through the horde, hitting only its mark.
  - A chapter's extra mob health and hurt (`LADDER`) come in over the run (`CHAPTER_RAMP`,
    `rampChapter`): none of the extra on wave 1, 180 % of it on wave 50.
- **Mob growth** (ENGINE_VERSION 30–31; why: history.md "A harder curve" and "Pressure"): mob
  health grows with the wave's square (`HORDE.hpSquare` 85: 66 health on wave 25, 228 on wave 50),
  and mob contact hurts 3 more every 10 waves (`HURT.mobPerTenWaves`).
- **Pressure** (ENGINE_VERSION 31; the holes it closed and the bot runs: history.md "Pressure"):
  - A mob that falls, is left behind or joins the horde comes back ahead of a running hero
    (`HORDE.aheadArc`, 75 degrees either side of his heading, `respawnPoint` in
    systems/horde.ts), so running one way is not safe; the jiangshi walk at 125/s.
  - A mob's blow hurts 25 % more for every other mob within 140 of the hero, up to 4
    (`HURT.crowdPercent`, `crowdDist`, `crowdMax`), so standing in the pile costs health; Zen
    gives +25 % and the Incense Ring burns at 80 % per tick (120 % at level 5 and evolved).
  - An elite comes every 5th wave and mid-bosses on waves 20 and 35 (the story's lines go with
    the first), so something big comes every 75 s. Elites and mid-bosses grow 2 % tougher per
    wave from wave 25's health (`WAVES.foeHpPerWave`, `foeHpWave`, `waveFoeHp`): the wave 5
    elite has 60 %, the wave 45 one 140 %.
- **Pace from chapter 3** (ENGINE_VERSION 42, 43 for chapter 4 at 150 %; docs/design.md "Pace from chapter 3"). A hero who
  circled the horde kept his path clear and, once his kills fell behind the mobs' health, his
  levels stopped while the waves ran on. From chapter 3 a normal-mode wave waits until half its
  horde has fallen (15–22.5 s, `PACE.gate*`), and a mob kept off screen for 3 s that got no
  nearer comes back ahead of the hero, one a second (`PACE.lag*`, `outrun` in systems/horde.ts).
  Hurt by chapter (`LADDER.hurt`: 108/112/116 % for chapters 3–5) keeps the bots' results.
- **Guard after a pick** (ENGINE_VERSION 44). Picking a card takes the thumb off the stick, and
  the horde stood frozen right next to the hero, so the first tick after the pick could land a
  blow nobody could dodge. Closing the last offer now leaves the hero untouchable for 0.5 s
  (`HERO.pickGuard`, through `hurtCd`, never shortening a longer guard). Any guard (after a blow,
  a revive, a pick or the bell) shows as a soft 3 Hz pulse of the hero's alpha down to 55 %
  (`client/src/game/guardPulse.ts`), not a hard strobe. Bot runs: playtests.md "Enemies".

### Late mobs (chapters 11–20, ENGINE_VERSION 60)

From chapter 6 the chapters replay the five maps with the same mobs, only tougher, and the one
strategy that cleared everything was a long circle round the horde (memory: the kiting player;
10-29 proposal). Three kinds now come for a hero who **keeps running** and leave alone one who
fights where he stands (docs/design.md "Running is not a plan"; tuning in `LATE`, engine/maps.ts;
code in `systems/late.ts`).

- **Running** (`RUN`, `systems/running.ts`): each hero's own step, eased by 1/32 a tick; while
  that average keeps at least 60 % of his top speed his running clock counts up, else it is 0.
  It counts a balance bot's normal play about 1–3 % of a run past 2 s, a circling or straight
  bot 92–99 %.
- **They join on the ring** once a second while fewer than their cap stand, never in the arena
  or the sandbox. Each 20 s a hero has kept running raises every cap by one, up to three more
  (`LATE.chaseEvery`, `chaseMax`), and their blows on him by 25 % of their own, without end
  (`chaseHurt`: twice as hard after 80 s): the long circle draws more of them and ends; the
  fight never does.
- **In a stage of walled yards** they come by the gates in yards 2 to 4, their caps stay as they are, one serpent crosses
  from gate to gate, and `STAGE.chase` takes the place of `chaseHurt`: [yard-late-mobs.md](yard-late-mobs.md) (`STAGE.late`).
- While one acts (its clock `t` is not 0 and it is not resting) the horde step leaves it be
  (`still.ts lateStill`); otherwise it walks at the hero like any chaser.

| Kind | From | Cap | Behaviour |
|---|---|---|---|
| Mask dancer (傩面鬼) | 11 (2 from 14) | 1 | Seeing a hero run 2 s within 1200, marks where he will be in 0.8 s (a ring of 140) and strikes there 0.8 s later: 150 % of a mob's blow and a 40 % slow for 0.3 s (a stun does not hold the mark: the dancer still lands with its strike); rests 4 s |
| Trail serpent (血迹蛇) | 13 | 2 | With a hero running 2 s, comes up 700 ahead and 400 off his line and crosses it at 600/s for 1.3 s, a trail circle (60) every 2 ticks behind it: 0.27 s warning, 3 s, 100 % of a blow every 10 ticks; rests 6 s |
| Fuse ghost (引火鬼) | 16 | 3 | Within 400 behind a hero running 3 s it lights (1 s), then dashes at 250 % of his speed along the line to where he will be, up to 1.5 s, and blows up on him or at the end: a circle of 200, 250 % of a blow, and the mobs inside lose 60 % of a mob's health. Next to a hero who stands (within 260) it marks him 1.2 s and blows up where it stands for half of that: a kill tool for the player who baits it |

- **Hurt** goes through `hurtPlayer` like any blow (scaled by the chapter, the guard after a hit
  applies); its source is the kind (`mask`, `serpent`, `fuse` in the tally), and a fuse ghost's
  blast on the horde is the map's (`map`, "Terrain" in the build review). The death card names
  them a zone.
- **Art** (`art/monk/mobs/late/`): a baked sheet each, loaded from chapter 6 with the map
  props (`chapterNeeds` piece `late`, `Art.late`). The marks follow the telegraph rule (a red
  decal for what is coming, a cold glow for what hurts now; `game/hazardView.ts drawLateMark`):
  a marking mask dancer beats a violet ring round himself, a lit or counting fuse ghost lays a
  filling red disc of its blast, a dashing one an arrow lane to where it blows up and the disc
  there; the strike itself is a burst of rings and sparks (`game/groundFx.ts`), the serpent's
  trail a violet slick. Sounds: `soundCues.ts` (wind-up, splash, slam, boom). The corgi theme
  (frozen) keeps the jiangshi, leech and lantern sprites tinted cold violet (`cast.ts LATE_TINT`).

### Night bosses (mid-boss waves of chapters 6–20, ENGINE_VERSION 61)

Acts 2–4 replayed the old bosses, empowered, on their mid-boss waves, so from chapter 6 on there was
no new face to meet. Five bosses of the night now take most of those waves (tuning in
`engine/night.ts`; code in `systems/bell.ts`, `turtle.ts`, `ogre.ts`, `puppeteer.ts`, `golem.ts`, with shared parts
in `nightBoss.ts` and `bossHurt.ts`). Each has **one attack to read** and **a moment after it when it is
open**: its bar pulses while blows count more and goes grey with a padlock while none get through.
Every attack draws a warning on the ground first (`client/src/game/nightDecals.ts`).

| Boss | Home | Health | Its turn (in turn, every 2.4–2.8 s) | The opening |
|---|---|---|---|---|
| Soul-Eating Bell (噬魂钟) | 1 | 2600 | **Toll** (1 s warning): a ring from 200 to 1100 around it hurts (16), the horde in it too; safe right under the bell or far out. **Drop** (0.8 s): lifts and falls on where the hero stood, a circle of 220 (22) | Stuck 1.5 s after a drop: 150 % damage |
| Old Softshell (老鳖精) | 2 | 2100 | **Spin**: withdraws (0.8 s, untouchable from then on) and rolls 2 legs along lanes aimed at the hero (0.4 s aim each, 1300/s, radius 120, 20), throwing the horde aside (not a foe that holds its ground, such as a lit fuse). **Breath**: a fan of 5 slow bubbles | Lies flipped 2 s after a spin: 200 % damage |
| Snow Ogre (雪魈) | 3 | 2800 | **Ice**: 3 pillars come up 260–380 around the hero (0.5 s mark, then solid; 8 if one comes up under him; at most 6, each 18 s). **Gale** (1.4 s): a band 900 wide and 1600 long down its way to the hero hurts (18) everyone in it but those in a standing pillar's lee, and pushes the horde | Winded 1.5 s after a gale: 150 % damage |
| Shadow Puppeteer (影戏师, drawn 1.8x since engine 66 so he stands out among his puppets) | 4 | 1900 | **Play** (1 s): up to 3 puppets of himself stand up around him and all shuffle for 1 s, then each throws a fan (his 5 bullets, theirs 3 weaker ones, 4). **Leash** (0.6 s): for 4 s the hero cannot get further than 600 from him (never into a solid prop, nor out of the arena); hits on him in 3 different ticks cut it, so one area blow counts once | While a puppet stands the relic does not lock onto him (the player has to find him); a torn puppet pays no kill, gem or kick charge; the puppets tear when he falls, or when the next boss comes in before he fell |
| Stone Fiend (石魔, engine 66) | 5 | 2700 | **Quake** (0.8 s): stamps, and a crack runs from it through the hero: 8 circles of 125, 160 apart, each going off 0.1 s after the one before (18). **Rocks** (0.6 s): a fan of 7 slow rocks 15° apart | Stuck 1.6 s after a quake while the crack still runs: 150 % damage |

- **Which wave brings which** (`NIGHT_SLOTS`, [wave 20, wave 35]): every act from 2 meets all five;
  the old empowered boss keeps the other slot in acts 2 and 4. Map 5's chapters bring its own, the
  Stone Fiend (before engine 66 map 5 had none and brought one of the others).

| Chapters | Wave 20 | Wave 35 |
|---|---|---|
| 6–10 (act 2) | old | bell, softshell, ogre, puppeteer, stone fiend |
| 11–15 (act 3) | softshell, bell, softshell, ogre, puppeteer | bell, softshell, ogre, puppeteer, stone fiend |
| 16–20 (act 4) | bell, softshell, ogre, puppeteer, stone fiend | old |

- **Health** grows with the wave and the chapter like every mid-boss's (`waveFoeHp`, `LADDER`), and
  act 3's two affixes ride on them too (with the run variety elites also roll frost, mending and
  blink, and earlier: docs/run-variety.md "Elite affixes"). The horde's 40 % hold while a boss stands applies.
- **Hurt** goes through `hurtPlayer` (scaled by the chapter, the guard after a hit applies). Its
  sources are `toll`, `drop`, `shell`, `ice`, `gale` and `puppet` in the tally (the Stone Fiend's crack is a `zone`); the death card calls
  a toll, an ice pillar or a gale a zone, a drop a slam, the shell a charge and a puppet's fan a bullet.
- **Story**: each speaks one line on wave 35 (`story.night.*`); on wave 20 it speaks the act's
  mid-boss line (story.ts), even on the temple map, whose old mid-boss is mute.
- **Codex**: each is filed as a boss on its home map, after that map's boss (`meta/foes.ts`); the
  puppets are the puppeteer, not foes of their own. An old save's back-fill (`metBefore`) never
  counts a night boss as met.
- **Art**: each is a baked cutout-rig sheet like the carp's, in its home map's pack
  (`art/ch1/mobs/bell`, `ch2/mobs/softshell`, `ch3/mobs/ogre`, `ch4/mobs/puppeteer`, `ch5/mobs/golem`; drawings, specs and
  notes in `art/monk/mobs/night/`), loaded with that map's piece (`chapterArt.ts` `nightPiece`,
  `chapterNeeds.ts` names each a piece of its own) and drawn untinted facing left by
  `game/nightView.ts`; his puppets are the puppeteer's sheet, see-through lavender (`cast.ts`). The
  corgi theme has none drawn and tints the jiangshi each boss's cold colour (frozen).
- **Bot**: the balance bot reads each attack (`bot/nightSense.ts`): it walks under the bell or out
  of its ring, steps off the drop's circle and the shell's lane and gets into a pillar's lee before
  a gale; the puppeteer's bullets and puppets it takes as any bullets and mobs.
  `npm run balance -- 16 casual skilled ch=14 from=35` plays each run up to that wave's boss and
  then fights it (`bot/duel.ts`). Bot runs: playtests.md "Night bosses".

### The map bosses' act moves (ENGINE_VERSION 66)

From act 2 the map bosses each learn one new move, an act at a time (`ACTS.leap`, `geyser`,
`graves` in `engine/acts.ts`; numbers `ABBOT_LEAP`, `CARP_GEYSER`, `WITCH_GRAVES` in `engine/foes.ts`;
code in `systems/bossMoves.ts`). Each is marked on the ground before it lands (`THREATS.warn`,
drawn by `game/threatView.ts`) and has a sound of its own (`soundCues.ts`).

| Boss | From | The move |
|---|---|---|
| Fallen Abbot | act 2 | Below half health he leaps in place of every other slam (and whenever the hero is out of his slam's reach): a circle of 230 on the hero, he lands on it (22) with a ring of 10 bullets and lies winded 1 s |
| Black Carp King | act 3 | Every other attack is a geyser chase: he rears 0.6 s, then 6 geysers (circles of 150, 14) well up one after another 0.35 s apart on the spot the hero stands on; he lies winded after the last |
| Bone Witch | act 4 | Below half health she opens graves in place of calling skeletons up round her: a circle on the hero and 5 more 280 round him (110 each, 12); each grave that goes off lets a skeleton out while fewer than her most stand |

- **Boss bar**: in portrait the boss's (and an elite's) health bar sits right under the bead bar
  (`BOSS_BAR_TOP`, `hudLayout.ts` `bossTop`), clear of the wave text and the buttons, and the build
  strip that sits there fades out while it shows (`RunHud.setBarUp`); the wave banner drops below
  it (`plateY`). In landscape the bar stays under the build strip.
- **Sounds**: the night bosses and the late mobs have recorded CC0 sounds of their own
  (`art/audio/picks.json`, credited in `art/audio/SOURCES.md`).
