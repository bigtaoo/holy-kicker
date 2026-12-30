# Roadmap

What is built, what is in flight, and what waits. The work is split into **lines**: engine (E), UI
and art (U), meta and live ops (M), server and tools (S), docs and release (D). Each piece is named
the way the sessions name it (E3, U3, M2 …). This page links to the detailed designs and does not
repeat them. When a piece ships, its entry moves to [changelog.md](changelog.md) and its status
here changes.

Status words: **built** (in `main`, live on no host: switched off or not released), **shipped**
(pushed and live on the hosts), **running** (a session is on it), **open** (no session yet). "Not
recorded" means no doc says that part yet; read it as a gap, not a decision.

State on 2026-12-30: `ENGINE_VERSION` 68 (`engine/Engine.ts`), `SAVE_VERSION` 11
(`client/src/meta/save.ts`). Every planned line (E1–E6, U1–U6, M1–M4, S1–S4, D1–D2) and the wave
after them (R1–R7, G1–G4, A1–A4 and the others in the second table) shipped in the big update of
2026-12-14 (8c54214a). The yard stages (Y1–Y4) are built and in `main` since 2026-12-29 (56d4a4a2),
switched off: every release still plays the open-field chapters ("Yards" below). Local `main` and
origin are the same commit, and no branch holds work that `main` lacks. Five maps play in turn over
twenty chapters (docs/content.md "Maps (5)"). The corgi theme is frozen (docs/reskin.md "Frozen"):
new art is drawn for the monk only, but new world words still go into both themes' string tables.

## Rules for every line

