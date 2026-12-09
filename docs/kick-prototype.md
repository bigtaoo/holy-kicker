# Holy Kick: prototype plan

Status: **in every run since engine 62** (E5, ships in the big update aimed at Monday 2026-12-14; kept 2026-12-07). The
`?kick` switch and `RunConfig.kick` are gone, and each monk fills and throws it his own way (the
last section). Below is the prototype's plan and record (2026-11-18), kept as written. The goal is
one move no other horde survivor has, which the player triggers and gets better at, and which the
cover and the video can show.

The sections up to "Steps" are the plan. Where they differ from "As built" (no `ENGINE_VERSION`
bump, the event names, full at 40, no left click yet, the charge on the HUD's bead ring), "As built" wins.

## The feel we want

The monk winds up and kicks one enemy so hard that it flies off as a projectile, bowling through
the crowd behind it. Every enemy it hits takes damage; one that falls flies on in turn, so a
well-placed kick chains through a column of the horde. In the arena a body that meets a wall bursts
against it and hurts everything close. The skill is positioning: stand so the crowd lies behind the
target, then kick.

Three tests decide whether it stays (play ten arena runs each, then the bot numbers below):

1. It is the thing you want to press, not a chore: kicks are used when ready, not forgotten.
2. A good kick reads at a glance: a line of bodies flying, a burst on the wall, a number that grows.
3. It does not replace the build: spells still carry the run, the kick is the moment of play.

## Input

- **Desktop:** Space or a left click. Hover steering (`hoverSteer.ts`) uses only the pointer's
  position, so a click is free.
- **Touch:** a quick tap anywhere (down and up within about 180 ms, moved less than the stick's dead
  zone). Dragging is still the stick, so one thumb plays both. No on-screen button in the prototype.
- **Engine:** `PlayerCommand.kick?: boolean`, a one-shot like `revive` and `pick` (`engine/input.ts`).
  It is ignored while the kick is not ready. Replays and lockstep carry it unchanged.

## Readiness

- A meter of **kick charge** fills with kills (say 1 per kill, full at 25). When it is full the kick
  is ready, with a glow on the monk and a ring on the HUD. A cooldown would ask for nothing; kills
  reward playing aggressively.
- One charge in the prototype. Stacking up to 2 or 3 is a later knob, and a card could raise it.

## Simulation (engine)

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

## View (client)

- The monk's kick pose (hero_tao.json "kick"), held a beat longer with a hit-stop of about 60 ms
  on contact. A flyer is the mob's own frame spinning with a short smear and an ink trail. Each hit
  flashes white, and the screen shakes a little on a wall slam.
- A chain counter over the hero (×2, ×3 …) in the display font. The scale follows `effectHeat`, as
  the damage numbers do, so late waves keep only the big ones.
- Sound: one heavy kick cue, a rising pitch per chain step, one slam.
- Both layouts: the charge ring sits on the HUD's level bar in portrait and beside the portrait in
  landscape.

## Bot and balance

- The bot (`engine/bot/bot.ts`) kicks when charged, if at least N mobs lie within a 20° cone
  behind the target, or at once with a flag. It reports kicks, chain lengths and the damage share.
- Arena: compare the average waves reached and the time survived with and without the kick (bot,
  200 runs each). Pick `KICK.damage` and the charge so the kick is 10–20 % of the damage dealt and
  the waves reached move by less than a wave. The kick has to feel strong, not carry the run.
- If it is kept for chapters, run the same check on chapters 1, 3 and 5 against the current curve
  (docs/design.md "Pacing targets").

## Steps

1. Engine: `KICK`, `kick` input, charge, flyers, chain, wall slam, events, plus tests (determinism,
   bounded chain, arena slam, a replay that round-trips). About a day.
2. View and input: tap/Space, flyers, hit-stop, counter, ring, sound. About a day.
3. Play it yourself in the arena (`?direct&arena&kick`). Tune by feel, then the bot numbers.
4. Decide: keep it (chapters too, a card or two that build on it, the cover and video redone around
   it), rework it, or drop it. Dropping it costs nothing: only `?kick` runs have it.

## As built

- Engine: `engine/kick.ts` (`KICK`, `Flyer`, the charge), `engine/systems/holyKick.ts` (kick, flight,
  chain, burst), events `kickReady`, `holyKick`, `kickChain`, `kickBurst`, `kickEnd`. The chain is
  bounded by `KICK.bodies` (bodies from one kick) and `KICK.pierce` (mobs one body flies through);
  an elite or the boss stops a body and makes it burst. `Player.kickDealt` tallies the kick's damage.
- Input: Space (`platform.onKey`) and a tap of under `TAP_MS` that never leaves the stick's dead zone
  (`dragStick.ts`). A left click is not wired yet; a tap on a HUD button may also kick.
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

### Bot numbers (arena, skilled bot, no gear, 16 seeds)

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

## Open questions

- Should the kick also cancel the auto-kick's cooldown, or stay separate? Separate is easier to read.
- The fat monk and the novice: the same kick with a different look, or one each? Answered in
  engine 62: one each (below).
- Corgi theme: the same mechanic as a tackle. The look decides.

## Engine 62: one kick per monk

The kick is in every run (`RunConfig.kick` is gone), and each monk fills and throws it his own way
(`engine/kick.ts` `MONK_KICK`, docs/content.md "Monks"). Belly Bounce and Light Feet were dropped
for it: they hardly fired (a fat monk bot took 4–27 blows a run).

- **Kicker, Clean Strike**: a crit kill fills 2 (`critFill`); the line kick, which can crit.
- **Fat monk, Belly Bump**: a kill within 320 of him fills 2 (`near`, `nearFill`); his kick throws
  the 12 nearest mobs within 360 straight out from him, 700 far, each through 4, as kicked bodies.
- **Novice, Flying Kick**: every 150 of ground run fills 1 (`runStep`); his kick flies him 900 along
  the aim in 0.4 s, untouchable, pushing aside and hitting each mob within 110 of his path; an elite
  or the boss stops him. He stays untouchable 1 s after landing (`dashGuard`): with 0.2 s, 41 % of
  the blows he took came within 1.5 s of a landing (he lands inside the horde) and chapter 1 casual
  was 0/24 (1 s: 15/24).

Each monk's **lean** (`MONK_LEAN`, content.ts) is the cards his kick feeds or that keep him alive,
one lean per card: the kicker Wrath, Thunder Fire, Wisdom Eye and the relic (crit kills, many at
once); the fat monk Golden Bell, Buddha Palm, Iron Head, Halo Beam and Lion's Roar (blows near
him); the novice Arhat Legs, Lotus Steps, Incense Ring and Alms Rice (running, and healing for a
frail runner). The bot adds `MONK_WANT` (12) to them, a tilt within its 0–24 pick noise: at 20 the
lean beat the bot's sense of a good card, and a weak lean cost its monk up to 9 wins in 24. The
card hint follows the bot, so it points a player at them too. The novice's health went from −30 %
to −20 % with his kick (he takes the horde's blows going through it).

### Bot numbers (wins of 24, casual / skilled, chapter gear from the journey's templates)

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
