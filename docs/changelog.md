# Holy Kicker — changelog

Built from the git history, newest first, one section per engine version. Dates are commit dates
(when a version became the newest in the repository), not the day each host received it; web
builds follow a green push to `main`, while Playgama uploads and iOS hot updates go out by hand
and are only named here when a commit records them. `docs/history.md` keeps the reasoning and
the balance numbers behind many of these changes.

**What an engine version is.** `ENGINE_VERSION` (`engine/Engine.ts`) numbers the rules of the
deterministic 30 Hz simulation. Replays and problem reports are a seed, a config and a command
list, and a replay only plays back on the version it was recorded with (`engine/replay.ts`); a
rules change changes the golden hash in `Engine.test.ts`, so the version is bumped on purpose
(`engine/README.md`). It is therefore the compatibility boundary for replays and leaderboards:
challenge boards are keyed by challenge and engine version, published replays are listed only to
clients of the same version, and the server carries the last three older engines to re-simulate
runs from clients that have not updated yet (`server/README.md` "Older engines").
**Engine changes ship on Mondays** by convention, with the new weekly challenge, so a week
normally has one board; an urgent mid-week engine fix starts a second board for the rest of the
week (`docs/live-ops.md` "Challenge records and engine versions"). The rule matters since the
challenges (engine 39); before that the number moved several times a day during development.
Version 33 was never used (`13a30ac` went from 32 to 34).

## Engine 68 — 2026-12-14 (ships in the big update aimed at Monday 2026-12-14)

Monk personality (G4; docs/monk-personality.md): each monk has one passive only he is dealt, built to feed
his own kick. A first run is never dealt one; it changes only by the stats below.

- **Gameplay**
  - **One-Inch Strike** 寸劲 (kicker, `inch`, stat `critHit`): a crit deals ×3 plus 30 % of a hit a level
    (×3.3 to ×4.5). **Heavy Stomp** 千斤坠 (fat monk, `stomp`; `STOMP` in `engine/monkCards.ts`): every
    1.5 s every mob near him takes 30 % of a hit a level and is shoved out; elites and the boss take it too.
    **Swift Wind** 疾风 (novice, `wind`, stats `stride` and `guard`): while he moves his hits deal 8 % more
    a level (a multiplier after the attack stat) and a blow leaves him untouchable 10 % longer a level.
  - Only its monk is dealt it (`MONK_CARD`), in the pool, the opening deal and wayside sites; it is in his
    `MONK_LEAN`. It takes none of the four passive slots and is still dealt once they are full.
  - `MONK_STATS`: the fat monk's health +50 % → +20 %; the kicker gains health +15 %.
- **View**: the card's "Kicker Monk only" note in the quieter ink; the Codex names a monk card's monk in its
  tag's detail; the monk panel's "Own card" line with the card's icon, and the lean row starts with it; the
  HUD build strip's tenth badge, faint with the card's icon until he has it; three new icons (sticker style,
  `art/monk/icons/`). Text in all 15 languages, both themes. The Monks panel's layout findings are gone
  (`build/layout-baseline.json` 24 lines shorter).
- **Bot numbers** (wins of 96, casual / skilled, kicker · fat · novice, seeds 1–96, `variety` on):

  | chapter | engine 67 | engine 68 |
  | --- | --- | --- |
  | 1 | 96/96 · 94/94 · 91/94 | 96/96 · 90/91 · 85/95 |
  | 3 | 16/26 · 6/9 · 7/17 | 20/26 · 6/7 · 3/21 |
  | 5 | 1/2 · 10/13 · 2/15 | 0/3 · 6/10 · 3/9 |
  | 8 | 0/0 · 4/3 · 6/14 | 0/0 · 0/2 · 1/11 |
  | 12 | 2/6 · 5/10 · 1/2 | 2/11 · 3/9 · 0/0 |
  | 16 | 17/27 · 38/37 · 18/45 | 21/30 · 33/42 · 22/40 |
  | 20 | 1/1 · 3/3 · 8/20 | 0/2 · 1/2 · 8/8 |

  Summed wins 960 on engine 67, 915 on engine 68 (−4.7 %; casual 426 → 400, skilled 534 → 515; per monk
  kicker 291 → 307, fat 329 → 302, novice 340 → 306); the largest rise in a cell is +5 (the kicker's
  skilled chapter 12, 6 → 11). On the way: the first numbers (strike 40, stomp 35, wind 10 + guard 25,
  the fat monk +35 % health) summed 941 but rose the kicker's casual chapter 3 by 7 and the novice's
  casual chapter 16 by 8; the wind's guard at 20 % with the kicker's health still rose that chapter 16
  by 12, and 10 % passed. The novice's chapter 12 stays at 0 (docs/monk-personality.md "Balance").

  Journeys (`build/journey.mjs`, seeds 1–5, 90 days), median day of the chapter 20 clear, casual /
  skilled: kicker 64/42 → 53/33 (engine 68: 52 53 53 56 56; 28 33 33 43 44), fat monk 39/30 → 42/32
  (36 42 42 43 49; 28 31 32 33 37), novice 47/25 → 40/23 (32 40 40 42 48; 21 23 23 24 27). The spread
  between the monks shrinks from 25 to 13 days casual and from 17 to 10 skilled.
