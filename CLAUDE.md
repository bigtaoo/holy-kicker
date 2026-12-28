# Holy Kicker — working rules

Horde-survivor roguelite in PixiJS v8 (portrait on phones, landscape on desktop and tablet web),
shipping on the web (h.gamestao.com), Playgama and iOS (Capacitor, Game Center, AdMob, one ad-free
purchase; `docs/ios.md`, reusing `D:\funny`'s native shell); the WeChat mini-game build is kept
but shelved. The client setup is adapted
from the sibling project `D:\daydayup`; look there first before inventing platform plumbing
(WeChat adapter, CrazyGames SDK, skeletal animation runtime and editor in `tools/animator`).

## Rules

- **English everywhere** in code, comments, docs and commit messages.
- **Source files stay at or under 500 lines** (`npm run check:filelength`). Split by
  responsibility instead of raising the limit.
- **`npm run check` must pass before every commit**: typecheck, file length, no import cycles (`check:cycles`), WebP twins, theme list,
  tests, the server build, the web, Playgama and iOS builds, a scan that no release bundle
  reads a dev URL switch (`check:releaseswitches`), the web's first-screen weight (`check:firstload`, gzip at most
  `GATE_KB` in `build/firstLoad.mjs`), and lint (`check:lint`): any ESLint finding (every rule
  is an error) or a file dprint would reformat fails it, and dead code (`check:deadcode`, knip): a file nothing
  reaches, an export nothing imports or a dependency nothing uses fails it too. Before committing run `npx dprint fmt <your files>` and
  `npm run lint` (`docs/lint.md`); not the whole-tree `npm run format` in the shared checkout, where it would
  rewrite other sessions' uncommitted files. The shelved hosts (WeChat with its 4 MB main-package gate,
  CrazyGames, GameDistribution) are built nightly instead (`npm run check:shelved`, `.github/workflows/nightly.yml`);
  run it by hand after touching their entries, platform adapters or the WeChat package.
- **Coverage only ratchets up**: check runs the tests as `npm run coverage` (about 10 s more), which fails when a
  workspace's or a `client/src/<dir>`'s line coverage drops over 0.5 points below `build/coverage-floors.json`;
  after adding tests, `npm run coverage -- --update` raises the floors (never lowers them) — commit it.
  Client tests run on a pinned day and seeded `Math.random` (`client/src/testkit/seedRandom.ts`), so a run
  covers the same lines on every machine and in every challenge week; tests may take 60 s (`build/coverage.mjs`).
- **No literal player-facing text in code**: every string goes through `t()` and the tables
  in `client/src/i18n/` (en is the source, zh must match key for key; a word that names the
  game's world goes into both themes' tables, `i18n/monk/` and `i18n/corgi/`, not the shared
  ones).
- **No bare balance numbers in logic**: the lobby's numbers (prices, rewards, unlocks, live ops) live
  in `client/src/meta/balance.json`; the run's rules live in the engine's tables, `engine/config.ts`
  and the named ones beside it (`MONK_STATS` in `content.ts`, `KICK` and `MONK_KICK` in `kick.ts`,
  `LADDER` in `chapters.ts`, `MUTATORS` in `mutators.ts`), since the engine imports nothing from
  outside itself. A tuning number goes into one of those, never inline in the code that uses it.
- **Game logic lives in `engine/` (`@hk/engine`)**: a deterministic simulation at a fixed
  30 Hz on integer state, fed only by player commands, so it can run in lockstep online later.
  Follow `engine/README.md` (integers only, no `Math.sin/sqrt/random`, no clocks, no imports
  from outside the engine). The client only draws the sim state (interpolated between ticks)
  and reacts to its events.
- Keep view-side logic that can be pure (viewport math, animation timing, effect pools) free
  of Pixi and browser APIs, and test it next to the source as `*.test.ts`.
- Committing directly to `main` is fine for now; no daily-branch flow.

## Fixed decisions

