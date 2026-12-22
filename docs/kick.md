# Holy Kick

Status: **in every run since engine 62** (E5), one kick per monk, balanced in engine 63 (E6); both
ship in the big update aimed at Monday 2026-12-14. Decided on 2026-12-07 that it stays. It is the
one move no other horde survivor has: the player triggers it and gets better at it, and the cover
and the video can show it.

This document has two parts: **Current design**, the kick as built now, and **History**, the
prototype's plan (2026-11-18) and the bot numbers behind each change, kept as written. Where the
history and the current design differ, the current design wins.

## Current design

### The feel

The monk winds up and kicks one enemy so hard that it flies off as a projectile, bowling through
the crowd behind it. Every enemy it hits takes damage; one that falls flies on in turn, so a
well-placed kick chains through a column of the horde. In the arena a body that meets a wall bursts
against it and hurts everything close. The skill is positioning: stand so the crowd lies behind the
target, then kick.

Three tests decide whether it stays (play ten arena runs each, then the bot numbers below):

1. It is the thing you want to press, not a chore: kicks are used when ready, not forgotten.
2. A good kick reads at a glance: a line of bodies flying, a burst on the wall, a number that grows.
3. It does not replace the build: spells still carry the run, the kick is the moment of play.

### As built

- Engine: `engine/kick.ts` (`KICK`, `Flyer`, the charge), `engine/systems/holyKick.ts` (kick, flight,
  chain, burst), events `kickReady`, `holyKick`, `kickChain`, `kickBurst`, `kickEnd`. The chain is
  bounded by `KICK.bodies` (bodies from one kick) and `KICK.pierce` (mobs one body flies through);
  an elite or the boss stops a body and makes it burst. `Player.kickDealt` tallies the kick's damage.
- Input: Space (`platform.onKey`), a finger on the HUD's bead ring (`DragStick.kickAt`, kicks at once
  and never takes the stick), a quick tap of a second finger while the stick is held, and a tap of
  under `TAP_MS` that never leaves the stick's dead zone (`dragStick.ts`). A left click is not wired
  yet; a tap on a HUD button may also kick.
- View (`client/src/game/kickView.ts`): the charge shows on the HUD alone, as a ring of twelve
  beads round the ball in the lower corner on the thumb's side, lit gold as it fills and glowing
  when ready (`client/src/ui/hud/hudKick.ts`; docs/art-direction.md section 12). A charge ring at the
  hero's feet came first and was dropped on 2026-12-08: when full its pulsing ellipse sat over his
  legs, under his health bar and among the damage numbers, where the beads count twelve clear steps
  in a fixed place; the chain counter reuses `gear.count` ("×{n}"); 60 ms
  hit-stop, shake, rings. Sounds reuse cues: bell when ready, slam on the kick, thump per chain step,
  boom on a burst.
- Bot (`engine/bot/kickAim.ts`): `bot.kick` = `aim` (kicks when a line of the horde lies behind the
  target), `now` or `never`; `?autoplay` kicks too.

Gamepad: X throws it as Space does, and both are rebindable (design.md "Controls").

### One kick per monk (engine 62)

The kick is in every run (`RunConfig.kick` is gone), and each monk fills and throws it his own way
(`engine/kick.ts` `MONK_KICK`, docs/content.md "Monks"). Belly Bounce and Light Feet were dropped
for it: they hardly fired (a fat monk bot took 4–27 blows a run).

- **Kicker, Clean Strike**: a crit kill fills 2 (`critFill`); the line kick, which can crit.
- **Fat monk, Belly Bump**: a kill within 320 of him fills 2 (`near`, `nearFill`); his kick throws
  the 12 nearest mobs within 360 straight out from him, 700 far, each through 4, as kicked bodies.
- **Novice, Flying Kick**: every 150 of ground run fills 1 (`runStep`); his kick flies him 900 along
  the aim in 0.4 s, untouchable, pushing aside and hitting each mob within 110 of his path; an elite
  or the boss stops him. He stays untouchable 1 s after landing (`dashGuard`; 1.5 s from engine 64):
  with 0.2 s, 41 % of the blows he took came within 1.5 s of a landing (he lands inside the horde)
  and chapter 1 casual was 0/24 (1 s: 15/24).