- **Engine and tools**
  - `engine/monkCards.ts` (`MONK_CARD`, `STOMP`, `passiveSlots`), `systems/stomp.ts` (after the spells);
    the stomp's damage books to the build tally's `monk` row.
  - The bot's card habit never bans its monk's own card (docs/cards.md).
  - Engine 67 is frozen into `server/fixtures/engines/` (the last three older engines: 65–67); the golden
    hashes are recorded anew. 65, 66 and 67 play every frozen run alike (66's act moves start in act 2,
    67's variety is off on them), so `oldEngines.test.ts` takes the current engine as the neighbour that
    must play a run differently.
- **On the web since, the engine unchanged** (2026-12-21 to 2026-12-22)
  - **First run**: it starts at the player's own input. A mouse moved over the game is enough on a desktop
    (`953bce99`); on Playgama a phone waits for the first finger (`bf525e77`) and a desktop for the mouse, a
    click, a key or a pad (`a8fd2e6f`), so no run plays on behind the consent dialog, and a portal's pause no longer
    covers the held run (`007d650f`). Its code loads beside the art (`f2b38f33`).
  - **Controls**: an unhurried click, or one made while steering, kicks too (`f4712fd4`); a run played by the
    keys pauses when the window loses the focus (`e774abe7`).
  - **Sound**: hits share one beat and spells another (`a2c6ecee`); the bomb is a dry thump and its bomblets
    short knocks, with no noise tail (`fede27e0`; docs/art-direction.md "Sound").
  - **Layout**: the banners, the story line, the kick's count and the death's cause keep clear of the monk
    and the HUD, and the goal line says when a chest is due after this wave (`318227af`); the card chips, the
    lobby's arrow, the results tabs and the gear tab's merge line keep clear of their neighbours (`b3e947ca`).
  - **Telemetry**: the run's beat, the leave and the boot steps go to Playgama's (`9755ef7e`; docs/events.md).

## Engine 67 — 2026-12-12 (ships in the big update aimed at Monday 2026-12-14)

Every run is different (G3; docs/run-variety.md). Only chapter runs past the first carry it
(`RunConfig.variety`): never a first run, a challenge, the season trial, the arena or the sandbox, which
play and hash exactly as engine 66.

- **Gameplay**
  - **Wayside sites** on waves 23 and 38, two different kinds of three a run (`VARIETY` in
    `engine/variety.ts`): the wandering merchant sells two of healing tea (50 % health), kick wine
    (the Holy Kick's charge full) and a spare reroll for 2–3 waves of the run's copper; the blood altar
    takes 50 % of the current health for a level's pick; the trial bell sets *fell 40 foes in 20 s* or
    *take no blow for 15 s*, paying 3 waves of copper. Standing 0.8 s in a site's ring opens it; it
    waits 35 s; never on an elite, boss or shrine wave, and the bell's trial waits while a boss stands.
  - **Curse steles** on waves 12 and 32 from chapter 2: two of six curses (iron flesh, sharp fangs,
    swarm, restless dead, withering, marked) held to the run's end, each paying half a wave's copper for
    every wave cleared after it (`curseWavePercent`, capped at `curseCapPercent` 60 % of the waves' copper;
    docs/economy.md "Run variety").
  - **Elite affixes** from chapter 3 (60 % one in chapters 3–5, always one in act 2; from act 3 the
    act's own one as before and 50 % one more), and three new affixes: **frost** (the hero walks at
    75 % near it), **mending** (regains health once left alone 2 s), **blink** (marks a circle by a far
    hero and appears there 0.9 s later).
- **View and sound**: warm code-drawn site stickers over a gold ring that fills while the hero stands
  in it, an arrow at the screen's edge to a site off screen; wayside and curse cards (rose and night
  indigo ribbons, a ware's price, a curse's pay); the trial's bar and the held curses' seals in the HUD;
  the frost ring and the blink's circle; the results' *Wayside* and *Curses* copper lines; cues on a
  site rising, opening and settling and on a blink. Text in all 15 languages, both themes.
- **Bot numbers** (wins of 96, casual / skilled, kicker · fat · novice, seeds 1–96, engine 67 with
  `variety` on, the same gear as engine 66's table):

  | chapter | engine 66 | engine 67 |
  | --- | --- | --- |
  | 1 | 96/96 · 93/94 · 89/94 | 96/96 · 94/94 · 91/94 |
  | 3 | 13/24 · 4/9 · 5/18 | 16/26 · 6/9 · 7/17 |
  | 5 | 2/3 · 9/12 · 2/15 | 1/2 · 10/13 · 2/15 |
  | 8 | 0/1 · 3/5 · 4/16 | 0/0 · 4/3 · 6/14 |
  | 12 | 1/3 · 9/11 · 2/1 | 2/6 · 5/10 · 1/2 |
  | 16 | 16/31 · 34/44 · 23/45 | 17/27 · 38/37 · 18/45 |
  | 20 | 1/2 · 3/2 · 7/21 | 1/1 · 3/3 · 8/20 |

  Summed wins 963 on engine 66, 960 on engine 67 (−0.3 %; casual 416 → 426, skilled 547 → 534); the
  largest rise in a cell is +4. The gate: the sum may rise at most 1.5 % and no cell more than 5 on 96
  seeds. It first stood at 48 seeds with no rise and no cell over +3, but at 48 seeds a sum carries
  about ±5 wins of noise (variants that gave strictly less came out above ones that gave more), so the
  gate was judging the draw; seeds 49–96 were added and the rise gated as a share. On the way: the first
  build rose 485 → 540 on 48 seeds (the merchant's sutra page and the won trial's pick were cut); with
  the affix chances raised and the altar at 50 %, three sites (waves 8, 23, 38) still rose 3.3 % on 96
  seeds (963 → 995), and dropping the earliest, whose pick compounds longest, passed. The skilled bot
  takes a curse (marked, restless dead, then swarm, over 70 % health), which costs it about 7 wins in
  all; the casual bot walks past.

  Kicker journeys (`build/journey.mjs`, seeds 1–5, 90 days, `novariety` for engine 66): median day of
  the chapter 20 clear, casual 64 on both engines (engine 67: 51 56 64 70 73), skilled 41 → 42 (39 42 42 46 56).
- **Engine and tools**
  - `engine/variety.ts` (the `VARIETY` table, `varietyOn`), `systems/variety.ts` (sites, the bell's
    trial, the stele), `systems/curses.ts`, `systems/affixMoves.ts` (frost, mending, blink),
    `bot/siteSense.ts` (the bot walks to, buys at and dares sites); `AFFIXES` gains three at the end so
    the old four keep their bits, and a run without `variety` rolls from those four as before.
  - `run_end` carries `sites`, `opened`, `curses`, `affixes`, which the server's run rules accept
    (docs/events.md).
  - The old golden runs keep their hashes; one more golden plays with `variety` on. `build/balance.mjs`
    takes `variety`, `build/journey.mjs` `novariety` (a journey plays as the game does, with it).
  - Engine 66 is frozen for the server's old engines with its recorded replays
    (`server/fixtures/engines/e66.mjs`).

## Engine 66 — 2026-12-11 (ships in the big update aimed at Monday 2026-12-14)

Boss variety (G2; docs/enemies.md "The map bosses' act moves", "Night bosses", "Chapter 5").

- **Gameplay**
  - The map bosses learn a move an act from act 2, each marked on the ground before it lands
    (`ACTS.leap`, `geyser`, `graves`; `ABBOT_LEAP`, `CARP_GEYSER`, `WITCH_GRAVES` in `engine/foes.ts`):
    the Fallen Abbot below half health leaps onto a circle on the hero (a ring of 10 bullets as he
    lands, then winded 1 s) in place of every other slam; the Black Carp King's every other attack
    from act 3 is a chase of 6 geysers welling up where the hero stands; the Bone Witch below half
    health in act 4 opens 5 graves on and round the hero, each letting a skeleton out.
  - Map 5 has its own elite, the rock yaksha (`YAKSHA`, 600 health): it throws a boulder at the
    hero's spot, marked while it flies, which bursts into 8 shards. It comes alone on the first elite
    wave, then paired with an earlier elite (`ELITE_PAIRS`), where map 5 used to bring two earlier
    elites.
  - Map 5 has its own night boss, the Stone Fiend (`GOLEM` in `engine/night.ts`, 2700 health): a
    stamp sends a crack of 8 circles from it through the hero, then it stands stuck 1.6 s taking
    150 %; or it throws a fan of 7 slow rocks. It takes map 5's three night slots (`NIGHT_SLOTS`:
    chapters 10 and 15 wave 35, chapter 20 wave 20), where the bell, the puppeteer and the ogre stood.
- **View and sound** (no rules change): the Shadow Puppeteer is drawn 1.8x as big (`NIGHT_SCALE`) so he
  stands out among his puppets; in portrait the boss bar sits right under the bead bar, the build
  strip fading out while it shows and the wave banner dropping below it, clear of the wave text and
  the buttons; the night bosses and the late mobs have recorded CC0 sounds of their own
  (`art/audio/SOURCES.md`).
- **Bot numbers** (wins of 48, casual / skilled, kicker · fat · novice, seeds 1–48, the same gear as
  engine 65's table):

  | chapter | engine 65 | engine 66 |
  | --- | --- | --- |
  | 1 | 48/48 · 48/47 · 43/47 | 48/48 · 48/47 · 43/47 |
  | 3 | 6/10 · 3/6 · 1/7 | 6/10 · 3/6 · 1/7 |
  | 5 | 1/2 · 6/10 · 0/9 | 2/3 · 4/8 · 0/7 |
  | 8 | 0/1 · 2/3 · 2/8 | 0/1 · 2/3 · 2/8 |
  | 12 | 2/7 · 5/6 · 2/1 | 1/3 · 5/6 · 2/1 |
  | 16 | 11/17 · 14/21 · 14/21 | 8/19 · 17/21 · 10/23 |
  | 20 | 0/1 · 1/2 · 3/12 | 0/1 · 0/0 · 4/10 |

  Summed wins 498 on engine 65, 485 on engine 66 (−2.6 %; casual 212 → 206, skilled 286 → 279). The
  chapters without a changed boss (1, 3, 8) play out the same; the ones with one (5, the yaksha; 12,
  the carp's geysers; 16 and 20, the abbot's leap and the witch's graves) lose a few wins, as the
  plan allowed, and none rises overall.
- **Engine and tools**
  - `systems/bossMoves.ts` (the three act moves), `systems/yaksha.ts`, `systems/golem.ts`; all of their
    strikes are ground zones (`zone` in the tally), the graves' with a mob in them (`raise`), the
    boulder's with shards (`shards`), which `systems/threats.ts` lets out when the zone goes off.
  - Art: the yaksha and the Stone Fiend are baked cutout rigs in the `ch5` pack (`art/monk/mobs/elite/`,
    `art/monk/mobs/night/`), cold grey-violet with red eyes.
  - Engine 65 is frozen for the server's old engines with its recorded replays
    (`server/fixtures/engines/e65.mjs`).

## Engine 65 — 2026-12-11 (ships in the big update aimed at Monday 2026-12-14)

Six new cards, a tag on every spell and passive, and synergies for holding several of one tag (G1;
docs/cards.md).

- **Gameplay**
  - Six tags (Fire, Thunder, Light, Arms, Kung Fu, Guardians), one or two on every spell and passive
    (`TAGS` in `engine/synergy.ts`). A tag's count is the number of different cards the hero holds that
    carry it; tiers light at 2 and 4 and stay lit (`SYNERGY`). Tier 2: the tag's spells deal +15 % (a
    spell with two lit tags gets both). Tier 4: Fire, a mob a fire spell fells bursts for 60 % within 120;
    Thunder, thunder hits stun mobs 0.4 s, at most once every 1.5 s, never the elite or the boss; Light,
    light spells recharge 30 % faster in Zen; Arms, arms spells hit the elite and the boss at full damage
    (`BIG_SHARE.armsFull`); Kung Fu, the Holy Kick fills at 32 in place of 40 and hits 30 % harder;
    Guardians, summons +30 % damage and a summon's kill heals 0.3 % of the hero's health, at most 1 % a
    second (`SYNERGY.guardHealCap`).
  - Three spells, the hero's summons: Temple Lions (stone lions that pounce; Golden Lions with
    Demon-Quelling), Wooden Men (solid spinning training dummies; Wooden Lane with Temple Vow, which
    pulls mobs in and bursts) and Sky Lanterns (lanterns that drop fire on crowds; Lantern Festival with
    Lamp Oil). Three passives: Lamp Oil (spell damage +7 % a level), Demon-Quelling (spells' share of
    the elite and the boss +10 points a level, 50 → 100 % at level 5) and Temple Vow (summons +15 %
    damage and 8 % quicker a level). Numbers in `LIONS`, `WOODEN`, `LANTERNS`, `EVOLVE` and the
    passive rows (`engine/content.ts`).
  - The new cards are in the pool from the start on every monk, except on a first run, which deals
    engine 64's pool and fixed hands. The opening deal adds Temple Lions and Sky Lanterns; the monks'
    leans add Demon-Quelling (kicker), Wooden Men (fat monk) and Sky Lanterns (novice).
  - Outside a first run the level-up draw gives the passive that would evolve a held spell, or the
    relic, two tickets against one for every other card (`PAIR_DEAL`), never twice in a hand: 25 cards
    in the pool in place of 19 dealt those passives less often, and the bot evolved 1.3 times a run in
    place of engine 64's 1.7 (1.5 with the tickets).
- **Bot numbers** (wins of 48, casual / skilled, kicker · fat · novice, seeds 1–48, the same gear for
  both columns: each monk's stats from his engine-64 journey, seed 1, on the day he cleared the chapter
  before, the first try at a chapter, so fewer wins than engine 64's table below):

  | chapter | engine 64 | engine 65 |
  | --- | --- | --- |
  | 1 | 48/48 · 46/46 · 45/48 | 48/48 · 48/47 · 43/47 |
  | 3 | 9/17 · 2/5 · 0/16 | 6/10 · 3/6 · 1/7 |
  | 5 | 1/2 · 0/3 · 1/7 | 1/2 · 6/10 · 0/9 |
  | 8 | 0/1 · 0/0 · 1/9 | 0/1 · 2/3 · 2/8 |
  | 12 | 6/5 · 1/7 · 0/0 | 2/7 · 5/6 · 2/1 |
  | 16 | 11/20 · 21/22 · 12/23 | 11/17 · 14/21 · 14/21 |
  | 20 | 1/3 · 1/1 · 2/10 | 0/1 · 1/2 · 3/12 |

  Summed wins 501 on engine 64, 498 on engine 65 (−0.6 %; the pass rule in docs/cards.md "The bot" is
  ±5 %). One cell rose past the rule's scale: the fat monk in chapter 5 (0 / 3 → 6 / 10, about 2σ at 48
  seeds), his Wooden Men and Golden Bell building Kung Fu early; his chapters 3 and 8 are level.
- **How it was tuned.** With the design's numbers engine 65 won 226 of engine 64's 262 (24 seeds a
  cell): fewer evolutions, not weaker synergies. Tier 2 at +25 % (222) and +35 % (226) moved nothing,
  so it stays +15 %. Giving the evolving passive more tickets did: two (this engine) 283 on seeds 1–24,
  three against two 218. At 24 seeds a table's sum swings about ±10 and a difference about ±15, so
  seeds 25–48 were run for engine 64 and both weights: two tickets 215 against engine 64's 239 there,
  three against two 234. Over 48 seeds two tickets hold engine 64's sum (498 / 501), three against two
  fall short (452).
- **Tiers** (runs of chapters 3–20, 48 seeds): 42 % of runs light a tier 4; by tag Fire 21 %, Kung Fu
  7 %, Guardians 7 %, Thunder 7 %, Arms 1 %, Light 0 % (its tier 4 needs a sutra card, which the
  balance bot is not given). Tier 2: Fire 68 %, Arms 59 %, Thunder 58 %, Guardians 56 %, Kung Fu 49 %,
  Light 34 %. Fire leads: five of its cards are in every run, and Sky Lanterns is in the opening deal.
  If players find it the one build, Fire's burst 60 → 40 % is the first lever.
- **Journey** (casual, 10 seeds, median day chapter 20 is cleared): kicker day 59.5 (51–68; engine
  64 61), the novice day 44 (38–52; 45), the fat monk day 34.5 (29–43; 25.5). The fat monk is the one
  that moved, and slower, not quicker: Wooden Men joined his lean (`MONK_LEAN`, which the bot and the hint
  favour) and the casual bot holds them in over half his runs, and in chapter 16 he wins 14 of 48 in place of 21. He
  was the quickest by far on engine 64 and is still the quickest. If he should get back to day 25, the
  first lever is Wooden Men out of his lean, then Temple Lions'
  damage (runs holding them won 9.5 % against 13.9 % without, chapters 3–20).
- **Engine and tools**
  - `engine/summons.ts` and `systems/guardians.ts` (the three summons), `synergyHits.ts` (tier effects
    where hits land), `spellArea.ts` (the densest-crowd pick shared with the palm).
  - run_end carries `tags`, each lit tag with its count, most first (`fire4,thunder2`; docs/events.md).
  - Engine 64 is frozen for the server's old engines with its recorded replays
    (`server/fixtures/engines/e64.mjs`).

## Engine 64 — 2026-12-10 (ships in the big update aimed at Monday 2026-12-14)

The three monks closer together chapter by chapter, without touching the fat monk's feel (R2; docs/kick.md
"Engine 64").

