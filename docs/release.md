# Release checklist

How a change reaches players on each channel: what must hold first, the commands, and how to see
that it landed. Taking a release back is [rollback.md](rollback.md).

**未演练 (not rehearsed)** marks a step nobody has run for real yet. It is written from the code
and the workflow files, not from a run; expect a surprise the first time and fix this page after.

| Channel | Who ships it | How long until players have it |
| --- | --- | --- |
| Web (h.gamestao.com) and the server (hk.gamestao.com) | CI, on every green push to `main` | the next page load |
| Playgama (the monk's sandbox; the corgi's catalog page, frozen) | a person, by hand | sandbox: once the archive is live; catalog: after Playgama takes the update |
| iOS hot update (web layer only) | a person, Actions → `ota-ios` | the next lobby visit offers it; the switch happens on Update |
| iOS shell (native code, a new build) | a person, a tag or Actions → `ios` | TestFlight minutes after the upload; the App Store after review |

## The cadence rule: engine changes on Mondays

Replays and weekly boards are keyed by `ENGINE_VERSION` (`engine/Engine.ts`), so a bump in the
middle of a week starts a second board for the rest of it (docs/design.md "Challenge records and
engine versions"). So:

- A commit that raises `ENGINE_VERSION` goes to `main` on a **Monday**, with the new weekly
  challenge. Hold it on a branch until then.
- Only an urgent engine fix ships mid-week, knowing that both boards pay out.
- Client-only and server-only changes ship any day.
- Hosts that go out by hand (Playgama, the iOS hot update) lag the web. They play on their own
  version's board, so ship them the same Monday where you can, or the board splits by host.
- Before pushing, compare: `git diff origin/main -- engine/Engine.ts`.

## Before any release

1. `npm run check` passes on the commit (CLAUDE.md; CI runs it again).
2. The working tree is clean. A dirty tree stamps the build id `version+sha-dirty`
   (`build/buildId.mjs`), and the dashboard's build column and the kill switch's `--build`
   rules then match nothing.
3. Note the build id you ship (`0.0.1+<sha>`). The dashboard, problem reports, `build/gate.mjs`
   and `build/symbolicate.mjs` all name builds by it.
4. A save change raises `SAVE_VERSION` (`client/src/meta/save.ts`) whenever a field's meaning
   changes (docs/cloud-save.md "Older builds"). Hosts that lag will read the newer save
   read-only. They do not break it.

## Web and server (CI)

Preconditions: the push is to `main`; the repository variables `SERVER_DEPLOY_ENABLED` and
`WEB_DEPLOY_ENABLED` are `true` (`NEW_WEB_DEPLOY_ENABLED` stays `false` while the corgi is frozen);
the repository secret `SERVER_DEPLOY_HOST` holds the box's address (below).

1. Push to `main`. `.github/workflows/ci.yml` runs (every action pinned by commit SHA, the token
   read-only, each job with a timeout):
   - `check`: `npm run check` (20 min cap). It builds the web, Playgama and iOS dists and weighs the
     web's first screen (`check:firstload`, `build/firstLoad.mjs --gate`: gzip of what the first screen
     downloads, at most `GATE_KB`; the run (`ui/shell/run/runKit.ts`) and the lobby's later tabs and panels
     (`ui/lobby/lobbyKit.ts`) load as chunks of their own, so a new big import belongs in one of them; code the
     lobby reaches takes engine values from their own modules, `@hk/engine/<module>`, never the barrel, engine/README.md). The shelved hosts (WeChat with its 4 MB package gate, CrazyGames,
     GameDistribution) are built each night instead (`nightly.yml`, below).
   - `smoke`: builds the web, Playgama and iOS dists and plays each in headless Chrome
     (`build/smoke.mjs`). On failure it uploads `smoke-shots`, the last screen of each build. It keeps
     the hidden source maps as `sourcemaps-<sha>` for 90 days and, on a push to `main`, the web dist it
     just played as `web-dist-<sha>` for 7 days.
   - `webkit`: plays the web and iOS builds in WebKit, replays the golden runs there and loses the
     WebGL context mid-run (CLAUDE.md "Layout"). A deploy gate since 2026-12-10: of its 15 runs before
     that, the 4 red ones were 2 real breaks and 2 runs of a context-loss test fixed in `df847338`; none
     was flaky.
   - `deploy-server`: after `check`, `smoke` and `webkit`, ships the backend to `blightbloom`
     (`server/deploy/ci-deploy.sh`, ssh to `deploy@$SERVER_DEPLOY_HOST`). If the new server is not
     healthy within 90 s it puts the previous one back and fails the job.
   - `deploy-web`: runs only if the server deploy succeeded or was switched off. It does **not**
     build: it downloads `web-dist-<sha>`, the dist `smoke` played, checks that it holds `index.html`,
     `_headers` and the JS assets, runs `npx -y wrangler@4.118.0 deploy -c wrangler/web.jsonc` (the
     worker `holy-kicker-web` on h.gamestao.com), then fetches h.gamestao.com from outside.
