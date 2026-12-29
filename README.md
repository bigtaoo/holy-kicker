# Holy Kicker

A horde-survivor roguelite: a goofy bald monk kicks, swings prayer beads, wooden fish and a staff,
and learns spells against the night's hordes of jiangshi, fox spirits and temple ghosts across
twenty chapters, a hard mode, an endless walled arena and daily and weekly challenges. Built with
PixiJS v8 on a deterministic 30 Hz simulation. Portrait on phones, landscape on desktop and tablet
web.

## Where it ships

| Host | State |
|---|---|
| Web, [h.gamestao.com](https://h.gamestao.com) | Live; CI publishes every green push to `main` |
| Playgama | Live in the sandbox (the corgi in the catalog); saves, ads and pause through Bridge v2 |
| iOS App Store | Live since 2026-11-15 (Capacitor shell, Game Center, AdMob, one ad-free purchase); the web layer moves by hot updates |
| CrazyGames | Build kept and checked, not in use: CrazyGames turned both games down |
| GameDistribution | Build kept (offline, GD's own SDK), not in use: GD turned the corgi down |
| WeChat mini-game | Build kept and checked, shelved |

The corgi reskin (Corgi Commando, the same game with other art) is frozen since 2026-12-03
(`docs/reskin.md` "Frozen"). The backend at hk.gamestao.com (`server/`) keeps analytics,
leaderboards, problem reports, replays and cloud saves.

## Running

```bash
npm install
npm run dev               # web, http://localhost:5174 (WASD / arrows, drag, or hover the mouse to move)
npm run dev -w server     # the backend on :8080; open the client with ?api=http://localhost:8080
npm run check             # everything CI checks; must pass before every commit
```

The client stays offline in development unless `?api=` points at a backend. Dev URL switches
(`?direct`, `?wave=N`, `?chapter=N`, `?autoplay`, `?waves=0` and more) are listed in `CLAUDE.md`;
release builds read none of them.

## Checking

`npm run check` runs the typecheck, the 500-line file limit, the import-cycle scan, the WebP twins, the theme list, the
tests with the coverage ratchet (`npm run coverage -- --update` after adding tests), the server
build, the web, Playgama and iOS builds, the scan for dev switches in release bundles and the web's
first-screen weight (`check:firstload`). Not in check:

- `npm run check:shelved` — the WeChat, CrazyGames and GameDistribution builds and the WeChat 4 MB
  main-package gate (CI runs it each night, `.github/workflows/nightly.yml`).

- `npm run smoke` — plays the built web game in a browser against an in-memory backend (CI runs it).
- `npm run sweep:layout` — every screen's labels at phone, tablet and desktop sizes against a
  baseline that may only shrink (`docs/layout-sweep.md`).
- `npm run balance` and `npm run journey` — the balance bot over one chapter, and a player's days
  from a new save (`docs/playtests.md`).
- `npm run replays` — fetch and replay runs from the server (`server/README.md`).

## Releasing

- **Web and server**: push to `main`; `.github/workflows/ci.yml` runs `npm run check`, then deploys
  the backend and the web build (`npm run deploy:server` by hand).
- **Playgama**: `npm run build:playgama`, zip `client/dist-playgama/` with `index.html` at the root
  using Python's `zipfile` (a `Compress-Archive` zip fails the Bridge check), upload in the console.
- **iOS**: `npm run build:ios` feeds the Capacitor shell in `client/ios/`; a tag `ios-v*` builds,
  signs and uploads to TestFlight on the macOS runner; `ota-ios.yml` ships a hot update of the web
  layer (`docs/ios.md`).
- **WeChat**: `npm run build:wechat`, then open `client/wechat` in WeChat DevTools (shelved).

## Repository

- `engine/` — the deterministic simulation (`@hk/engine`); rules in `engine/README.md`.
- `client/` — the view and the host adapters (Vite); entries per host in `client/src/main.*.ts`.
- `server/` — the backend (`@hk/server`); see `server/README.md`.
- `build/` — check, build and bot scripts.
- `art/` — source art and style rounds; `tools/` — art, audio, cover and video scripts.
- `wrangler/` — Cloudflare configs for the web and hot-update hosts.

`CLAUDE.md` holds the working rules and the full layout.

## Docs

- [docs/design.md](docs/design.md) — the game's design as built: run, meta, modes, lobby, UI, controls,
  and the open questions.
- [docs/economy.md](docs/economy.md) — currencies, dyes, the season trial, offering lamps, ads.
- [docs/live-ops.md](docs/live-ops.md) — retention hooks, live ops (return gift, events, gift codes,
  share card) and the daily and weekly challenges.
- [docs/platforms.md](docs/platforms.md) — hosts, saves, the clock, our server, the kill switch.
- [docs/content.md](docs/content.md) — the run's content: relics, monks, spells, maps;
  [docs/enemies.md](docs/enemies.md) — mobs, elites, bosses; [docs/kick.md](docs/kick.md) — the Holy Kick.
- [docs/mastery.md](docs/mastery.md) and [docs/unlocks.md](docs/unlocks.md) — the meta tracks and
  the unlock schedule.
- [docs/playtests.md](docs/playtests.md) — bot runs, playtests and data readings behind the numbers.
- [docs/history.md](docs/history.md) — how the rules got this way, and what they replaced.
- [docs/changelog.md](docs/changelog.md) — what changed, by date and engine version.
- [docs/roadmap.md](docs/roadmap.md) — what is built, what is in flight and what waits.
- [docs/art-direction.md](docs/art-direction.md) — the theme bible; [docs/audio.md](docs/audio.md) — sound.
- [docs/retention.md](docs/retention.md) and [docs/experiments.md](docs/experiments.md) — the
  dashboard, retention levers and A/B arms.
- [docs/events.md](docs/events.md) — every analytics event: fields, when it fires, where the
  dashboard reads it.
- [docs/cloud-save.md](docs/cloud-save.md) — saves across builds and devices.
- [docs/ios.md](docs/ios.md), [docs/store.md](docs/store.md), [docs/wechat-ads.md](docs/wechat-ads.md) —
  platforms and listings.
- [docs/reskin.md](docs/reskin.md) — the corgi reskin (frozen).
- [docs/layout-sweep.md](docs/layout-sweep.md) — the layout gate.
- [docs/release.md](docs/release.md) and [docs/rollback.md](docs/rollback.md) — shipping each
  channel, and taking a bad release back.
- [docs/devices.md](docs/devices.md) — the device test matrix: what automation covers, what needs a
  real device.
- [docs/coop.md](docs/coop.md) — online co-op, a plan not yet built.
- [docs/yard.md](docs/yard.md) — the walled-yard prototype (branch `yard-prototype`) and its bot runs.

## Credentials

The image scripts read keys from `~/.vibe/mistral_curl_key{L,M,N,J,K,H,D,F,G}.conf`; `MISTRAL_KEY=L|M|N|J|K|H|D|F|G`
picks one (default H; `tools/mistral_failover.sh` moves on to the next when one is out). Keys never go in this repository.