- **Gameplay**
  - The kicker's line kick leaves him untouchable for 2 s (`MONK_KICK.kickGuard`), as the fat monk's
    ring and the novice's landing do; with a boss up the kicked body flies at the boss, and his bot
    kicks at once then. His crit chance +20 % → +10 %, and he gets back 0.5 % of his health a second
    (`MONK_STATS.kicker` regen 5): with the least health of the three he fell in chapter 20's late
    horde after the judge.
  - The fat monk stands untouchable for 2 s after his ring (`MONK_KICK.ringGuard`). Nothing else of
    his changes.
  - The novice's guard after landing 1 s → 1.5 s (`MONK_KICK.dashGuard`), and he no longer pays
    health (−20 % → 0); his speed and experience stay.
  - Mob health from chapter 2 up (`LADDER.hp`) ×1.35, ×1.7 and ×2.05 on chapters 2–4, then ×2.4 from
    chapter 5, chapter 1 untouched: on engine 63's ladder the guards took the kicker's journey from
    day 59.5 to day 22.5, and the ladder gives that back, as engines 62 and 63 did.
- **Bot numbers** (wins of 24, casual / skilled, kicker · fat · novice, the same seeds and chapter gear
  for both columns, both on engine 63's ladder: the new ladder spends this on the journey's pace, so
  at the same gear every monk wins less, and a player reaches each chapter later with more gear):

  | chapter | engine 63 | engine 64 |
  | --- | --- | --- |
  | 1 | 21/23 · 21/22 · 17/22 | 24/24 · 23/23 · 22/24 |
  | 3 | 18/24 · 6/13 · 5/19 | 24/24 · 14/17 · 19/24 |
  | 5 | 13/15 · 10/15 · 5/13 | 24/24 · 16/19 · 13/20 |
  | 8 | 1/5 · 4/10 · 1/6 | 17/20 · 6/14 · 8/16 |
  | 12 | 1/2 · 2/6 · 0/3 | 12/13 · 9/13 · 3/11 |
  | 16 | 4/7 · 13/14 · 8/15 | 17/19 · 16/20 · 15/16 |
  | 20 | 2/6 · 9/8 · 8/17 | 8/9 · 9/11 · 15/19 |

  The kicker's chapter 20 went from 2 to 8 casual, the gap of chapter 3 from 18 / 6 / 5 to 24 / 14 / 19.
  Still low: the novice in chapter 12 (3 casual). Of his 21 losses, 9 come at the carp, the final boss,
  and 11 after the turtle: his flying kick crosses the horde and does little to one big body. Giving him
  more health or guard moves chapters 5 to 8, not 12; a boss answer is a change to his kick, left for
  later. Chapter 8 and 12 are the hardest chapters for every monk.