Each monk's **lean** (`MONK_LEAN`, content.ts) is the cards his kick feeds or that keep him alive,
one lean per card: the kicker Wrath, Thunder Fire, Wisdom Eye and the relic (crit kills, many at
once); the fat monk Golden Bell, Buddha Palm, Iron Head, Halo Beam and Lion's Roar (blows near
him); the novice Arhat Legs, Lotus Steps, Incense Ring and Alms Rice (running, and healing for a
frail runner). The bot adds `MONK_WANT` (12) to them, a tilt within its 0–24 pick noise: at 20 the
lean beat the bot's sense of a good card, and a weak lean cost its monk up to 9 wins in 24. The
card hint follows the bot, so it points a player at them too. The novice's health went from −30 %
to −20 % with his kick (he takes the horde's blows going through it).

### Engine 63 changes

Three fixes after engine 62, numbers before code (2026-12-09):

- **Kicker: crit chance +20 %** (`MONK_STATS.kicker`). He won fewest of the three from chapter 8
  on. Crit feeds both his Clean Strike (crit kills fill 2) and his Wrath lean. Tried at chapters
  8 / 12 / 16 / 20, casual / skilled, against 4/10, 4/10, 6/15 and 7/9 before:

  | variant | ch 8 | ch 12 | ch 16 | ch 20 |
  | --- | --- | --- | --- | --- |
  | crit +10 | 6/14 | 5/11 | 6/12 | 7/10 |
  | crit +15 | 5/14 | 8/12 | 10/11 | 6/9 |
  | attack +15 | 2/12 | 7/10 | 7/11 | 7/9 |
  | `critFill` 3 | 6/13 | 3/11 | 7/13 | 4/7 |
  | health +25 | 7/10 | 5/11 | 8/14 | 8/11 |
  | crit +15, health +15 | 6/15 | 8/12 | 11/12 | 6/11 |
  | **crit +20** | 6/15 | 8/11 | 8/14 | 8/13 |

- **Fat monk: the Golden Bell in his opening.** The opening deals from `OPENING_DEAL.spells`, then
  the monk's lean spells outside the sutras (`openingSpells`, systems/build.ts). Only the fat
  monk's Bell was missing from the deal. His bot now takes it in 60 % of runs, against 32 % for the
  other two (40 % / 32 % before). With the novice's Lotus Steps also in his opening, the novice lost
  wins, so the sutras' spells stay out. The Bell made the fat monk stronger, and cutting his health
  to +35 % or +25 % did not take that back: chapters 3 / 8 / 12 / 16 / 20 casual went
  12 / 7 / 18 / 18 / 17 at +50 %, 11 / 5 / 18 / 18 / 17 at +35 % and 11 / 4 / 15 / 17 / 17 at +25 %.
  He keeps +50 %.
- **Novice: the flying kick deals 600 % of a hit** (`MONK_KICK.dashDamage`, twice the line kick's
  `KICK.damage`). Its share of his damage, chapters 1 / 8 / 16 / 20 casual, went from
  10.5 / 4.7 / 6.6 / 1.7 % to 14.2 / 7.1 / 11.3 / 2.9 %. The kicker's is 14.4 / 8.6 / 11.2 / 2.9 %.
  1000 % (17 / 8.5 / 17 / 4.4 %) or 600 % with a radius of 150 (19 / 9.4 / 16.1 / 4.1 %) would have
  made the novice's kick the strongest of the three.

### Engine 64 changes

The three monks closer together chapter by chapter (2026-12-10). On engine 63 one monk often won a
chapter 3 to 5 times as often as another (chapter 3: 18 / 6 / 5 casual), and the kicker and the novice
fell to 0–1 wins in 24 in chapters 8 and 12. Each fix gives a monk what his kick lacked; the fat
monk's numbers, speed and kick stay as they were.

- **A guard after every kick.** The fat monk's ring and the novice's landing were the only kicks
  that left their monk some breath; the kicker's line kick only hurt. Now the kicker stands
  untouchable 2 s after his kick (`MONK_KICK.kickGuard`), the fat monk 2 s after his ring
  (`ringGuard`), and the novice 1.5 s after landing (`dashGuard`, 1 s before). Casual / skilled,
  each change alone on engine 63:

  | variant | ch 3 | ch 5 | ch 8 | ch 12 | ch 16 | ch 20 |
  | --- | --- | --- | --- | --- | --- | --- |
  | kicker, kick guard 1 s | | | 4/7 | 2/5 | 6/13 | 2/6 |
  | kicker, kick guard 1.5 s | 23/24 | 21/23 | 8/15 | 6/8 | 8/14 | 3/5 |
  | kicker, **kick guard 2 s** | | | 15/21 | 4/12 | 11/15 | 3/11 |
  | fat, ring guard 1 s | 8/12 | 10/14 | 4/12 | 4/10 | 15/16 | 10/6 |
  | fat, **ring guard 2 s** | 14/17 | 16/19 | 6/14 | 9/13 | 16/20 | 9/11 |
  | novice, **landing guard 1.5 s** | 14/22 | 8/16 | 4/8 | | | |

  The fat monk's ring guard 2 s is all he gets (attack +10 % or speed −10 % instead of −15 % did
  less: chapter 3 / 5 casual 8 / 9 and 6 / 8).