2. A push that changes nothing in the server bundle restarts nothing on the box.
3. The server can also go out by hand with `npm run deploy:server`. That path has **no automatic
   rollback** (server/README.md "Deploy").

Confirm it landed:

- In the Actions run, all six jobs are green (`deploy-new` is skipped while the corgi is frozen).
- `https://hk.gamestao.com/health` answers `"ok":true`.
- Open h.gamestao.com in a fresh tab and play past the first level-up. Hashed assets are cached
  for a year (`build/cacheHeaders.mjs`); `index.html` is not. A tab still holding the old page
  that asks for a chunk that is gone gets a 404 and reloads itself once.
- Within the hour, the dashboard (https://hk.gamestao.com/dash, host `web`) shows the new build
  id with sessions and runs, and no new top error under "device anomalies".

### The secret `SERVER_DEPLOY_HOST`

The box's address used to sit in `ci.yml`, in a public repository. It is now the repository
secret `SERVER_DEPLOY_HOST` (Settings → Secrets and variables → Actions → New repository secret).
Its value is the `hostname` line of `ssh -G blightbloom` on the owner's machine, the same address
the `SERVER_SSH_KNOWN_HOSTS` variable's line starts with. Without it `deploy-server` fails at once
with "the secret SERVER_DEPLOY_HOST is not set", and `deploy-web` waits behind it.

### First push after the CI hardening (2026-12-10) **未演练**

The changes of R6 (`ci.yml`, `nightly.yml`, the pinned actions in every workflow) could not run before
the 12-14 push. On that push:

1. Before pushing, set the secret `SERVER_DEPLOY_HOST` (above).
2. Every job starts at all: a pinned SHA that does not resolve fails the job at "Set up job"
   ("Unable to resolve action"). Fix the SHA from the action's release page, keep the `# vX.Y.Z`
   comment (dependabot reads it).
3. `smoke` lists the artifact `web-dist-<sha>` next to `sourcemaps-<sha>`.
4. `deploy-server` logs the ssh to `deploy@***` (the secret masked) and the health check passes.
5. `deploy-web` shows the step "the dist is whole" green and no `npm ci` or build step; the outside
   fetch of h.gamestao.com finds the build id of this commit.
6. Actions → `nightly` → Run workflow, once by hand: the shelved builds, the WeChat package gate and
   the CrazyGames smoke pass. After that it runs at 02:17 UTC each night; a red night mails the last
   person to edit its schedule. GitHub switches scheduled workflows off after 60 days without a push.
7. If one of these fails and blocks a release, the old way is one revert of the R6 commits away; the
   server and web are not touched by it.

## Playgama

The monk lives in the **sandbox** (app `cmxninde401c8ih0gouofcg5d`, a fresh app since 2026-12-14
whose first build is 8c54214a; the first app, `cmvb4gwc20b3skl0h3pd52i5a`, was deleted that day; its telemetry is kept outside the repo), which plays offline: the
sandbox's CSP blocks hk.gamestao.com, so it sends no events, has no boards and is not reached by
the kill switch (`backendBlocked` in `client/src/platform/playgama/PlaygamaPlatform.ts`). The
corgi (app `cmvnoj6ie1pbhh90h931z84la`) is in the **catalog** and frozen (docs/reskin.md "Frozen").

Preconditions: the commit's CI run is green; the tree is clean; the playgama-developer-console
MCP server is signed in (`/mcp` in the session).

1. `npm run build:playgama` → `client/dist-playgama/` (the corgi: `npm run build:playgama:new` →
   `client/dist-playgama-new/`).
2. Zip it with Python's `zipfile`, files only, `index.html` at the root. A `Compress-Archive` zip
   fails Playgama's Bridge check.

   ```powershell
   python -c "import zipfile,pathlib; r=pathlib.Path('client/dist-playgama'); z=zipfile.ZipFile('holy-kicker-<sha>.zip','w',zipfile.ZIP_DEFLATED); [z.write(p,p.relative_to(r).as_posix()) for p in r.rglob('*') if p.is_file()]; z.close()"
   ```

3. Upload it through the console MCP: `start_archive_upload`, then a `PUT` of the zip to the URL
   it returns, then `confirm_archive_upload`, then `get_archive_status` until it reports PASSED.
   Name the archive after the build id (`holy-kicker-<sha>`).
   An archive whose check ends `NOT_CHECKED` / `ANALYSIS_FAILED` cannot be published: upload it again. On
   2026-12-22 the build 318227af ended that way three times, cause unknown, though it played clean in the QA tool.
4. Make it the live archive. For the **sandbox**, follow `get_launch_steps` for the current
   tool, and `get_publications` shows which archive is live. For the **catalog**, use
   `send_playgama_catalog_update`. It changes the game for every catalog player and cannot be
   undone from here, so it needs the owner's explicit yes each time.
5. Write the time (UTC) and the sha into memory or the notes. Playgama's telemetry mixes builds,
   so every reading is split at the moment an archive went live.

Confirm it landed:

- `get_archive_status` says PASSED, and `get_publications` names the new archive.
- Play it from the sandbox link (ask the owner for the link; do not build one). Visits count as
  sessions, so once it is open, keep it open and play for at least 30 minutes: short visits drag
  down the average session time Playgama judges. For a quick look, use `get_archive_qa_tool_link` or a local build instead.
- The catalog: the owner sees the new archive in the console after Playgama's review
  (**未演练** for the monk, which has never been in the catalog).

## iOS hot update (`ota-ios.yml`)

What travels: everything in `client/dist-ios` (JS, art, sound). Anything native (Swift,
`Info.plist`, the Podfile, `capacitor.config.ts`) needs a new shell (next section).
docs/ios.md "Hot updates" has the full rules.

Preconditions:

- The commit's `ci` run is **green**. The workflow checks this and refuses otherwise.
- The app's release workflow has at least one successful release run (that run's number is the
  shell part of the version).