- **Journey** (casual, 10 seeds, median day chapter 20 is cleared): kicker day 61 (49–68), the fat monk day 25.5 (21–30), the novice day 45 (36–50). The fat monk was already the quickest on engine 63 (one seed run through: day 24), his health and Golden Bell carrying the casual bot past the chapters that stop the others; his journey stays as it was, as the task kept his feel, and the kicker remains the one the ladder is set by.
- **Engine and tools**
  - `creditTo` (tally.ts) books a blow dealt inside another system's to its own source; `playerOf` /
    `ownerOf` (state.ts) find a hero by owner without a search; the run setup's distances live in
    `SETUP` (config.ts). No rule changes from these.
  - `build/journey.mjs monk=<id>` plays the journey as one monk.
  - `server/src/oldEnginesGit.test.ts` re-simulates the frozen runs on every old engine the server
    carries, built from git; CI runs it strictly (`HK_OLD_ENGINES_STRICT=1`).

## Engine 63 — 2026-12-09 (ships in the big update aimed at Monday 2026-12-14)

Balancing the three monks after the kick (E6; docs/kick.md "Engine 63 changes").

- **Gameplay**
  - The kicker gets +20 % crit chance (`MONK_STATS`). It feeds his Clean Strike and his Wrath
    lean; before this he won fewest of the three from chapter 8 on.
  - The fat monk's opening level-ups also deal his Golden Bell (`openingSpells`: the deal's
    spells, then the monk's lean spells outside the sutras). His bot now takes it in 60 % of runs,
    against 40 % before and 32 % for the other two monks.
  - The novice's flying kick hits for 600 % of a hit instead of 300 % (`MONK_KICK.dashDamage`).
    Its share of his damage goes from 2–10 % to 3–14 %, about the same as the kicker's kick.
  - Mob health from chapter 2 up (`LADDER.hp` x1.0625, x1.125, x1.1875, then x1.25 from chapter
    5; hard mode with it) takes back the crit's speed-up. The casual journey clears chapter 20 on
    median day 59.5 (10 seeds, 47–68); it was day 48 with engine 62's ladder and 59.5 on engine 62.
- **UI**
  - The monk panel shows the kicker's crit chance on his stats line.

## Engine 62 — 2026-12-09 (ships in the big update aimed at Monday 2026-12-14)

The Holy Kick for everyone, one kick per monk (E5; docs/kick.md "One kick per monk (engine 62)").

- **Gameplay**
  - The kick is in every run; `?kick` and `RunConfig.kick` are gone.
  - The kicker's crit kills fill his kick twice; the fat monk's near kills fill it twice and his
    kick throws a ring of mobs out from him; the novice fills it by running and flies himself
    through the horde, untouchable, with 1 s of guard after landing. Belly Bounce and Light Feet
    are gone.
  - Each monk's lean (`MONK_LEAN`): the bot, and so the card hint, wants his cards a little more
    (`MONK_WANT` 12). The novice's health −30 % → −20 %.
  - Mob health from chapter 2 up (`LADDER.hp` x1.07, x1.15, x1.22, then x1.30 from chapter 5;
    hard mode with it) gives back the kick's speed-up: the casual journey clears chapter 20 on a
    median day 59.5 (day 44 with the old ladder, 57 on engine 61).
- **UI**
  - The monk panel shows each monk's kick and his lean cards; the controls and settings name the
    kick; a hint the first time it is charged ("Charged! Press Space for a Holy Kick",
    or a tapping finger), until the device's first kick.
- **Fixes**
  - A replay keeps the kick (flag 4096 in `packCommands`): without it every run with a kick
    re-simulated to another hash, so boards and weekly runs would have refused it.

## Engine 61 — 2026-12-07 (ships in the big update aimed at Monday 2026-12-14)

Four night bosses for the middle and late chapters (E4; docs/enemies.md "Night bosses",
docs/playtests.md "Night bosses"). Built on E3's engine 60 and merged with it, so the two ship
together.

- **Gameplay**
  - Chapters 6–20 take their wave-20 and wave-35 mid-bosses from four new ones (`NIGHT_SLOTS`):
    the Soul-Eating Bell (a toll ring, then a drop that sticks), the Old Softshell (untouchable
    spins along lanes, then flipped open), the Snow Ogre (ice pillars, then a gale only their lee
    escapes) and the Shadow Puppeteer (decoy puppets and a leash that hits cut). Each warns with
    decals before it strikes.
  - The puppeteer's leash counts hits on different ticks (one area blow is one cut) and never pulls
    the hero into a solid prop or out of the arena; a torn puppet pays no kill, gem or kick charge;
    the softshell's spin leaves foes that hold their ground in place; a night boss that never fell
    takes its puppets and pillars with it when the next boss comes in.
  - The ogre's rising pillar hurts as its own source (`ice`), which the death card reads as a zone.
  - The casual journey still clears chapter 20 on a median day 57 (seeds 1–7), as on engine 60.
- **UI**
  - The four bosses drawn and rigged (baked like the other bosses), a boss bar that shows when blows
    get through, a codex entry, death info and a one-line story each; the bell's drop draws its
    landing once.
- **Tools**
  - The bots read the bosses' marks; `npm run balance -- … from=W` plays a duel up to one wave's
    boss (`engine/bot/duel.ts`); engine 60 is kept as a replay fixture.

## Engine 60 — 2026-12-07 (ships in the big update aimed at Monday 2026-12-14)