- **Kicker: the kicked body flies at a boss**, when one is up, instead of straight on from him, and
  his bot kicks at once then. His crit chance goes from +20 % to +10 % (the guard does the rest).
  With these he won chapters 3 to 16 easily but chapter 20 only 3 / 9: of the three he has the least
  health, and he fell in the late horde after the judge (2.8 k damage taken a lost run, against the
  fat monk's 6.0 k and the novice's 7.1 k). Health or a lean card did not reach chapter 20; health
  back a second did (`MONK_STATS.kicker` regen, per mille of his health):

  | variant (on kick guard 2 s, crit +10 %) | ch 8 | ch 12 | ch 16 | ch 20 |
  | --- | --- | --- | --- | --- |
  | as it is | 13/17 | 9/11 | 15/18 | 3/9 |
  | kick guard 1.5 s | 5/12 | 7/10 | 12/17 | 4/8 |
  | health +20 % | 16/19 | 12/12 | 16/18 | 4/9 |
  | Alms Rice in his lean instead of the relic | 13/15 | 14/13 | 16/19 | 4/9 |
  | guard +40 % (Focus's second half) | 15/17 | 11/16 | 18/17 | 5/12 |
  | regen 8 | 17/21 | 13/15 | 17/21 | 8/12 |
  | **regen 5** | 17/20 | 12/13 | 17/19 | 8/9 |
  | regen 5, crit +5 % | 14/17 | 3/14 | 14/16 | 6/11 |

- **Novice: no health paid.** With the longer guard, his health −20 % → 0 % (−10 % first): chapters
  3 / 5 / 8 casual went 14 / 8 / 4 at −20 %, 19 / 10 / 4 at −10 % and 19 / 13 / 8 at 0 %.

- **The ladder takes the speed-up back.** On engine 63's ladder these changes took the casual
  journey's chapter-20 clear (`npm run journey -- casual days=120`, now with `monk=`) from day 59.5
  to day 22.5 for the kicker (10 seeds, 17–32), 17 for the fat monk (14–19) and 24 for the novice
  (21–29). Mob health took it back, chapter 1 untouched, the factor reached by chapter 5 and ramped
  in over chapters 2–4 (kicker, 6 seeds): ×1.6 about day 33, ×2.0 day 48 (42–61), ×2.5 day 62
  (55–73). Shipped ×2.4 (10 seeds a monk):
  kicker day 61 (49–68), fat monk 25.5 (21–30), novice 45 (36–50). The fat monk was the quickest on
  engine 63 too; the ladder is set by the kicker.

The bot numbers for every chapter: docs/changelog.md "Engine 64".
Still open: the novice in chapter 12 (3 / 11). Of his 21 lost casual runs, 9 end at the carp (the
final boss, unbeaten) and 11 after the turtle; his flying kick crosses the horde and does little to
one big body. More health or guard moved chapters 5 to 8 and not 12, so the answer would be a change
to his kick against bosses.

### Still open

- Should the kick also cancel the auto-kick's cooldown, or stay separate? Separate is easier to read.
- Corgi theme: the same mechanic as a tackle. The look decides (the corgi is frozen since 2026-12-03).
- A left click does not kick yet.

## History

### Prototype plan (2026-11-18)

The plan as written. It ran only behind the dev switch `?kick` and `RunConfig.kick`, both gone
since engine 62. Where it differs from "As built" (no `ENGINE_VERSION` bump, the event names, full
at 40, no left click, the charge on the HUD's bead ring), "As built" wins.

#### Input

- **Desktop:** Space or a left click. Hover steering (`hoverSteer.ts`) uses only the pointer's
  position, so a click is free: it kicks when held up to half a second with the mouse at rest, or let go
  within 180 ms while it moves (2026-12-22; it had a finger's rules, so an unhurried click, or one made
  while steering, did nothing).
- **Touch:** a quick tap anywhere (down and up within about 180 ms, moved less than the stick's dead
  zone), so one thumb plays both. The bead ring is a button: a finger landing on it (or a little
  past it) kicks at once and never starts the stick there, which used to cover the ring and turn a
  slow tap into a step (2026-12-16, found on WeChat). A second finger's quick tap kicks while the
  first one steers.
- **Engine:** `PlayerCommand.kick?: boolean`, a one-shot like `revive` and `pick` (`engine/input.ts`).
  It is ignored while the kick is not ready. Replays and lockstep carry it unchanged.

#### Readiness

- A meter of **kick charge** fills with kills (say 1 per kill, full at 25). When it is full the kick
  is ready, with a glow on the monk and a ring on the HUD. A cooldown would ask for nothing; kills
  reward playing aggressively.
- One charge in the prototype. Stacking up to 2 or 3 is a later knob, and a card could raise it.

#### Simulation (engine)

- **Target:** the nearest living mob in the hero's facing half within `KICK.reach`, else the nearest
  in any direction. It flies straight away from the hero, so the hero aims by where they stand.
- **Flyers:** a new ordered list `s.flyers` (`Flyer extends Body`: kind, vx, vy, travel, hits,
  depth). The kicked mob is downed the usual way (`downMob`, so it drops its gem and respawns into
  the horde: the mob count and the wave's kill count are unchanged). A flyer is spawned at its spot
  with its look (`kind`) for the view.
- **Flight:** each tick a flyer moves `KICK.speed` and looks up mobs within `KICK.radius` in the
  spatial grid (`grid.ts`, as the ball does). Each mob hit takes `KICK.damage` percent of the hero's
  attack (`damage()` in `combat.ts`, knocked aside, not along). A mob that falls becomes a flyer
  too, `depth + 1`, flying along the same line spread by up to ±15°. Depth stops at `KICK.chain`, so
  a chain is bounded. An elite or boss hit stops the flyer and takes `KICK.bigDamage` plus a stun.
- **End:** after `KICK.range` of travel the flyer drops. In the arena, at the wall (`arena.ts`
  `keepIn` limits), it bursts: `KICK.slamDamage` to every mob within `KICK.slamRadius`.
- **Events:** `kickCharged`, `holyKick` (owner, target, dir), `flyerHit`, `flyerSlam`, and the chain
  length when it ends, for a "×7" callout and for the run_end telemetry.
- **Numbers** in `config.ts` as `KICK`, integers and FP like the rest. `ENGINE_VERSION` +1. The
  snapshot and hash take `flyers` and the charge. The prototype runs only where `RunConfig.kick` is
  on, which only the dev switch `?kick` sets, in the arena or a chapter. Chapter replays and boards are untouched until it is kept.

#### View (client)

- The monk's kick pose (hero_tao.json "kick"), held a beat longer with a hit-stop of about 60 ms
  on contact. A flyer is the mob's own frame spinning with a short smear and an ink trail. Each hit
  flashes white, and the screen shakes a little on a wall slam.
- A chain counter at the hero's shoulder, clear of his face and of the banner over him (×2, ×3 …) in the display font. The scale follows `effectHeat`, as
  the damage numbers do, so late waves keep only the big ones.
- Sound: one heavy kick cue, a rising pitch per chain step, one slam.
- Both layouts: the charge ring sits on the HUD's level bar in portrait and beside the portrait in
  landscape.

#### Bot and balance

- The bot (`engine/bot/bot.ts`) kicks when charged, if at least N mobs lie within a 20° cone
  behind the target, or at once with a flag. It reports kicks, chain lengths and the damage share.
- Arena: compare the average waves reached and the time survived with and without the kick (bot,
  200 runs each). Pick `KICK.damage` and the charge so the kick is 10–20 % of the damage dealt and
  the waves reached move by less than a wave. The kick has to feel strong, not carry the run.
- If it is kept for chapters, run the same check on chapters 1, 3 and 5 against the current curve
  (docs/design.md "Pacing targets").

#### Steps

1. Engine: `KICK`, `kick` input, charge, flyers, chain, wall slam, events, plus tests (determinism,
   bounded chain, arena slam, a replay that round-trips). About a day.
2. View and input: tap/Space, flyers, hit-stop, counter, ring, sound. About a day.
3. Play it yourself in the arena (`?direct&arena&kick`). Tune by feel, then the bot numbers.
4. Decide: keep it (chapters too, a card or two that build on it, the cover and video redone around
   it), rework it, or drop it. Dropping it costs nothing: only `?kick` runs have it.

### Prototype bot numbers (arena, skilled bot, no gear, 16 seeds)


| | waves | seconds | kick share | kicks | chain |
| --- | --- | --- | --- | --- | --- |
| no kick | 68.1 | 1031 | – | – | – |
| first cut (full 25, damage 450, burst 500) | ~72 | ~1090 | 30 % | 311 | 6.7 |
| kick with damage near 0 | 67.1 | 1017 | 0.5 % | 331 | 2.7 |
| **chosen** (full 40, damage 300, burst 300) | 74.4 | 1123 | 14 % | 252 | 5.9 |

The kick itself (the kicked mob's gem, the space it clears) gains nothing; the gain is its damage.
In the endless arena any share that feels strong (10–20 %) also adds about 6 waves (+9 %), so the
"less than a wave" target cannot hold together with it. If the kick is kept, the arena's curve (or
the spells) gives those waves back, rather than the kick going weak.

### Prototype open questions

- Should the kick also cancel the auto-kick's cooldown, or stay separate? Separate is easier to read.
- The fat monk and the novice: the same kick with a different look, or one each? Answered in
  engine 62: one each (below).
- Corgi theme: the same mechanic as a tackle. The look decides.

### Engine 62 bot numbers (wins of 24, casual / skilled, chapter gear from the journey's templates)


| chapter | kicker | fat | novice | engine 61, casual (k / f / n) |
| --- | --- | --- | --- | --- |
| 1 | 17 / 18 | 18 / 22 | 18 / 22 | 12 / 15 / 9 |
| 3 | 19 / 24 | 19 / 22 | 23 / 24 | 15 / 16 / 17 |
| 5 | 18 / 22 | 21 / 21 | 22 / 23 | |
| 8 | 9 / 20 | 11 / 14 | 11 / 20 | 5 / 11 / 11 |
| 12 | 2 / 3 | 4 / 8 | 1 / 9 | |
| 16 | 10 / 16 | 14 / 21 | 17 / 23 | |
| 20 | 1 / 2 | 6 / 6 | 5 / 12 | |

- **Kick share of the damage** (casual, chapters 1 / 3 / 8 / 16 / 20): kicker 16 / 9 / 8 / 12 / 4 %,
  fat 13 / 11 / 12 / 15 / 6 %, novice 11 / 5 / 4 / 7 / 2 %. The novice's flight deals little; its
  worth is the escape and the guard.
- **Never kicking** (chapter 1 casual): kicker 6, fat 13, novice 4 wins of 24 (against 17 / 18 / 18):
  the kick matters most to the novice and the kicker.
- **Builds differ**: each monk takes his lean cards more often than the other two do, by 33 (kicker),
  21 (fat) and 40 (novice) points on average (the fat monk's Golden Bell hardly: 42 % against 38 %;
  his Iron Head 57 % against 25 %); total variation distance of the picks kicker–fat 0.17,
  kicker–novice 0.25, fat–novice 0.19, of the final builds 0.16 / 0.22 / 0.16.
- **Lean against lean** (chapter 8 casual, a monk playing another's lean): fat 11 own, 19 the
  kicker's, 12 the novice's; novice 11 own, 12 / 12; kicker 9 own, 5 the fat's, 2 the novice's,
  8 with no lean. The kicker's lean is the strongest set for anyone (Thunder Fire and Wisdom Eye);
  it went to the weakest monk, who had been 5 / 24 in chapter 8 since before engine 62.
- **The journey** (`npm run journey -- casual days=75`, median chapter-20 clear): engine 61 day 57,
  engine 62 with the old ladder day 44; the speed-up went back into mob health, not the kick
  (`LADDER.hp` x1.07 / x1.15 / x1.22 on chapters 2–4, x1.30 from chapter 5): day 59.5 (10 seeds,
  48–68; playtests.md "Twenty chapters"). The bot numbers above are from before that change.
- Scratch tools, not in the repository: jobs run by a copy of `build/balance.mjs`'s runner with
  `MONK_LEAN`, `MONK_KICK` and `KICK` overrides per job; 24 seeds, 3 monks, 7 chapters, 2 styles.

### Engine 63 bot numbers (wins of 24, casual / skilled, same gear templates as "Engine 62 bot numbers")


| chapter | engine 62 (k / f / n) | monk changes on engine 62's ladder | engine 63 (with the ladder below) |
| --- | --- | --- | --- |
| 1 | 17/18 · 18/22 · 18/22 | 21/23 · 21/22 · 17/22 | 21/23 · 21/22 · 17/22 |
| 3 | 8/17 · 10/13 · 10/18 | 16/20 · 12/16 · 7/19 | 11/22 · 8/15 · 4/17 |
| 5 | 12/16 · 9/13 · 9/15 | 14/17 · 13/15 · 6/17 | 7/14 · 10/12 · 2/16 |
| 8 | 4/10 · 4/12 · 1/8 | 6/15 · 7/14 · 2/13 | 7/10 · 4/12 · 1/9 |
| 12 | 4/10 · 12/15 · 9/16 | 8/11 · 18/21 · 9/15 | 2/8 · 15/17 · 6/13 |
| 16 | 6/15 · 14/17 · 7/18 | 8/14 · 18/19 · 10/18 | 6/13 · 18/20 · 12/16 |
| 20 | 7/9 · 11/14 · 14/18 | 8/13 · 17/14 · 14/18 | 6/8 · 12/14 · 13/18 |
| all, casual | 58 · 78 · 68 | 81 · 106 · 65 | 60 · 88 · 55 |
| all, skilled | 95 · 106 · 115 | 113 · 121 · 120 | 98 · 112 · 111 |

The engine 62 column is engine 62 as shipped, with its ladder. It is not the same as the table in
"Engine 62 bot numbers", which was measured before that ladder.

The middle column shows what the monk changes did on their own. The kicker gained most and the fat
monk more than planned; the novice's wins hardly moved, since his kick deals more but his wins
depend on surviving. The last column adds the mob health that gives the speed-up back, so every
monk wins less at the same gear. In the journey, a player reaches each chapter later and with more
gear.

- **Builds still differ**, and more than before (casual, chapters 1 / 8 / 16 / 20). Total
  variation distance of the picks:
  - kicker–fat 0.181 → 0.280;
  - kicker–novice 0.229 → 0.223 (inside the noise between runs: "Engine 62 bot numbers" measured 0.25);
  - fat–novice 0.195 → 0.274.

  Of the final builds: 0.173 → 0.270, 0.220 → 0.227 and 0.178 → 0.273. Each monk takes his lean
  cards more often than the other two do, by 31 (kicker), 26 (fat) and 33 (novice) points.
- **The journey** (`npm run journey -- casual days=75`, 10 seeds, median chapter-20 clear): engine
  62 day 59.5. With the kicker's crit on engine 62's ladder it was day 48 (37–54). Engine 62 had
  given the kick's speed-up back in mob health, and the crit's goes back the same way: `LADDER.hp`
  again ×1.0625, ×1.125 and ×1.1875 on chapters 2–4, then ×1.25 from chapter 5. Result: day 59.5
  (47–68).
  The journey plays only the kicker, so the other two monks' changes do not reach it.
- Scratch tools as in "Engine 62 bot numbers", with `LADDER` added to the overrides.