- **Engine versions change only on Mondays** ([release.md](release.md) "The cadence rule: engine
  changes on Mondays"). Engine sessions run one after another, and each one bumps `ENGINE_VERSION`.
- Every engine session leaves a recorded replay for the engine it replaces, for the server's
  old-engine tests (`server/src/engines.test.ts`, `OLD_ENGINES`; server/README.md "Older engines").
- A meta session may raise `SAVE_VERSION` (docs/cloud-save.md "Older builds").
- An iOS hot update waits until its commit's CI is green.
- Sessions merge (never rebase) into local `main`; a push needs `npm run check` green.

## Shipped in the big update: the planned lines

| Piece | What | Detail |
| --- | --- | --- |
| E1–E2 | import cycles out of the engine; card rerolls, banish and skip, the damage-by-source tally (engine 59, shipped 2026-12-07) | docs/content.md "Card actions", "Build tally" |
| E3 | three late mobs against kiting (mask dancer, trail serpent, fuse ghost) and one mechanic per map from chapter 6 (engine 60) | docs/enemies.md "Late mobs (chapters 11–20, ENGINE_VERSION 60)", docs/content.md "Map mechanics (act 2 on, ENGINE_VERSION 60)" |
| E4 | night bosses on the mid-boss waves of chapters 6–20 (engine 61) | docs/enemies.md "Night bosses (mid-boss waves of chapters 6–20, ENGINE_VERSION 61)" |
| E5 | the Holy Kick on every run, one kick per monk, kicks kept in replays (engine 62) | docs/kick.md "One kick per monk (engine 62)" |
| E6 | the three monks rebalanced after the kick (engine 63) | docs/kick.md "Engine 63 changes", docs/playtests.md "Monks" |
| R2 | the monks closer chapter by chapter: a guard after every kick, the ladder given back (engine 64) | docs/kick.md "Engine 64 changes", docs/changelog.md "Engine 64" |
| U1–U2 | the UI folders; the theme's palette through `COLORS` and the lacquer frames | docs/art-direction.md section 15 steps 3–5 |
| U3 | temple icons, cloud and eave motifs, prayer-bead XP bar, the kick ring, the logo and title screen | docs/art-direction.md section 15 steps 6–7 |
| U4 | the Train stairway, a dusk lobby, fuller landscape results, an offline account slip | docs/design.md "Lobby layout (portrait on phones, 5 bottom tabs)" |
| U5 | the world's landmark props, damage numbers that fade off the HUD | docs/art-direction.md section 15 step 8 |
| U6 | layout cleanup: the sweep's baseline from 461 entries to 169 | docs/layout-sweep.md |
| M1 | settings, accessibility, gamepad and key rebinding | docs/design.md "Controls", "Accessibility" |
| M2 | robe dyes and the season trial (save v10; shipped 2026-12-08) | docs/economy.md "Robe dyes", "Season trial" |
| M3 | the return gift, gift codes, events (the Lantern Fair, 2026-12-21 to 2027-01-04), the share card (shipped 2026-12-08) | docs/live-ops.md "Live ops (docs/roadmap.md M3)" |
| M4 | the offering lamps, 108 of them, the late game's copper sink | docs/economy.md "Offering lamps" |
| S1–S3 | board trust, build and observability, the test surface | docs/release.md, docs/retention.md, docs/devices.md "What the automation covers" |
| S4 | lint: every ESLint rule an error, and any finding or unformatted file fails `npm run check` | docs/lint.md |
| D1–D2 | the docs pass: changelog, history, playtests, events, devices | this folder |

The Holy Kick decision (2026-12-07: it stays) is settled; what it decided for the logo, the HUD and
the monks is in docs/art-direction.md section 12 and docs/kick.md "Current design". Its leftovers
are in docs/kick.md "Still open".

## Shipped in the big update: the wave before it (2026-12-10 to 2026-12-14)

The Status column is each session's own record from the days before the release, when "merged into
local main" was as far as a piece could go. All of it went out on 2026-12-14; what a row calls open
or waiting is still so unless "Open" below says otherwise.

| Session | What | Status |
| --- | --- | --- |
| R1 | the yellow screen | merged into local main (9e80b891: the kick ring's bump no longer ratchets, the build page's kick icon, the results' Share badge; docs/design.md "UI motion") |
| R2 | monk balance, engine 64 | merged into local main (b68f058b: a guard after every kick, the kicker's regen, the novice's health back, `LADDER.hp` x2.4 from chapter 5; journey's chapter 20 kicker day 61, fat monk 25.5, novice 45; docs/changelog.md "Engine 64"). Open: the novice in chapter 12, the fat monk's journey twice as quick |
| R3 | string tables split by domain (`i18n/run/`, `i18n/meta/`, `i18n/options/`, `i18n/monk/foes/`) | merged into local main (9e3ea138: every language complete, no English stand-in, `i18n/missing.test.ts` and `i18n/literals.test.ts`; docs/design.md "Localization") |
| R4 | splitting large source files (`ui/shell` and others) | merged into local main: `Shell.ts`, `runFlow.ts`, `game/Game.ts` (with `game/runViews.ts`), `lobbyEconomy.ts` and the server's `store.ts` (with `memoryStore.ts`) under 400 lines; `ui/shell/run/` and `ui/shell/specs/`; `check:cycles` strict over client and server; the WeChat main package 3.90 to 3.15 MB (`art/mobs` and `art/boss_monk` are subpackages); `check:deadcode` (knip) in `npm run check` (docs/lint.md "Dead code"). No behaviour change |
| R5 | these docs: this roadmap, events.md by symbol, kick.md, the design split, CLAUDE.md | merged into local main |
| R6 | CI gates | merged into local main (a3bae4eb): read-only token, timeouts and SHA-pinned actions; the box's address is the Secret `SERVER_DEPLOY_HOST`; `deploy-web` ships the dist `smoke` played; `webkit` gates every deploy; the lobby's later tabs as a chunk and `check:firstload` (`build/firstLoad.mjs`, `GATE_KB` 389); the shelved hosts build in `nightly.yml`. The first push needs the Secret set first: docs/release.md "First push after the CI hardening" |
| R7 | operations: the re-sim queue's overflow, gift-code rate limits, `/v1/admin/watch`, off-site backups | merged into local main (8dc30ce4: alerts in `.github/workflows/watch.yml`, `hk-offsite` backups to R2, gift-code claims capped at 3 a day per address and group). 2026-12-10: the kill switch, Cloudflare, by-hand server and Mongo restore levers rehearsed; the drills found every nightly dump failing since October and the box's deploy script without its automatic rollback, both fixed on the box that day. Waiting on the owner (the R2 bucket, the repo Secret and Variable): docs/rollback.md "Status of the levers" |
| P1 | the first screen carries English alone | merged into local main: zh is fetched like the other 13 languages (WeChat bundles it), the other theme's languages leave the build; the web's first screen 386.6 to 367.9 kB gzip, `GATE_KB` 389 to 372 (about 4 kB of room); no English flash in zh, de or ja at a cold start (boot awaits the language before the first text). docs/design.md "Localization" |
| P2 | the engine out of the first screen | merged into local main: the lobby takes engine values from their own modules (`@hk/engine/<module>`, types from the barrel), its engine version is a build constant (`client/src/engineVersion.ts`, `__HK_ENGINE__`) and a kept run's snapshot code loads only when there is one (`meta/runKeep.ts`); the simulation is a chunk of its own (35.6 kB gzip) preloaded with the run's (`runKit.ts`) behind the lobby, and in the iOS and Playgama packages. The web's first screen 379.0 to 346.2 kB gzip (measured 376.9 to 345.1 before G2 came in), `GATE_KB` 380 to 350; a run starts as fast as before (Chrome at 4x CPU, 9 Mbit, 7 pairs: `?direct` open to run 4193 to 4130 ms, title PLAY open to run 4091 to 4083 ms, the lobby's Play 2333 to 2350 ms at once and 1624 to 1664 ms after 3 s, waiting on the chapter's art either way). engine/README.md |
| M-A | the dash's Economy section; the first real experiment, `kickhint` | merged into local main: buys by item with the jade and copper spent, claims by kind (return gift, gift codes, trial, events) on `/dash` (`server/src/economy.ts`, docs/retention.md "Economy"); `kickhint` (control / `spot`, slow motion and a hint that waits for the kick) on web, iOS and Playgama from the big update, `run_end` `kicks` and the arms' "kicked in 1st run" (docs/experiments.md "kickhint"); a returning player no longer picks up a fresh save's arm (`saveMerge.ts`) |
| A1 | the talisman paper rolled out | merged into local main: content rows and tiles are paper slips (`ui/widgets/paperSlip.ts`: tasks, achievements, merit, trial, lamps, the gift calendar, the shop's offers with prices on lacquer), settings headings in gold leaf, the results' and pause's tabs lacquer; the body font stays the system's (docs/art-direction.md sections 5, 8, 13, 15); the layout sweep runs again (`seasonOf` moved) and adds no finding: its 46 new ones, on the monks sheet, are on main already |
| A2 | the results' landscape stage, the lobby floor, the title, the offline slip | merged into local main: a landscape chapter result puts the monk (won: idle and a kick every few seconds; lost: the hurt pose and face) in a temple courtyard under the moon on the left (`ui/results/resultsPose.ts`), the rewards or the Build list on the right; the lobby's floor repainted as flat ink-lined dusk flagstones (`tools/lobby_floor.py`), and in landscape lacquer posts on the painting's mirror lines frame the stage (`ui/lobby/stageFrame.ts`); the title's skyline is halls on podiums under curved roofs and a pagoda (`ui/title/titleTemples.ts`), the face patch's hard edge that showed as a rectangle on the monk's forehead is feathered in all three monks' atlases (`tools/feather_face.py`), and the landscape event card stays 70 units clear of PLAY; the account panel's slip also says when the save server is out of reach and that it syncs by itself (`settings.stalledNotice`, docs/cloud-save.md) |
| S-A | audio: recordings for the nine synthesized cues, music by map | merged into local main: zen, heartbeat, uiOpen, uiClose, uiTab, deal, stamp, coin and chest are CC0 recordings (`art/audio/picks.json`, `art/audio/SOURCES.md`); maps 3, 4 and 5 play their own music, the rest `music.battle` (`client/src/audio/track.ts`); `tools/audio_audition.py --serve` plays the page over http and hides non-CC0 candidates. 2026-12-11: howl, summon, windup, slam and wave re-picked by the owner (gains matched to the old levels); meteor, field, blast, zap and bossCast keep theirs, the owner's picks for them being CC-BY (`oga/magic8`). On WeChat maps 3–5's music is a subpackage of its own, `audio_maps` (3.28 MB), loaded after boot, so `audio` (3.46 MB, was 6.74) fits the 4 MB cap at the web's quality (`client/vite.wechat.config.js`) |
| M-B | trust and data: board loadouts held against the cloud save, self-service deletion, typed test doubles | merged into local main: a ranked run names its cloud slot and the server refuses a loadout that save does not own, flags an unchecked one near the cap (`run.flag: 'cap'`) and re-simulates one in ten unchecked challenge runs outside the top 100 (`server/src/owned.ts`, `runRoutes.ts`); *Settings › Account & data › Delete my data* (two confirmations, `POST /v1/forget`, `client/src/net/forgetMe.ts`, an `events` index on `install`; docs/platforms.md "Deleting the player's data"); the tests' `as unknown as` casts fell from 122 to 39 (production parameters narrowed to `Pick`s, `double<T>()`, `renderOnce` and `textOf` in `client/src/testkit/double.ts`, bracket access to private members); the rest stand in for browser APIs (AudioContext, DOM, canvas, fetch) or a deliberately malformed input |
| A3 | the run's look: the Rulai Palm, cold marsh and street, the late horde's rim | merged into local main: the golden palm is a flat sticker (gold, one hard amber shadow, ink outline, no halo; `tools/palm_sticker.py`, 3.7 kB, was 110), drawn at 0.6 alpha (the stone hand 0.7) and gone 0.3 s after it lands (`palmPose.ts` `PALM_GONE`); the marsh is a pale grey-green mud and the street a neutral grey stone, lighter than before so the ghosts stand off them by value (`art/monk/ground/marsh/README.md`, `art/monk/ground/ghost/README.md`, `GROUND_LIGHT`); from act 3 the plain horde wears a thin slate rim baked when a kind first comes (`NIGHT_RIM` in `game/outline.ts`; docs/art-direction.md section 11) |
| G1 | six new cards, tags and synergies (engine 65) | merged into local main: Temple Lions, Wooden Men and Sky Lanterns (the hero's summons, `engine/summons.ts`, `systems/guardians.ts`), Lamp Oil, Demon-Quelling and Temple Vow, each with its evolution, sticker art, sound, Codex entry and bot habit; six tags on every spell and passive, tiers at 2 and 4 cards (`engine/synergy.ts`), shown as glyph-and-count chips on the level-up cards and the build page and in the Codex's Synergies view; the evolving passive gets two tickets in the level-up draw (`PAIR_DEAL`), which keeps the bot's summed wins at engine 64's (498 / 501); the fat monk's journey is slower (day 34.5 against 25.5); docs/cards.md, docs/changelog.md "Engine 65" |
| A4 | icons and the bare panels | merged into local main: the shop's chests are lacquer boxes with bronze locks (`art/monk/ui/chest_icons.py`: copper red, free black with a red cord, bonus black with gold bands, jade inlaid) and the opening animation's box is the same; Train's and Codex's tab icons drawn bigger; the Train stair's steps are flat outlined granite blocks; gear slots sit on lacquer plaques (`ui/gear/gearPlaque.ts`); the codex shows an unfound entry as its moonlit silhouette with a lock where the name goes (`ui/widgets/silhouette.ts`, no more "???"); the season trial hangs its dye in a moon gate, bronze-lipped and locked until chapter 20; the dye swatches sit in small moon gates; the patrol's road is walked by night under a moon; the labels the layout sweep found under 48 in the lobby and the results (the patrol's quick buttons, an achievement row, a monk's unlock line, the results' Collect beside the ad, which says Lobby when it would shrink under 48) are at 48 |
| G2 | boss variety (engine 66) | merged into local main: the map bosses learn a move an act from act 2, each marked on the ground (the Fallen Abbot's leap, the Black Carp King's geyser chase, the Bone Witch's graves; `systems/bossMoves.ts`); map 5 has its own elite, the rock yaksha (boulders that burst into shards), and its own night boss, the Stone Fiend (a crack through the ground, a fan of rocks), both baked cutout rigs with sounds, Codex entries and story lines; the Shadow Puppeteer is drawn 1.8x; the portrait boss bar sits under the bead bar, clear of the wave text; the night bosses and late mobs have recorded CC0 sounds; the bot's summed wins 498 → 485 (boss chapters slightly down); docs/enemies.md, docs/changelog.md "Engine 66" |
| G3 | every run is different (engine 67) | merged into local main: on chapter runs past the first (not challenges, the trial or the arena) wayside sites on waves 23 and 38 (a merchant selling tea, kick wine and a reroll for the run's copper, a blood altar, a trial bell), curse steles on waves 12 and 32 from chapter 2 (six curses, paid in copper, capped at 60 % of the waves'), elites with affixes from chapter 3 and three new ones (frost, mending, blink); warm stickers with a ring and an edge arrow, the trial's bar and the curse seals in the HUD, the results' wayside and curse lines; `run_end` `sites`, `opened`, `curses`, `affixes`; docs/run-variety.md, docs/economy.md "Run variety", docs/changelog.md "Engine 67" |
| G4 | monk personality (engine 68) | merged into local main: each monk is dealt one passive only he can draw, feeding his kick (One-Inch Strike for the kicker's crits, Heavy Stomp around the fat monk every 1.5 s, Swift Wind while the novice runs), outside the four passive slots; the card's "only" note, the Codex, the monk panel's own-card line, the HUD's tenth badge; the fat monk's health +50 % → +20 %, the kicker +15 %; journeys' spread 25 → 13 days; the novice's chapter 12 is not fixed; docs/monk-personality.md, docs/changelog.md "Engine 68" |

## The big update (shipped Monday 2026-12-14)

One release the owner can read in the data, rather than piecemeal pushes
([release.md](release.md)). Split the data at these:

| Host | Build | When |
| --- | --- | --- |
| Server and web | 8c54214a (engines 60–68; the server re-simulates chapter runs with their run variety) | 2026-12-14 |
| iOS, hot update | 8c54214a | 2026-12-14 12:07 UTC |
| Playgama | 8c54214a, as the first build of a new app (release.md "Playgama"); its page published for qualification | 2026-12-14 |

What was to be read afterwards: survival from 60 to 150 s on the first run (docs/design.md "The
first three minutes"); retention and run counts from chapter 3 on; how often players kick and which
monk they play; the `kickhint` arms (docs/experiments.md "kickhint"). Read on 2026-12-30 (the dash,
30 days to 2026-12-29, all hosts): 71 new installs, 31 of them started a run, none came back the
next day, and each `kickhint` arm holds 14 to 16 installs. That is too few players to answer any of
the four. Two cautions for that window: a `run_end` whose build held five passives was refused from
2026-12-14 to 2026-12-26 (fixed in a811bf79), so long and won runs are undercounted; and every
ranked run was refused by the re-simulation from 2026-12-07 until the fix of 2026-12-28 (ad4a1ad4)
went live the next day.

## Since the big update

Shipped to the web and the server with each green push; no engine change, so docs/changelog.md has
no section for them.

| When | What | Commit |
| --- | --- | --- |
| 2026-12-15 | a new save goes straight into its first run, no title screen (also an iOS hot update that day) | a5017831 |
| 2026-12-18 | iOS 1.1 (build 59, made from 3008d7b1) released: 15 languages, Game Center boards and achievements (docs/ios.md, docs/store.md) | 3008d7b1 |
| 2026-12-21 | the desktop's first run lets go of its hold when the mouse moves; Playgama's telemetry gets the run's beat, the leave and the boot steps | 953bce99, 9755ef7e |
| 2026-12-22 | five rounds of polish on the run's banners and labels; the bomb's sound without a noise tail | 318227af, fede27e0 |
| 2026-12-26 | the server takes a `run_end` with five passives | a811bf79 |
| 2026-12-28 | the kill switch is asked again (builds since 2026-12-07 never asked), the weekly panel's overlap, the monk's shadow under him | de0739e4 |
| 2026-12-29 | the yard stages merged, switched off, with save v11; the release day rehearsed; the server's re-simulation workers start again; the stage weeklies' loadouts and seeds | 56d4a4a2, 879607bf |
| 2026-12-30 | the Merchant's door pays a free pick, a stage's results settle its doors' copper (both behind the switch) | 3346ed36 |

## Open

- **Yards: release (Y5), then co-op (Y6)**. A run becomes a stage of four walled yards and a hall,
  5–6 minutes, a chapter five stages, 100 stages in all ([yard-design.md](yard-design.md); what is
  built and measured: [yard.md](yard.md)). Y1 rules, Y2 obstacles, Y3 the 100 stages' own numbers
  and Y4 client and meta (the lobby's path, real pay, the first run as 1-1, the season trial's
  stages, the endless yard in the arena's place, stage challenges) are built and in `main`, off:
  `STAGES_SHIPPED` false in `client/src/meta/stagesLive.ts`, `STAGE_CHALLENGES_FROM` null in
  `server/src/challengeWire.ts`. Left:
  - **Y5**, the release, on a Monday in one push: engine 69, both switches, the server before the
    web, then Playgama, then the iOS hot update ([release.md](release.md) "Release day of the yard
    stages"; rehearsed on one computer 2026-12-28). Not rehearsed: the push and its deploys, the
    live server, Playgama and iOS with the switch on. The kill switch's way back to the open field
    (`field`) has not been heard by a real page on the live server (docs/rollback.md "Status of the
    levers"), which step 1 of the checklist asks for;
  - never played on a real phone, and the frame rate is not measured again under Y3's horde sizes
    (docs/yard.md);
  - known soft spots in the numbers: a few stages take the bots about five tries, the last yard of
    chapters 13 and 18's stages 3 and 5 ends on its clock, hard chapter 20's `HARD_HURT` stays at
    115 (the owner's call, 2026-12-29);
  - what to read two weeks after it: yard-design.md section 14, the Y5 row;
  - **Y6**, online co-op on yards, is a plan only ([coop.md](coop.md)).
- **Hosts behind `main`**: the iOS app has had no hot update since 2026-12-15 (a5017831), and iOS
  1.1 itself is 3008d7b1; Playgama's builds are uploaded by hand and the last one made is 318227af
  (2026-12-22). Neither has the fixes after those dates. Not recorded in the repository: which build
  Playgama's page serves today.

- **D3, release and real devices** (needs the owner's hands; runs before each release):
  - not yet seen on a real phone: the novice's flying kick, the first-run kick hint, the iOS
    reminders, the Game Center merge ([devices.md](devices.md) "What only a real device shows");
    by eye: U5's damage-number fade, M4's lamp panel in zh, the softshell boss's eyes after it
    flips;
  - the App Store privacy label adds cloud saves and replays (docs/ios.md "Privacy and store
    listing");
  - by ear on a phone: S-A's nine recorded sounds (zen, heartbeat, uiOpen, uiClose, uiTab,
    deal, stamp, coin, chest; their levels in `client/src/audio/cues.ts` were set from measured
    loudness) and the map 3–5 music;
  - replay collection (`COLLECT` in `server/src/replayShelf.ts`) runs at 100 % until 2027-03-31
    (extended on 2026-12-08);
  - R7's production steps: the off-site R2 bucket, the repository's watch secret and variable
    (docs/rollback.md "Status of the levers"; `WATCH_ENABLED` is still not set on 2026-12-30, so
    `watch.yml` skips).
- **Stances**: daily tasks keep the device's local midnight (decided 2026-12-10); no dye purchase
  on iOS for now, decided by the dyes' use on the dash's Economy section (docs/design.md "Open
  questions (undecided)"); docs/kick.md "Still open".
- **Not built, on purpose**: jade packs and a paid battle pass (docs/economy.md "Ads and
  monetization").
- **iOS deep link, then In-App Events**: the 1.1 event ("The Holy Kick Is Here", 6847541827, kept
  as a draft) was dropped on 2026-12-16 because App Review requires an event deep link and the app
  claims no URL scheme or universal link. A later shell build adds one (Capacitor's `appUrlOpen`,
  a scheme in `Info.plist` or associated domains), then the next big update gets its event
  (docs/store.md "In-App Event and featuring").
- **Art left in section 15**: the paper slips for panel content, prices on lacquer buttons, the
  eave line on the bars and a few hard-coded fills (docs/art-direction.md section 15 step 4).

Not recorded: anything planned after the yards' release beyond reading its data and Y6.