Late mobs and one mechanic per map, so that running round the horde is no plan in the late
chapters (E3; docs/enemies.md "Late mobs", "Map mechanics"; docs/design.md "Running is not a
plan"; docs/playtests.md "Late mobs and map mechanics").

- **Gameplay**
  - Three late mobs from chapter 11: the mask dancer marks the floor and strikes it (it sees a
    runner from 1200), the trail serpent crosses with a cold trail, the fuse ghost lights and
    dashes. More of them join the longer a hero keeps running, and their blows on a hero who keeps
    running grow by a quarter each 20 s (`LATE.chaseHurt`): bots that kite won 3 of the late
    chapters' runs instead of 14, every run that runs in a loop or a line ends, and casual and
    skilled stayed within seed noise.
  - One mechanic per map from chapter 6: the incense altar (copper on the results), gas bubbles,
    ice pillars, the ghost soldiers' column and the market vents. Every hazard's first strike
    breaks the props it covers; map mechanics and the late caps follow a living hero.
  - Chapters 1–5 play exactly as before (an optional `s.ground`); the casual journey's median
    chapter-20 clear moved from day 53 to 52.5 (14 seeds).
- **UI**
  - The late mobs and the map's props drawn in the cold sticker style with readable warnings: red
    decals for what is coming, cold glows for what hurts now, warm gold only for the altar; the fuse
    ghost's countdown fills its blast ring.
  - Late-mob deaths have their own cause and tip (ran too long: stand and fight); the build page has
    a row for the map; the results show the altars' copper.
- **Fixes** (review)
  - A new vent's first eruption is at least two warnings off, and a vent left behind stays over its
    pending eruption until it has blown; a stunned mask dancer lands with its strike instead of
    after it.

## Engine 59 — 2026-12-07

The in-run feedback and build branch (E2): what a run's picks did, and a little say over the hand.

- **Gameplay**
  - Card actions on a level-up hand: 2 rerolls, 2 bans (a spell or passive leaves the run's pool)
    and 3 skips (each heals 10 % of max health) per run, from `balance.json` `cards`; past the
    free rerolls, 2 more for a rewarded ad (hidden offline and ad-free). None on the first run or
    a shrine hand. They are player commands, so replays and the server's re-simulation carry them;
    the balance bot rerolls, bans and skips idle passives (docs/content.md "Card actions").
  - Build tally: damage and kills per source (the relic, each spell, the monk, the kick, the rest)
    as integers in the sim state.
- **UI**
  - The pause panel's Build tab and the results' Summary / Build tabs show each source's share of
    the damage and its kills, the evolved name once it evolved, and the passives.
- **Backend**
  - `run_end` carries `dealt`, `felled`, `rerolls`, `adRerolls`, `bans` and `skips`; engine 58 is
    frozen under `server/fixtures/engines/` for re-simulating older clients.

## Engine 58 — 2026-12-06 to 2026-12-07

Bumped on three parallel branches (`8770de0`, `ffb47c6`, `aa98810`) merged the same day:
the "meta that changes how a run plays" of `docs/mastery.md`.

- **Meta/economy**
  - Techniques: start a run with a mastered spell in place of the first level-up, shown as a
    talisman slip in the lobby beside the monk and "Start with it" in the Codex (`8770de0`, `78d9a3a`).
  - Inscriptions: each gear slot besides the relic gets a socket (from Fine); chapters 1-5 open two
    inscriptions each, and an inscribed spell gains a twist (an extra bounce, blade or talisman, a
    wider ring, a palm echo, bomb fire ...). The HUD build strip marks inscribed slots (`ffb47c6`, `fd22653`).
  - Relic forms and mastery: waves cleared with a relic raise its rank and unlock two forms per
    relic (A at 50 waves, B at 150, a gold rim and 50 jade at 400) (`aa98810`); Spinning Bowl
    retuned and a daily rank card (`9251ec9`).
  - Daily and weekly tasks and three achievements for the new tracks (`bd5a275`).
- **Backend**
  - Board trust: stat caps from the balance table, replay re-simulation in worker threads, a
    per-install run limit, frozen old engines under test, data deletion (`fffd865`; review fixes `1bf00d3`).
  - Remote kill switch: `/v1/gate` rules in Mongo set by `build/gate.mjs`; web and Playgama ask
    it before the first screen (`0031c1a`, `f97f20d`).
  - Headless browsers and crawlers get no cloud save slot (`6f57e3b`).
- **Tooling**
  - Hidden source maps for every release build, an offline symbolicator, Dependabot (`3dc2641`).
  - Import-cycle check in `npm run check`; the engine's cycles broken (`daf938b`, `09fd3bc`).
  - `client/src/ui` sorted into role folders; RunHud, LobbyScreen and Shell split under 400 lines (no behaviour change).
  - CI smoke plays as a headed Chrome against the in-memory backend (`1408b04`, `45daad4`).
  - Docs brought in line with the code; playtests and history split out of design.md (`41b7bee`, `e552959`).
- **Platforms/releases**
  - Per `docs/history.md` (`41b7bee`): shipped 2026-12-07 to the web, the Playgama sandbox
    (`e552959`) and the monk's iOS app as hot update 1.0.43.2.

## Engine 57 — 2026-12-05 to 2026-12-06

- **Content**
  - Ghost Market (map 4): Wuchang pairs chained together, paper umbrellas that fly past and turn
    back, and a ghost peddler that spills gems if caught within 10 s. Demon Peak (map 5): drum
    demons that haste nearby mobs, eye pillars that sweep a beam, and soul hooks that pull the
    hero along a red line. Chapters 9 and 10 play them again (`c3b24ac`).
- **UI**
  - Telegraphs drawn as floor decals in the sticker style (hook, eye pillar, drum, crow) and a
    neon beam; review fixes for the new mobs (`4d8f4a0`, `e918969`).
- **Backend**
  - Events and beacons from headless browsers and crawlers are dropped (`f844e35`); the mastery
    proposal notes that the web funnel had been inflated by a scanner (`84be177`).

## Engine 56 — 2026-12-05

- **Gameplay**: review fixes for the marsh and snow mobs: aimed attacks pass over a shut clam, the
  Bottomless Bowl and the kick no longer fell one, a snowball bursts only on a hittable hero,
  mosquito rings cut short still close all round (`bb534df`).

## Engine 55 — 2026-12-05

- **Content**: Misty Marsh (map 2) gets the clam, the leech and mosquito rings; Snow Pass (map 3)
  the frost child, the snowball and the ice tomb. Act 2 mixes take them in; the frozen corgi
  theme draws them as its jiangshi (`ff4d109`).

## Engine 54 — 2026-12-04

- **Content**: chapter 1's temple gets five small mobs beside the fox: ghost jar, rat tide,
  hungry ghost, night crow and tomb beast; a horde mob coming back on the temple map is recast as
  the wave's newcomer, so the opening crowd mixes in the new kinds (`2db5f22`).
- **UI**
  - The fox gallops, one bound per loop, and a jammed fox stands still (`d7b4e14`).
  - The first run's elite kill is a hit-stop instead of a slow-down that read as lag (`dbe6576`).
  - Chest haul popup: the lid stays on the chest, which opens behind the panel (`33169b8`).

## Engine 53 — 2026-12-03 to 2026-12-04

- **Gameplay**
  - The first three minutes of the first run: the first hand-picked card (level 7) deals two cards
    and fires a slow-motion blast, a goal line counts down to the wave-5 elite and its chest (a
    first run now pays a chest on wave 5), the opening horde comes in four packs and the camera
    starts closer (`1899f15`, `38350dc`, `2fb1f60`). Balance bots: casual 57 -> 60 wins of 60.
- **UI** (the premium pass, `docs/art-direction.md`)
  - Motion foundation: springy buttons, meters, tweens and UI sounds; lobby ink wipes and springing
    tabs; dealt and flipped level-up cards; a results ceremony with stamped stars and flying coins;
    chests that shake and burst open; a lit training road (`d4c2fb0`, `9942828`, `5906b16`, `d34a2be`, `fdaf2e1`, `936ce47`).
  - Lacquer 9-slice frames for panels, cards and buttons, then a quiet wood grain and one entrance
    for every modal (`db59ef4`, `52bd427`).
  - The theme sample room and paper level-up cards: ink-red borders, aged icon discs, one cel
    shadow, a brush-swash heading, and the taken card sealed like a talisman (`1261240`, `c236bda`, `c8c3b37`, `88522ac`).
  - Ad-free card lines no longer overlap when one wraps (`30eba96`).
- **Tooling**: layout sweep baseline 450 -> 440 after the motion merges (`da965f1`).

## Engine 52 — 2026-11-06 to 2026-12-03

- **Gameplay**
  - At every wave's end resting experience gems fly to the hero, so a long run's field no longer
    fills with gems (`5505cef`).
  - A new player's first run is 20 waves, ending on the wave-20 mid-boss; it is not a clear and
    points to the full chapter (`716ccef`).
  - Arena: an endless run in a walled 3200-unit square with eight gates, opened by the first clear,
    copper per minute and its own `arena` board; added without an engine bump (`a28be5d`, `8b99ad8`).
  - Holy Kick prototype behind `?kick` (kick a mob through the horde), also without a bump (`c58a80c`).
- **UI**
  - Supply cards get icons; lobby claims fly to their counters; landscape Shop and Camp; one
    centred landscape results screen with one primary action (`f97677f`, `83488dd`).
  - Results: "power up & play again", the daily challenge offered after a loss, a line on tomorrow (`877f27d`).
- **Content/art**
  - Lighter chapter grounds so the horde reads; sticker-style effects and a gilded Rulai Palm hand
    (`7078000`, `1d02264`, `8f13522`, `d75c1eb`).
  - Every monk mob and elite moved to cut-out rigs with a sticker outline, a squash-and-fade death,
    and redraws of the cave floor, the Underworld Judge, the elite jiangshi and the arena wall
    (`b7298b7`, `c4fd3f3`, `c316ee9`, `a598b4b`, `073fb4b`, `d590c44`, `8443142`).
  - Lobby specks drawn as soft glows (`d8edb44`).
- **Platforms/releases**
  - The corgi theme frozen on 2026-12-03: `check:theme` and smoke skip it and its web deploy is
    off (`01a9123`). Earlier corgi art (cold grounds, outlined bosses) landed 2026-11-19 (`9bbdea3`).

## Engine 51 — 2026-10-25 to 2026-11-06

- **Gameplay**
  - Charging elites have super armour from aim to dash end (`49b3a9f`).
  - Desktop runs play in landscape: a 16:10 to 16:9 view 1200 units tall, the HUD in the corners
    and level-up cards in a row; lobby, results and other screens laid out for landscape, UI at
    least 2560x1440 units (`33f3213`, `de0d576`, `9d8abe9`, `69e55b6`, `8b1bd05`).
  - On a desktop the hero follows a hovering mouse (`ce01cbd`).
  - Fast-forward plays at 1.5x and every run starts at normal speed (`7440919`).
  - Mobs biting the monk wear a red rim instead of flashing white (`fc6662a`).
  - The night is weakened on maps darker than map 1 (`9481321`).
- **Meta/economy**
  - The shop sells three copper chests a day (`99e7561`).
  - Tasks rotate: five daily tasks from a pool, six weekly goals with a jade chest, and a free
    28-day merit path; save v8 (`a9b17a8`, `26c059d`, `e280b79`).
  - Weekly "Challenge a friend" links (`cdefd5b`).
- **UI**
  - A quality step mid-battle resizes the canvas at the next calm frame (`fc98cdb`); a wave banner
    no longer rebuilds the whole HUD (`aabe22e`).
  - The game's sound mixes with the player's own music (`8bcd2f1`).
  - Codex in four landscape columns; phone move hint traces a figure eight; consent card puts
    Allow on the right; one wave count across the lobby (`18796f2`, `41c7766`, `595a4c5`, `6bc9743`).
- **Platforms/releases**
  - Playgama: corgi build and covers; run ends carry stutter counts; events say focus and input;
    weekly runs on the corgi catalog's own board (`bee17d6`, `c5277ab`, `dd79b04`, `7b8d8f8`).
  - GameDistribution host on GD's own SDK, offline, corgi first (`6080533`); its denial recorded (`a3fdbc5`).
  - iOS asks to track (ATT) after Google's consent form, after App Review rejected 1.0 (22)
    under 5.1.2(i); new screenshots and App Preview for the resubmission (`05c104b`, `e9befae`, `25253c7`).
  - Corgi sticker redraws of the hero and squad (`11d3c27`, `ae0f1d1`, `ca8b1a1`).
- **Tooling**
  - Layout sweep: every screen's labels judged at phone, tablet and desktop sizes against a baseline
    that may only shrink, and a layout guard in check (`2eddfc6`, `5e49ac5`).
  - Client tests run on a pinned day and seeded dice with 60 s, fixing flaky CI (`f91fc2e`).
  - cloudflared 2026.10.3 (compromised eMudhra intermediates) (`998e93c`).

## Engine 50 — 2026-10-24 to 2026-10-25

- **Gameplay**: the first run steers to the healing incense: its first eleven level-ups deal one
  fixed card first and the hand suggests the evolved incense, on seed 146 (`8f775d6`); the first
  run is meant to feel safe and usually be won (`3bb20b1`).
- **UI**: corgi faces and high-tech plasma field and knives (`29ccbfb`, `8c0d11f`).
- **Tooling**: release builds are pinned to read no dev URL switch (`f2c275e`); a fourth round of
  Shell tests (revive and double-copper ads, faults in a won run, sideways pause) with fixes (`dd4c921`, `9112194`).

## Engine 49 — 2026-10-22 to 2026-10-24

- **Gameplay**
  - Fairer evolution pairs (every passive evolves two things); `run_end` carries the build and a kiting signal (`d8b9efc`).
  - Bomb blasts drawn under the mobs and gems; spell light under the horde (`5c5dcfa`, `c27e234`).
- **Meta/economy**
  - Unlocks spread over the twenty chapters, with star blessings (`747f67f`).
  - Return hooks: paced interstitials, an offline daily, a welcome week, a daily streak, iOS
    reminders (`7dd87db`).
  - Cloud save: first with a restore code and Game Center, then synced silently with an account
    panel in settings (`762f8c9`, `3228021`).
  - Player UX: chest goal, pause switches, two-tap give up, a calmer first lobby, haptics (`86bc676`).
  - Newcomer results keep to the essentials; the lobby always shows all five tabs (`28e7055`).
  - Clear times on the results (`a2d0aee`).
- **UI**
  - All text at least 48 units, plural forms in `t()`, every translation reviewed (`ba996ca`, `7733a56`, `31005da`).
  - Death panel waits at most 2 s for a rewarded ad, with a spinner (`ef58b57`, `8312331`).
  - Tablets play sideways; the loading screen never looks stuck; a page from an earlier deploy
    reloads instead of staying black (`3f8d109`, `3d71274`).
  - Frame clock steps by whole refreshes and holds a 30 Hz display at its level (`7f259c8`).
- **Backend**
  - Challenge runs reach their boards again (dailies sent, weekly best per board, every weekly run
    sent) (`b26f88b`, `57e428b`, `24fc27a`).
  - Leaderboards apart from the stats consent; unsent runs kept and resent; the reason a run is
    not ranked shown (`545207d`).
  - Experiment arms, funnel events and a tester mark (`e7c824d`); rate limits before the body, old
    engines, stale runs (`837ec4b`).
  - Cloud saves kept 30 days and disclosed in the privacy policy (`10ebb96`).
- **Platforms/releases**
  - iOS asks before a hot update (offer, progress bar, restart) (`6141856`); launches that never
    finish and rolled-back hot updates are reported (`21e6895`); privacy manifest (`3220cd0`).
  - Playgama events carry the device (`c96a021`).
- **Tooling**: coverage ratchet (`5503817`) and three rounds of Shell, store and save-corpus tests
  that fixed several bugs (three cloud-merge losses among them, `d04bbaa`); Mongo contract tests;
  smoke walks the whole loop (`05d6fd7`).

## Engine 48 — 2026-10-22

- **Gameplay**: livelier spells: thrown cymbals ricochet, halo beams shoot needles, lotus blooms
  scatter petals (`02a6be4`).
- **UI**: level-up blurbs, a Top pick tag and a hand for new players; results lead to the lobby
  when something waits there; Gear stats on top; first training nodes cost 50/70/90 (`2bd96c9`, `779910e`, `cd2356d`).
- **Performance**: graphics contexts freed on destroy, pooled filter textures freed at run start
  (~30 MB), world and props drawn as render groups, a lighter first web visit with WebP twins
  (`6c87faa`, `64ac1bc`, `d9e140a`, `c5f28a1`, `5dc27ed`).
- **Backend/platforms**: an older build never destroys a newer save (`2032dc2`); verified chapter
  boards, a real `/health`, backups (`c1aa88b`); WeChat chapter 2 pack and ads (`70fa84e`, `6245df6`);
  iOS hot updates gated on the bridge contract with a stop switch and revoke (`6a0a77b`).
- **Tooling**: CI smoke plays every built dist for 30 s in headless Chrome before any deploy (`a2a1339`).

## Engine 47 — 2026-10-21

- **Gameplay**: the acts' rules: next-map newcomers and paired elites from act 2, elite and boss
  affixes (shield, haste, split, explode) from act 3, a boss rush on chapters 16-20 (`ba3e970`).
- **Content**: night tint from act 2, affix badges, story lines for the later acts and the final
  battle on chapter 20 (`bc94d57`, `510f9b2`); the casual journey clears chapter 20 around day 60 (`89c9d88`).
- **UI**
  - Display font Lilita One for titles, buttons, big numbers and damage digits (`35ce3e1`).
  - UI palette and a lobby-wide text-at-48 sweep (results, codex, gear, shop, settings).
  - No drifting air over the battlefield; decorative motion stays in the lobby (`506e3d2`).
  - Gather nudge points a still hero to the gems; card nudge taps the bot's pick after 5 s (`7f7287d`, `827b4ed`).
- **Platforms**: the web release reads no URL switches (`5958f85`).

## Engine 46 — 2026-10-21

- **Gameplay**: a 20-chapter ladder over the five maps, one act per five chapters, mob health x33
  across it (`cc62d39`); stars per clear and hard mode per chapter in the meta (`c96f01f`).
- **UI**: health bar with a three-star tick, training board in pages of 50, results and resume on
  the blurred courtyard (`e19d5d7`, `db5f23a`, `54c509e`).
- **Backend**: stats tell CrazyGames' apps from browsers (`00b3a0f`).

## Engine 45 — 2026-10-21

- **Content**: talismans, a cluster bomb and a Blade Circle join the spell pool, with icons,
  evolutions and sounds; the first run deals them first, then the incense (`bd991a1`, `cbf5be9`, `8ab378f`, `5d959e2`).
- **UI**: a bright lobby with the monk on stage and one full-width glossy PLAY; Gear as a paper doll,
  a readable Train board, icons at one optical size (`5a090b2`, `89c8ec1`, `529f829`, `f891e40`, `d53e878`).
- **Performance**: a device that cannot hold saver plays at a steady 30 fps, then lower resolution;
  less garbage per frame and art uploaded behind the loading screen (`3e775e3`, `bc6878e`).

## Engine 44 — 2026-10-20 to 2026-10-21

- **Gameplay**: half a second untouchable after a pick, shown as a soft pulse (`296310e`); the last
  boss falls with the horde instead of a frozen screen (`808aeb6`).
- **Backend**: every run's replay collected for the early days, kept 15 days, read with
  `npm run replays` (`36dcc52`, `001a5d6`).
- **Platforms**: Corgi Commando's App Store listing filled, not submitted (`4573c1e`).

## Engine 43 — 2026-10-20

- **Gameplay**: chapter 4 hurts 150 %; it needed its own number because 42 (160 %) was already
  pushed (`c449860`).
- **Performance**: iOS refresh rate read through callback jitter, no longer counted as hitches (`5d8db2f`).

## Engine 42 — 2026-10-20

- **Gameplay**: from chapter 3 a wave lasts until half its horde has fallen, and mobs left behind
  come back ahead of the hero, so circling is no longer the best way through (`9ef0e79`).
- **Platforms**: Corgi Commando gets its own AdMob app and units (`a3fe951`).

## Engine 41 — 2026-10-20

- **Gameplay**: a fuller opening of 50 frail mobs that come back just off screen (`937b839`);
  effects and relic blows scale with the battle's heat (`64c5d20`, `d6917c2`).
- **Content**: gear names read naturally in every language; each theme's words in tables of its
  own (`38770bc`, `fd3d75b`).
- **Platforms**: Corgi Commando as its own iOS app, `com.gamestao.corgi`, with its own icon,
  privacy page and listing (`77b487f`, `712f031`); corgi squad faces and elbows.

## Engine 40 — 2026-10-20

- **Gameplay**: gems snap in like a magnet (`eec905d`).
- **Performance**: frames at the display rate on every quality level, with pacing data (`0d74fbe`);
  flatter grounds for chapters 4 and 5 (`99b3a01`).

## Engine 39 — 2026-10-18 to 2026-10-20

- **Gameplay**: challenges step 3: a 20-wave daily that ends on the mid-boss, and mutators (elites,
  swift, glass) (`e28c3f7`). The daily and weekly challenges themselves (server records,
  replay-verified boards, top-3 weekly replays) landed just before on engine 38 (`0b6989b`, `bbc080d`).
- **Content**: the corgi reskin: a second art set built from its own asset list, its words, hero,
  squad, bugs, bosses, planets, audio and effects (`9c10f82`, `084c215`, `449d88e`).
- **Backend**: one backend for both games, a game tag keeping data and boards apart (`a3c3eba`).
- **Platforms**: the Newgrounds build dropped (`29eb60a`); a tutorial event per hint step (`f50b767`).

## Engine 38 — 2026-10-14 to 2026-10-18

- **Gameplay**
  - The first run plays a fixed seed and takes its first five cards by itself; it waits for the
    player; Play again; no novice head start on the first run (`f730661`, `c40c5b8`, `ee39cb0`).
  - Deaths you can read: a slow-motion kill cam, a low-health heartbeat, a death panel naming the
    cause with a tip and the nearest goal (`2bc4a16`, `8b2bc4f`, `508f6eb`).
  - Daily and weekly challenges (`0b6989b`, `bbc080d`).
- **UI**: results in three zones; level-up cards and panels take the keyboard; a new loading screen;
  screen shake that follows the kill rate with an off switch; mipmapped sheets stop sparkling
  (`0a76f1a`, `fdb483a`, `def2fc2`, `f91894a`, `718a65c`).
- **Performance**: faster first load (HTML loading screen, WebP with PNG fallback, languages on
  demand) and less memory (`5b89a09`, `32b530e`, `d071ec4`).
- **Platforms/releases**
  - Playgama build on Bridge v2 with its telemetry (`6f612aa`, `5c8c4f3`).
  - iOS hot updates of the web layer from hk-ota.gamestao.com (`97057ff`).
  - iOS 1.0 (22) and the ad-free card submitted to App Review (`c3ae0e1`).
  - A Newgrounds build (`81b1aee`).
- **Backend**: in-run perf telemetry (`0dfa366`); each event numbered and kept once (`c63aa50`);
  `tools/launch_check.mjs` compares an upload's first hours (`0af6559`).

## Engine 37 — 2026-10-13 to 2026-10-14

- **Meta**: welcome gifts, patrol after the first run, level-1 training and a lobby hint (`aa47fd5`).

## Engine 36 — 2026-10-12 to 2026-10-13

- **Gameplay**: the opening crowd as weak as the wave's own horde; the rim only on elites (`21e72cd`).

## Engine 35 — 2026-10-12

- **Gameplay**: a livelier opening: a denser first wave, visible first picks, mob rims and a kill
  punch (`4dbce3f`).
- **Content**: Vietnamese, Turkish, Thai and Indonesian (`2b8beb3`).

## Engine 34 — 2026-10-06 to 2026-10-12

- **Gameplay**: gems past the cap follow the fight; elites walk into view before the relic can lock
  on (`13a30ac`); fast-forward at double speed (`61b33eb`); an unfinished run can be resumed (`42c2c64`);
  card lock on level-up and shrine choices (`ab7b0db`).
- **UI**: portal or rolled dice names, painted lobby art; the hero swings the staff, knocks the fish,
  throws the bowl; calm screens at 30 fps and saver on low battery (`4fc20db`, `a0434d8`, `e9cdea9`).
- **Backend**: retention dashboard at `/dash` (`0073ba8`); stats by device, browser and country (`dafd617`).
- **Platforms/releases**
  - iOS steps 1-5: the Capacitor shell and release workflow, Game Center nickname, AdMob with
    Google's consent form, the ad-free card (StoreKit 2), live ad units and the listing (`8e0bbc7`,
    `41f65f5`, `f57a960`, `0973971`, `7419e5b`, `3bed01b`); first build 1.0 (4) on App Store Connect (`c90e8e0`).
  - CrazyGames Basic Launch rules: no ad offers or banners, rewarded offers pay without an ad (`da78e10`, `76fc707`).
  - Privacy: ask in the EEA, tell everyone else once, a policy page (`96e8fe1`).

## Engine 32 — 2026-10-06

- **UI**: the Rulai Palm falls from the sky; Halo Beam drawn as cones, then back to beams (`fa21a18`, `1067852`).
- **Tooling**: CI deploys the backend before the web build (`ed1ef84`).

## Engine 31 — 2026-10-06

- **Gameplay**: pacing: spawns ahead of a running hero, an elite every 5th wave, mid-bosses on waves
  20 and 35 (`3ad93a5`).
- **Content**: German, French, Spanish, Italian, Portuguese, Polish, Russian, Japanese and Korean;
  problem reports with a replay from the pause panel (`3ad93a5`).

## Engine 30 — 2026-10-05

- **Gameplay**: a harder curve, so a first chapter 1 run is lost in 5-10 minutes (`56e51a1`).

## Engine 29 — 2026-10-05

- **Gameplay**: stillness: standing still 0.5 s enters Zen, relic attacks started in it hit harder (`86d9e15`).
- **Backend**: analytics and leaderboards (`server/`), a Ranks panel, results show the run's place,
  a Cloudflare tunnel (`abb732c`, `239ac64`, `3667f29`).
- **Platforms**: CI runs `npm run check` on every push and builds the web to h.gamestao.com (`7f8d858`);
  lobby banner ad; WeChat share (`1ce92d0`, `cc298c4`).

## Engine 28 — 2026-10-05

- **Content**: the fat monk and the little novice, bought with jade (`4d69dfc`); story lines around
  bosses; boss music; 27 achievements (`90beb98`, `02dc25a`, `5f5581c`).

## Engine 27 — 2026-10-05

- **Gameplay**: hard mode: the five chapters again after chapter 5, with their own progress and better pay (`9253d28`).

## Engine 26 — 2026-10-05

- **Gameplay**: boss arena, homing relic, chapter ramp and grit (`cc923a5`).

## Engine 25 — 2026-10-04 to 2026-10-05

- **Gameplay**: chapter difficulty retuned against whole player journeys (`34d943c`).
- **UI/content**: first-run move hint, settings with volume and graphics quality, recorded sound
  effects and music, the logo, store covers (`635d69a`, `4bd5549`, `5e5797a`, `663579b`).
- **Tooling**: `?autoplay` and `?record` for store videos (`26df55b`).

## Engine 24 — 2026-10-04

- **Content**: chapter 5, Demon Peak: fallen monks behind gongs, shadows, elite pairs, the empowered
  Judge and the Inner Demon (`3e1ad4d`).
- **Meta/economy**: shop chests, patrol idle income, daily tasks (`5dc075f`); a sound cue per sim event (`aafe774`).

## Engine 23 — 2026-10-04

- **Content**: chapter 4, the Ghost Market: paper effigies, lantern ghosts, long-tongue ghosts, the
  shielded door god, the empowered Bone Witch and the Underworld Judge (`b5526dd`).

## Engine 22 — 2026-10-04

- **Content**: chapter 3, the Snow Pass: ice wraiths, wolf packs, the howling wolf leader, the
  empowered carp and the Bone Witch (`20af30e`).

## Engine 21 — 2026-10-04

- **Meta/economy**: gear and training: drops, merging, the Gear and Train tabs; their stats enter a
  run with a new attack stat (`b268141`, `e89002a`).

## Engine 20 — 2026-10-04

- **Gameplay**: chapter 2 eased (toads rarer, the empowered abbot rests longer) (`73f5a8a`).

## Engine 19 — 2026-10-03 to 2026-10-04

- **Content**: chapter 2's boss, the Black Carp King (`79233ce`); the misty marsh ground, mist and
  final mob art (`53cf1f9`, `0318e4d`).

## Engines 14-18 — 2026-10-03

- 18: chapter 2's mid-boss, the empowered Fallen Abbot (`84cbf74`).
- 17: chapter 2's elite, the toad king (`af8eba7`).
- 16: chapter 2's mobs: water ghosts and toads (`d78eccb`).
- 15: the twin big jiangshi mid-boss (`8633400`).
- 14: chapter 1 enemy kinds: fox runners, wisp swarms, the charging big jiangshi elite (`34bb975`).

## Engines 9-13 — 2026-10-02 to 2026-10-03

- 13: the sutras: Lotus Steps, Halo Beam, Lion's Roar and Focus (`2ecb6aa`).
- 12: karma, and the alms bowl relic with its Bottomless Bowl awakening (`22b92fd`).
- 11: the prayer beads relic and its 108 Beads awakening (`27c58f3`).
- 10: the wooden fish relic and its Stunning Bell awakening (`4d8103a`).
- 9: the staff relic, its Ruyi Staff awakening and the lobby relic choice; the Codex tab (`1d9584f`, `34d6b90`).

## Engines 1-8 — 2026-10-01 to 2026-10-02

- 8: evolutions and the cuju awakening; HUD build strip and item icons (`6dd89b0`, `49a5cf8`).
- 7: shrines on waves 5, 15, 25, 35, 45: heal, insight, offering (`1709fd5`).
- 6: balance pass: mob health by wave, balance bots (`af2f74e`).
- 5: spells Golden Bell and Flying Cymbals (`40edcaa`).
- 4: in-run levelling: experience, pick 1 of 3, first spells and passives (`0d9ca5f`).
- 3: chapter waves, hero health, death and revive (`2e6d928`).
- 2: fixed point at 1000 per world unit; the framework: lobby, results, run HUD, string tables,
  versioned save, CrazyGames host (`1646148`, `d7c9708`).
- 1: logic split from drawing: the deterministic 30 Hz engine package, which the client draws (`e5b97a2`).