- Logical resolution 1080x1920. Phones and WeChat are pure 9:16 (taller phones see more
  height). Web hosts on a screen at least 1.2x wider than tall (desktops, a tablet on its side) play in
  landscape: a run's `RunConfig.wide`, a 16:10 to 16:9 play area showing 1200 world units high, the UI
  laid out in at least 2560x1440 units (so a short 16:9 window's text stays readable), spread over the
  bars down to a 4:3 frame (2560x1920 on a tablet on its side) (`client/src/game/viewport.ts`, `ui/layout/uiLayout.ts`,
  `ui/hud/hudLayout.ts`, `ui/lobby/lobbyLayout.ts`); squarer desktop windows keep the 3:4 portrait frame zoomed
  1.3x. iOS and WeChat stay portrait; only a phone on its side is asked to turn. Every screen needs both layouts.
- In-world sizes (logical units): hero 120, mob 80, elite 130; UI text at least 48.
- Art: thick-outline sticker style, flat colours, one hard cel shadow (the UI's lacquer panels and
  cards may carry a quiet low-contrast wood grain; in-world art stays flat). Hero is warm
  (saffron/gold), enemies are cold (teal/purple/grey) with red eyes; no saturated warm
  colours on enemies.
- Theme and UI look: `docs/art-direction.md` (the theme bible: warm temple UI against a cold night,
  palette tokens, materials, motifs, icons, sounds); check a screen against it before styling it.
- The hero and the abbot (and the Inner Demon, the hero's rig) use cutout skeletal animation at runtime;
  mobs and the other bosses (carp, witch, judge, the night bosses) are cutout rigs baked to frame
  sequences (`tools/bake_mob.py`).
- Buffs are a data-driven modifier stack.

## Layout

- `engine/` — the simulation (`@hk/engine`, consumed as source; see `engine/README.md`).
- `client/` — the game's view and hosts (Vite). Entries `src/main.ts` (web dev),
  `src/main.crazygames.ts` (`npm run build:crazygames` → `client/dist-crazygames/`; kept and
  checked, not in use since CrazyGames turned both games down), `src/main.playgama.ts` (`npm run build:playgama` → `client/dist-playgama/`, zipped with
  `index.html` at the root for the Playgama console by Python's zipfile, files only (a `Compress-Archive` zip fails its Bridge check); saves, ads and pause through Bridge v2),
  `src/main.gamedistribution.ts` (`npm run build:gamedistribution:new` → `client/dist-gamedistribution-new/`, GD's own SDK,
  offline: no backend, no links; docs/platforms.md "Platforms, saves and server"),
  `src/main.wechat.ts` and `src/main.ios.ts` (`npm run build:ios` → `client/dist-ios/`,
  which the Capacitor shell in `client/ios/` packages), all through `src/boot.ts`;
  `src/platform/{web,crazygames,playgama,gamedistribution,wechat,ios}` host adapters (storage, ads, portal hooks; WeChat ads and error reports: `docs/wechat-ads.md`); `src/game` the run; `src/ui` the shell, lobby,
  results and HUD; `src/meta` save, progress and balance; `src/audio` sound effects (cue table, procedural
  voices, rate limits and voice cap) and music (two crossfading decks); `src/i18n` string tables;
  `src/game/input` the input hub: keyboard and gamepad into one stream, with the player's rebinding
  (Settings › Controls, saved as `prefs.keys` and `prefs.pad`) and focus-ring menu navigation
  (`ui/shell/focusNav.ts`; docs/design.md "Controls").
  Recorded sounds: picks in `art/audio/audition.html` (`tools/audio_audition.py`) →
  `art/audio/picks.json` → `python tools/audio_build.py` writes `client/public/audio/` (WeChat
  subpackages `audio` and, for maps 3–5's music, `audio_maps`); sources and licenses in `art/audio/SOURCES.md`. The corgi set: both tools with
  `--theme corgi` (`tools/audio_corgi.py`, `art/audio/corgi/`) write `art/reskin/corgi/game/audio/`.
  Dev URL switches (development builds only; a release reads none of them): `?direct` skips the lobby, `?still` shows every UI motion at its end (docs/design.md "UI motion"), `?title` opens on the title screen (a new save goes straight into its first run), `?ads=fake` fakes an ad host (and a grey box for the lobby banner), `?store=fake` the iOS ad-free card, `?notify=fake` its reminders (the card after a run, the settings switch), `?ota=fake` (or `fail`) its hot-update prompt in the lobby, `?waves=0` (or any
  `?mobs=`) runs the engine sandbox: a fixed horde and a hero who cannot die, for stress tests.
  `?wave=N` starts a chapter run at wave N (shrines on 5, 15, …; elites every 5th; mid-bosses 20 and 35), `?chapter=N` plays chapter N; `?relic=staff` (or `fish`, `beads`, `bowl`) plays
  the run with that relic whatever the save says, `?form=1` (or `2`) in its form A (or B) (docs/mastery.md Part 2); `?sutras` gives every run all four sutras; `?learn=talisman,bomb:5` starts the run with those spells;
  `?bare` plays without the stats from gear and training (and without inscriptions); `?hard` plays the run in hard mode; `?direct&arena` plays the walled arena (docs/design.md "Arena"; `?arena` alone does nothing), with `&stages` the endless yard;
  `?direct&yard=8-3` plays stage 3 of chapter 8 in walled yards (`?direct&yard` stage 1-1; the prototype's `=five`, `=single`, `=open`: docs/yard.md;
  nothing is saved, `?yard` alone does nothing);
  `?monk=fat` (or `novice`) plays as that monk whatever the save says; `?challenge` shows a daily
  and a weekly challenge made up on the device when offline (online the server's record wins), with `?stages` as yard stages;
  `?challenge=settle` treats the weeks in the save as closed, so their reward card shows now.
  `?stages` puts the yard stages in the lobby: the save's own path, played by PLAY and kept when won (docs/design.md "Chapter path"; without it the lobby plays the open-field chapters, as every release does);
  `?gate=stop` (or `reload`) shows the kill switch's page instead of the game, `?stages&gate=field` its way back to the open field (docs/platforms.md "Kill switch"; `node build/gate.mjs` sets its rules on the server).
  `?arm=<id>:<arm>` puts the save in that arm of an experiment in the table whatever the save says (`docs/experiments.md`).
  `?autoplay` lets the balance bot play (`&from=N` rushes it to wave N first); `?record=SECONDS` records the run to a
  video (`&shape=landscape|portrait|phone|iphone`, `src/dev/recorder.ts`); store videos: `tools/record_video.mjs` → `tools/store_video.py` (`docs/store.md`).
- `server/` — the backend (`@hk/server`, server/README.md): analytics, leaderboards and problem reports (with a replay), and every run's replay while `COLLECT` in `src/replayShelf.ts` asks (`npm run replays -- --collected`) at
  hk.gamestao.com on daydayup's box; `src/protocol.ts` is the wire format, imported by the client
  as `@hk/protocol`. CI deploys it on every green push to `main` (`npm run deploy:server` by hand). Dev: `?api=http://localhost:8080` with
  `npm run dev -w server` (the client stays offline in development otherwise). The operator's dashboard
  is https://hk.gamestao.com/dash; how to read it and which levers move retention: `docs/retention.md`.
- `client/wechat/` — the WeChat DevTools project; `npm run build:wechat` writes `js/` and
  `art/` into it.
- `client/public/art/` — shipped sprites (exported by `tools/cutout.py`). The big ones listed in
  `client/src/webpArt.json` also ship a `.webp` twin (lossy for full-colour sheets, lossless for the palette ones a first run waits on) (`python tools/webp.py` after changing a PNG;
  `check:webp` fails on a missing or mis-sized one); web hosts load it when the browser decodes WebP, falling back
  to the PNG per file; WeChat ships PNG only.
- `client/themes/corgi.json` — the corgi reskin's asset list: one codebase, two art sets, never
  mixed in a build (`build/theme.mjs`, docs/reskin.md "Builds"). Every key is a file of
  `client/public`, mapped to the corgi's file or null while not drawn; `check:theme` keeps it in step
  (`-- --sync` after adding or removing public files). `npm run dev:new`; `npm run build:new` →
  h.gamestao.com/new/ and `npm run build:crazygames:new` fail until every entry is drawn. Corgi
  builds share hk.gamestao.com, tagged `game: 'corgi'` with boards of their own (`server/src/game.ts`),
  and keep their browser saves under `corgi:`. **Frozen since 2026-12-03** (docs/reskin.md "Frozen"):
  check:theme and smoke skip it, its web deploy is off; new public files need no corgi entry, but
  new world words still go into both themes' tables.
- `docs/` — the design: `design.md` (pillars, flow, chapters, meta, lobby, UI motion, controls, open
  questions), and split out of it `economy.md` (economy, dyes, trial, lamps, ads), `live-ops.md`
  (retention, live ops, challenges), `platforms.md` (platforms, saves, server, kill switch),
  `content.md` (relics, monks, spells, maps), `enemies.md` (mobs, elites, bosses, night bosses), `kick.md` (the Holy Kick, current design and its
  history), `mastery.md`, `unlocks.md`; `yard-design.md` (the run as a stage of five walled yards, in no release yet;
  `yard.md` is the record of what is built and measured); `events.md` lists every analytics event from the code;
  `roadmap.md` holds what is built and what is left; `README.md` lists the rest.
- `art/` — source art and style exploration; `tools/` — art scripts.
- `build/` — check scripts. Release builds write hidden source maps, moved out of the package into
  `release/sourcemaps/` (`build/sourceMaps.mjs`); `node build/symbolicate.mjs` maps a player's error
  back to the source (docs/retention.md "errors"); `node build/firstLoad.mjs` weighs what the first
  screen downloads. `npm run sweep:layout` (not in check) judges every screen's labels at phone,
  tablet and desktop sizes against `build/layout-baseline.json`; layout work may only shrink it (`docs/layout-sweep.md`).
- `.github/workflows/ci.yml` — `npm run check` on every push and PR; a green push to `main` ships
  the backend to hk.gamestao.com (`SERVER_DEPLOY_ENABLED`), then publishes the web build to
  h.gamestao.com (Cloudflare, `wrangler/web.jsonc`, `WEB_DEPLOY_ENABLED`) and the corgi build to
  h.gamestao.com/new/ (`wrangler/new.jsonc`, `NEW_WEB_DEPLOY_ENABLED`). Its `webkit` job (own job: a
  browser download, minutes; a deploy gate since 2026-12-10) plays the web and iOS builds in Playwright's WebKit,
  Safari's engine (`SMOKE_BROWSER=webkit node build/smoke.mjs`, through `build/smokeProxy.mjs`), replays
  the engine's golden runs there against Node's hashes (`build/goldenWebkit.mjs`) and loses and restores
  the WebGL context mid-run in Chrome and WebKit (`build/contextLoss.mjs`). `deploy-web` ships the very dist
  `smoke` played (artifact `web-dist-<sha>`), it does not rebuild. Actions are pinned by SHA (dependabot bumps
  them), the token is read-only, the box's address is the secret `SERVER_DEPLOY_HOST` (docs/release.md).
  `nightly.yml` builds and smokes the shelved hosts each night.
- `.github/workflows/watch.yml` — the server's alarm: hourly and after each `ci` run on `main`,
  `node build/watch.mjs --issue` opens (and later closes) a GitHub issue labelled `alert` on a failing
  `/health`, a 5xx share or a new device error (docs/rollback.md "Alerts"; needs `WATCH_ENABLED`).
- `.github/dependabot.yml` — weekly grouped update PRs: npm (pixi, Capacitor, server, tooling;
  the OTA plugin pinned) and the Actions.
- `.github/workflows/release-ios.yml` — the iOS app, built only on the macOS runner (no Mac here):
  an unsigned compile on pushes that touch the shell, then the shell's XCTests (`client/ios/Package.swift`,
  `client/ios/ShellTests`, only ever run there); a tag `ios-v*` or a manual run signs it and
  uploads to TestFlight (`docs/ios.md`). It calls the reusable `ios-app.yml`, as does
  `release-ios-corgi.yml` for the corgi's own app, Corgi Commando (`com.gamestao.corgi`, tags
  `corgi-ios-v*`, `npm run build:ios:new`; `client/src/platform/ios/apps.json` holds each app's
  ids, `build/setIosApp.mjs` writes them over the shell in CI; docs/ios.md "Second app").
- `.github/workflows/ota-ios.yml` — a hot update of an iOS app's web layer (theme monk or corgi),
  run by hand: zips the iOS web build and deploys it with a manifest to the app's host, hk-ota.gamestao.com
  (`wrangler/ota.jsonc`) or the corgi's corgi-ota.gamestao.com (`wrangler/ota-corgi.jsonc`);
  shells fetch it once the game is up and switch at the next launch (`docs/ios.md` "Hot updates").
