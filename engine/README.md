# @hk/engine: the simulation

All game logic lives here: a deterministic simulation stepped at a fixed **30 Hz**, fed only
by player commands. The client (`client/src/game`) only draws it. The split follows the
sibling project daydayup (`engine/`, `design/06-netcode-determinism.md`, `design/08-simulation-core.md`).

## Why

- **Lockstep later, for free.** Same config + same commands give the same state on every
  machine, so online play only has to exchange inputs (a frame relay server, like daydayup's
  `FrameBroadcast`), not state. Single player runs the same `Engine.step` with a
  `LocalInputSource`.
- **Replays and bug reports** are a seed, a config and a command list.
- **Runs survive a restart.** `snapshot.ts` freezes the state as plain data and restores an
  engine that steps on exactly as before, so a player who left mid-run can go on next launch.
- **Frame-rate independent.** A 120 Hz phone and a 30 fps saver mode run the same game.

## Shape

- `Engine` steps the systems in `STEP_ORDER`: input, player movement, horde, emerge (mobs
  climbing out of the ground), elite, boss, affixes (the elites' and bosses' extra rules), shots,
  kicks, balls, flyers, rings, beads, bowls, spells, threats, contact, drops, build, waves, spawns,
  arena. The
  order is part of the contract (`stepOrder` in `Engine.test.ts`).
- `RunConfig.waves` > 0 runs a chapter (`systems/waves.ts`): the horde grows each wave, elites
  and bosses arrive on their waves, the hero has health and can go down, and `state.outcome`
  turns `won` (the last boss fell, or the mid-boss of a run that ends on a mid-boss wave, like
  the daily's 20) or `lost` (every hero down). A `revive` command brings a
  downed hero back. Mobs have health that grows with the wave (`mobHp`) and come back with the
  current wave's health when they fall. `waves: 0` is the sandbox for stress tests: fixed
  horde dying in one hit, no death, no levelling.
- `RunConfig.mutator` bends one rule for a challenge run (`mutators.ts`): more elites, a faster
  horde, or a fragile hero with double XP.
- The build (`content.ts`, `systems/build.ts`): experience fills levels; each level-up deals
  three cards (relic level, a spell, a passive) into `player.offer` and the sim stands still
  until a `pick` command takes one. Passives are a modifier stack read through `stat()`.
  Shrine waves (`SHRINE`) put the three shrine cards (heal, insight, offering) into the same
  offer; `player.offerings` counts the offerings won.
- Experience gems (`systems/drops.ts`): a kill drops one, merged per cell and capped; resting
  gems in a hero's magnet radius fly to him (`systems/pickup.ts`), and every wave's end sweeps all the gems left on
  the field to the nearest standing hero, so a long run's field never fills with them.
- `SimState` is plain data in ordered arrays. Every moving body keeps the position it had at
  the start of the last tick (`px`, `py`), so the view interpolates between ticks.
- `PlayerCommand` is `{ owner, tick, moveBrad, moveMag, revive?, pick?, kick? }`: the stick as an integer angle
  (65536 per turn) and a 0..255 magnitude. A player who sends nothing holds the last command.
- `InputSource.take(tick)` hands the engine a tick's commands; returning `null` means "not
  known yet" (a network stall), and the engine waits.
- `SimEvent`s are the only channel to the view: kicks, hits, deaths, slams, pickups, casts,
  waves, the hero going down and coming back, the chapter cleared.

## Module structure

The engine's modules import each other one way only: `npm run check:cycles`
(`build/checkCycles.mjs`, part of `npm run check`) fails on any loop of run-time imports among
them, and holds `client/src` and `server/src` to the same rule. Type-only imports are erased by the compiler and a dynamic `import()` runs after loading, so
both are left out (`-- --types` and `-- --lazy` show them too; `config.ts` and `foes.ts` share
types that way). Roughly, from the leaves up:

- Data and helpers: `math/`, `config.ts`, `content.ts`, `state.ts`, `events.ts`, `mutators.ts`.
- Rules modules the systems read: `systems/horde.ts` (the shared walk, spawn points, the
  nearest hero), `systems/waves.ts` (the wave tables and health curves), `systems/drops.ts`
  (dropping and resting gems), each map's mob module (`temple.ts`, `bog.ts`, `frost.ts`,
  `market.ts`, `peak.ts`, …) and `systems/still.ts`, which asks every map whether a mob holds
  its ground.