- The change is web-layer only, or a new bridge call is feature-detected with `hkNative()`.
- If it changes the engine: it is Monday (above).

Steps:

1. Actions → `ota-ios` → Run workflow on `main` (or the green commit), with:
   - `theme`: `monk` (`corgi` is frozen);
   - `action`: `publish`;
   - `min_bridge`: `auto` (the commit's `bridgeVersion`);
   - `min_native`: `1.0`;
   - `revoke`: empty, unless this update replaces a bad one (then list the bad version).
2. The workflow works out the version `<shell>.<n>` (e.g. `1.0.43.2`). Then it builds with
   `npm run build:ios`, keeps the source maps as `sourcemaps-ota-<theme>-<sha>-<attempt>`,
   smokes the bundle (`npm run smoke -- ios`), zips it with a manifest that carries the zip's
   sha256, and deploys with `wrangler/ota.jsonc` to the worker `holy-kicker-ota`.

Confirm it landed:

- The run's last step, "Verify from the outside", passed. It re-reads
  `https://hk-ota.gamestao.com/manifest.json` and checks the zip's checksum. The run summary
  prints the manifest.
- On a phone with the app: open the lobby → "Update available" → Update → the game restarts into
  it. The problem report or settings show the new bundle version.
- In the next days, the dashboard's build column (host `ios`) moves to the new build; `boot_fail`
  and `ota_fail` anomalies (`e: 'anomaly'`, `p.kind`) stay at zero.

## iOS shell (`release-ios.yml`, TestFlight, App Review)

Preconditions:

- The macOS runner is the only place it builds (no Mac here).
- The secrets that `ios-app.yml` lists are set, and the profile for `com.gamestao.holykicker` is
  current.
- An unsigned compile already ran green on the push that touched the shell. Pushes to `main` that
  touch `client/ios/**`, `client/capacitor.config.ts`, `client/src/platform/ios/**`,
  `client/package.json`, `build/iosApp.mjs`, `build/setIosApp.mjs` or either workflow trigger it.
- A new bridge call raises `bridgeVersion` in `client/ios/App/App/HKBridgeViewController.swift`.

Steps:

1. Tag the commit `ios-vX.Y.Z` and push the tag, or run Actions → `ios` → Run workflow with
   `destination: testflight` (`none` signs the IPA without uploading it). The build number is the
   workflow's run number. The corgi has `release-ios-corgi.yml` with tags `corgi-ios-v*`.
2. In App Store Connect, the build appears in TestFlight after processing. Install it, play a
   run, and check ads (test ads on TestFlight), the ad-free purchase (sandbox account), Game
   Center and the ATT prompt on a fresh install.
3. Submit: pick the build on the version page, update the privacy label if the data sent changed
   (docs/ios.md "Privacy and store listing"), check the review notes (docs/ios.md "Review
   risks"), then Add for Review. A new in-app product rides with a version.
4. After approval, release it (manual or automatic, as set on the version page).

Confirm it landed:

- TestFlight shows the build number; App Store Connect shows "Ready for Distribution".
- The store page shows the new version; the dashboard's `ios` host gets sessions on the new
  bundle `<version>.<run number>`.
- After a new shell, the next hot update counts from that shell (`<new shell>.1`). Updates made
  for the old shell are dropped on the App Store update (`resetWhenUpdate`).

## Release day of the yard stages

The stages (docs/yard-design.md) are built and off in every release. **Rehearsed 2026-12-28 on one computer**:
the switch on in a throwaway commit (engine 69), steps 2 to 5, and steps 7 and 8 with the release web build
against a local server. **Still 未演练**: the push and its deploys, the live server, Playgama and iOS with the switch
on, a real phone. The day they go live, on a **Monday**, in one push to `main`:

1. **Before that Monday**: the kill switch's fix and the `field` rule are live on the web and the server in an
   earlier release, and a real page has heard a rule (docs/rollback.md "Status of the levers"). Without that
   there is no quick way back. The server also needs its fix of 2026-12-28 ("the re-simulation workers start from
   the bundle's own URL"): without it the built server refuses every board and challenge run, and the boards stay empty.
2. **The engine version**: raise `ENGINE_VERSION` (`engine/Engine.ts`) if the live one has never played a stage,
   which holds for 68, and the number `engine/Engine.test.ts` expects; no golden hash moves. Boards and the weekly
   start new with it. Then freeze the version before it: `node server/fixtures/engines/freeze.mjs`, and commit the
   `e68.*` it writes (server/README.md "Older engines"); `oldEngines.test.ts` fails until then.
3. **The constant**: `STAGES_SHIPPED = true` in `client/src/meta/stagesLive.ts`. The tests hold either way.
4. **The challenges**: `STAGE_CHALLENGES_FROM` in `server/src/challengeWire.ts` = that new `ENGINE_VERSION`,
   in the same push, never an engine that is live already: its boards hold open-field runs. The tests hold either
   way. The weeklies' seeds are checked to week 2027-19 (`STAGE_SEEDS` beside it; docs/live-ops.md "As stages").
   For later weeks, or if the engine's stages or a loadout have changed since, run `node build/stageWeeks.mjs` first and list a
   seed for each week it names. To ship the stages without
   it is safe: the challenges stay open-field, and turn with a later engine version.
5. `npm run check`, `npm run smoke` and `npm run sweep:layout` with the switch on, before the push.
6. **Order**: the server first, then the web. CI does that (`deploy-web` waits for `deploy-server`): the server must know
   the new engine and the stage records before a client asks. By hand, keep the same order. Then
   Playgama, then the iOS hot update (docs/yard-design.md section 14), as their own sections say. From the server's
   deploy on, a build still on 68 (Playgama and iOS until their turn, a web tab not yet reloaded) asks for an
   update where the daily and weekly were: keep that gap short. The corgi has no yard art, so none of its builds
   may ship with the switch on.
7. **Check it**, in a fresh tab on h.gamestao.com: a new save starts in stage 1-1; a save with cleared
   chapters shows them with their stars on the path; the daily and weekly name a stage;
   `https://hk.gamestao.com/v1/challenge?engine=<new>` answers records with a `stage`, `?engine=68` without.
   Play one stage to its end and find it on the dashboard under the new build ("stages"). Only a won fifth stage goes
   on a chapter's board (`/v1/boards/s1`), so play the endless yard or a challenge to see a board work: the row
   says "checking" and must be on the board within a minute (locally 3 to 11 s). One that never comes was
   refused, and the problem reports say "re-simulation refused the run". The arena's button plays the
   endless yard (docs/yard.md "The endless yard"), on a board of its own (`/v1/boards/endless`).
   Decide before the iOS update what Game Center's arena board shows: `hk.arena` still sends the old arena's
   best (`client/src/platform/ios/gameServices.ts`), which no longer grows.
8. **Try the way back once** on the live build before relying on it: `node build/gate.mjs field --build=<new build>
   --host=web`, reload the tab (the wave card is back), `remove <id>`, reload (the path is back). Give each change
   15 s before the reload, the server's own reading of its rules. For those minutes real players on that build
   are sent back too, and lose nothing.
9. **If it goes wrong**: docs/rollback.md "The yard stages: back to the open field".

One release later the open-field chapters, the constant and the `field` rule go (docs/yard-design.md section 9).

## After any release

- Note what went out where, with the time: the build id, the engine version, and for Playgama
  and iOS the archive or bundle version. Readings of the data are split at these times.
- Read the dashboard (docs/retention.md) and Playgama telemetry the next day before the next
  release on the same channel.
- If something is wrong, see [rollback.md](rollback.md).
