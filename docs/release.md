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
`WEB_DEPLOY_ENABLED` are `true` (`NEW_WEB_DEPLOY_ENABLED` stays `false` while the corgi is frozen).

1. Push to `main`. `.github/workflows/ci.yml` runs:
   - `check`: `npm run check`.
   - `smoke`: builds the web, CrazyGames, Playgama and iOS dists and plays each in headless
     Chrome (`build/smoke.mjs`). On failure it uploads `smoke-shots`, the last screen of each
     build. It also keeps the hidden source maps as the artifact `sourcemaps-<sha>` for 90 days.
   - `deploy-server`: ships the backend to `blightbloom` (`server/deploy/ci-deploy.sh`). If the
     new server is not healthy within 90 s it puts the previous one back and fails the job.
   - `deploy-web`: runs only if the server deploy succeeded or was switched off. It runs
     `npm run build`, then `npx -y wrangler@4.118.0 deploy -c wrangler/web.jsonc` (the worker
     `holy-kicker-web` on h.gamestao.com), then fetches h.gamestao.com from outside.
2. A push that changes nothing in the server bundle restarts nothing on the box.
3. The server can also go out by hand with `npm run deploy:server`. That path has **no automatic
   rollback** (server/README.md "Deploy").

Confirm it landed:

- In the Actions run, all four jobs are green.
- `https://hk.gamestao.com/health` answers `"ok":true`.
- Open h.gamestao.com in a fresh tab and play past the first level-up. Hashed assets are cached
  for a year (`build/cacheHeaders.mjs`); `index.html` is not. A tab still holding the old page
  that asks for a chunk that is gone gets a 404 and reloads itself once.
- Within the hour, the dashboard (https://hk.gamestao.com/dash, host `web`) shows the new build
  id with sessions and runs, and no new top error under "device anomalies".

## Playgama

The monk lives in the **sandbox** (app `cmvb4gwc20b3skl0h3pd52i5a`), which plays offline: the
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

## After any release

- Note what went out where, with the time: the build id, the engine version, and for Playgama
  and iOS the archive or bundle version. Readings of the data are split at these times.
- Read the dashboard (docs/retention.md) and Playgama telemetry the next day before the next
  release on the same channel.
- If something is wrong, see [rollback.md](rollback.md).