- Steps that only `Engine.ts` (or another step) calls, kept apart so they may reach everything
  below them: `hordeStep.ts` (the horde's tick, calling each map's own step), `marketStep.ts`
  and `peakStep.ts` (those maps' steps, which hurt heroes through `players.ts`), `pickup.ts`
  (gems flying to the hero, which reads the build that itself pulls gems) and `waveStep.ts`
  (a wave's start and tick, which spawns every map's mobs and the bosses).
- `Engine.ts` on top; `index.ts` is the public face.

When a new import would close a loop, move the function that needs it up into a step module
(or the shared table down into a leaf) rather than reaching back.

The client imports the engine two ways. The run's code (`client/src/ui/shell/run/runKit.ts` and
what it reaches) takes the barrel, `@hk/engine`. Everything the lobby's first screen reaches takes
only types from the barrel (`import type`) and values from the module that holds them
(`@hk/engine/content`, `@hk/engine/chapters`, ...): one value from the barrel pulls the whole
simulation into the first screen's script (`check:firstload`). `ENGINE_VERSION` comes to the
lobby as `client/src/engineVersion.ts`, a build-time constant read from `Engine.ts`.

## Rules (enforced by `determinismLint.test.ts` and `Engine.test.ts`)

- **Integers only in the state.** Positions in FP (`FP = 1000` per world unit), times in
  ticks. Divide with `Math.trunc`. `hashState` throws on a non-integer.
- **No transcendental maths**: no `Math.sin/cos/atan2/hypot/sqrt/exp/pow`, no `**`. Use
  `sinB/cosB/atan2B` (table-based, `math/trig.ts`) and `isqrt`/`dist` (`math/fixed.ts`).
- **No `Math.random`, no clocks.** Randomness comes from the seeded `Prng` streams in the state
  (one per concern: `ai`, `combat`, `drop`, `spell`, `cards`).
- **No imports from outside the engine** (no Pixi, no DOM, no client code). The engine's
  tsconfig has no DOM lib.
- **Iterate arrays, not Maps or Sets**, and no `for…in` or `Object.keys/values/entries`:
  their order is insertion order, which a snapshot does not keep. Every `.sort` needs a
  comparator with a last tiebreak. The lint's allowlist names each exception and why.
- **Floats only at the input edge** (`quantizeMove`), which the sim never calls.
- **A rules change changes the golden hash** in `Engine.test.ts`: bump `ENGINE_VERSION` and
  record the new value on purpose.

Tuning numbers sit in `config.ts` (the build's in `content.ts`), converted once at load into FP per tick and whole ticks.

## Balance bots

`bot/` holds bots that play whole chapters through ordinary commands: `skilled` steps to the
open side at once, `casual` 0.4 s late, `still` never moves, `straight` outruns the horde in one
direction and `circle` kites it round one loop (bot/bot.ts).
`npm run balance [-- runs [style ...] [relic] [sutras | sutras=roar,focus] [ch=N] [bonus=…] [monk=…] [wide] [tech=…] [form=1|2] [ins=…]]`
(from the repo root; each option is explained at the top of `build/balance.mjs`)
plays seeds 1..runs per style and prints, per run, the wave reached, level, health at every tenth wave, how long each elite
and boss lived and the final build. Run it after any tuning change; the targets are in
`docs/design.md` ("Difficulty").

## Not done yet

- Online: a `NetInputSource`, the relay server, checkpoint hash exchange, local prediction of
  the own hero (daydayup's `LocalPredictor`). The plan for two-player co-op is `docs/coop.md`.
- The golden hash is checked in Node and Chromium (2026-10-18, Chrome 152, all nine cases of
  `Engine.test.ts` run in the page through Vite's `/@fs/` imports), and every daily challenge run is
  a cross-runtime check: the server re-simulates the device's replay in Node and files a problem
  report on a mismatch. Safari and WeChat's iOS JavaScriptCore are untested: play a daily on an
  iPhone against a dev server (`npm run dev -w client -- --host`, `?api=` the PC's LAN address with
  `npm run dev -w server`) and look for a problem report from "server re-simulation" (the server
  also logs "challenge run refused"), or paste the golden cases into Safari's Web Inspector console.
