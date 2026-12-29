# Rollback runbook

What to do when a release is bad: which lever reaches which players, how fast, and the exact
commands. Shipping is [release.md](release.md).

**未演练 (not rehearsed)** marks a step nobody has run for real yet. It is written from the code
and the docs, not from a run. The first time one is used, fix this page with what really happened.

## Which lever when

| Situation | First lever (minutes) | Then |
| --- | --- | --- |
| Web build broken for everyone (blank screen, crash at boot) | Cloudflare rollback of `holy-kicker-web` | revert on `main` so the next push does not bring it back; `gate reload` for tabs still on it |
| The yard stages turn out bad (once shipped) | kill switch `field --all` | "The yard stages: back to the open field" below |
| Web build breaks some devices, or corrupts saves | kill switch `stop --build=` (that build, host `web`); a build from before 2026-12-28 does not hear it: Cloudflare rollback | fix forward; `remove` the rule once the fix is live |
| Server broken (`/health` down, 5xx) | server rollback to `holykicker-api:previous` | fix forward through CI |
| Server wrote bad data | server rollback, then a Mongo restore of last night's archive | — |
| Playgama **sandbox** (the monk) broken | re-upload the previous build's zip and make it live | the kill switch cannot reach it |
| Playgama **catalog** (the corgi, frozen) broken | the owner rolls back in the console | a fixed catalog update; its build is older than the kill switch and does not hear it |
| iOS hot update broken | `ota-ios` with `stop`, plus `revoke` of the bad version | publish a fixed commit with the bad version in `revoke` |
| iOS shell broken | none quick: expedited review of a fixed build | a hot update if the fault is in the web layer |
| An engine change splits or breaks the weekly board | fix forward on the next Monday | rolling back the web moves web players to the old engine's board, which is still there |

Things to keep in mind for every lever:

- **Saves survive going back.** An older build reads a newer save read-only and never writes
  over it (docs/cloud-save.md "Older builds"). It stays that way only while every save-meaning
  change raised `SAVE_VERSION`.
- **Boards are per engine version.** A rollback across an engine bump sends players back to the
  old version's board, which still exists (docs/design.md "Challenge records and engine
  versions").
- **The server must keep serving older clients.** Playgama and iOS lag the web anyway, so a
  client rollback needs no server change. A server rollback must not drop a route that the live
  clients call.

## Status of the levers

What has been run for real, when, and how long it took. Fill in a row the day it is run.

| Lever | Status | Took | Notes |
| --- | --- | --- | --- |
| Kill switch: a real page hears a rule | **未演练 on the live server** | — | builds from before the fix of 2026-12-28 never ask ("Kill switch" below): use the Cloudflare rollback for them. On a local server a page showed `stop`, and played again without the rule; another heard `field`, kept it offline and lost it with the rule |
| The yard stages back to the open field (`field`), and forward again | rehearsed on a local server 2026-12-28 with the release web build, stages on; **未演练 on the live server** | set or remove 0.3 s; the server answers the new rule within 15 s | four pages, both layouts: two heard it at a reload, one on its way back to the lobby, one was back too soon to ask (section below). Wave card, open-field best and boards and the old arena were back; with the rule gone, so were the path, its stars and the endless best. Nothing in the saves was lost either way |
| Kill switch: set a rule, see it, remove it (asked with `curl`, not by a page) | 已演练 2026-12-10 | set or remove 1–3 s; the server answers the new rule within ~15 s | `stop --build=0.0.0+r7drill --host=web`: that build got `stop`, a real build `play`; removed, `play` again |
| Cloudflare rollback of `holy-kicker-web`, then forward again | 已演练 2026-12-10 | command 35 s back, 22 s forward; the page changed ~4 s after each | 5326edce → 6258658d (one version back) → 5326edce; the old build's chunks served 200; it was live ~1 min |
| Server back to `holykicker-api:previous`, then forward again | 已演练 2026-12-10 (by hand, same image) | command 18 s; `/health` down 19 s (502, then 530 until the tunnel restarted) | the box had no `:previous` (see "Server"), so the drill tagged the running image first: the by-hand command was run, not a step back to an older build |
| Mongo restore of last night's archive into a scratch database | 已演练 2026-12-10 | dump 3 s (2.7 MB), restore 47 s | a dump taken by hand (the nightly ones had all failed, see "Server") into `restore.*`: 14,990 documents in 12 collections and 31 indexes, every count equal to `holykicker`'s; `restore` dropped |
| Restore from the off-box copy (R2) | 未演练 | — | waits on the bucket and its key (server/README.md "Backups") |
| Alerts (`watch.yml`) open and close an issue | 未演练 | — | waits on the repo Secret `HK_ADMIN_KEY` and Variable `WATCH_ENABLED` |

## Alerts

Something may be wrong before anyone reports it. `.github/workflows/watch.yml` checks the server
every hour and 4 minutes after each deploy, and opens a GitHub issue labelled `alert` when:

- `/health` fails or the admin endpoint does not answer (`health`, `watch`);
- 5% or more of the server's answers in the last hour were 5xx, over at least 20 (`5xx`);
- a device error is new or rising: 5+ today and at least 4× its daily rate over the week before
  (`error`); after a deploy this is usually the new build;
- the device errors could not be read (`stats`).

The repo is public, so the issue shows kinds and counts only. Read the details with the admin
key (read through sops, never pasted):

```powershell
node build/watch.mjs
```

It prints each alert in full (the error message and its source, the 5xx share), the last hour
minute by minute and the server's last crash messages. Then choose a lever from the table at the
top. The issue closes itself at the first run that finds nothing; `5xx` and crash messages count
from the server's last start, so they reset with a deploy or a rollback.

## Kill switch (web and the Playgama catalog)

Before its first screen, every web and Playgama build asks
`GET /v1/gate?h=<host>&g=<game>&b=<build>&e=<engine>` (`client/src/net/gate.ts`) and gets back
`play`, `reload` or `stop` (docs/platforms.md "Kill switch"):

- **`stop`** covers the loading screen with a "come back later" page, and no run starts. The device
  remembers it (`hk.gate`) and stays stopped offline until the server says otherwise.
- **`reload`** is for the web only. It offers a button that loads the current deploy. If the reload
  brings back the same build, it turns into a stop.

It **fails open**: offline, slow (over 3 s) or failing means play. It is asked at launch and again
on the way back to the lobby (at most every 10 minutes, never in a run), so a player already in a
run is not stopped before that run ends.

It does **not** reach:

- any build from before the fix of 2026-12-28: they never ask, web and Playgama alike
  (docs/platforms.md "Kill switch"). Use the Cloudflare rollback for the web;
- the Playgama sandbox (`backendBlocked`, the monk's only Playgama home);
- iOS (use the hot update's stop and revoke);
- GameDistribution (offline);
- CrazyGames and WeChat (not asked).

Commands (`build/gate.mjs`). The server takes a change at once; a launch may be answered from
rules read up to 15 s earlier. Each command is one change (add one rule, remove one by id, clear),
so two operators never undo each other. If the server cannot reach Mongo it answers 503 and
nothing changes; run the command again.
`HK_ADMIN_KEY` must be in the environment, read through sops in `D:\secrets` (never paste or
print it):

```powershell
$env:HK_ADMIN_KEY = (sops -d --extract '["HK_ADMIN_KEY"]' secrets/holykicker/prod.yaml)
```

```powershell
node build/gate.mjs
```

```powershell
node build/gate.mjs stop --build=0.0.1+e552959 --host=web --note="blank screen on iOS 17"
```

```powershell
node build/gate.mjs reload --build=0.0.1+e552959
```

```powershell
node build/gate.mjs stop --engine-below=58 --host=playgama
```

```powershell
node build/gate.mjs field --all --note="yards crash on old iPads"
```

```powershell
node build/gate.mjs remove 3f2a9c01
```

```powershell
node build/gate.mjs clear
```

- `list` (or no command) shows each rule with its id, 8 hex digits; `remove` takes that id.
- `--dry` prints what would be sent; `--api=http://localhost:8080` targets a local server.
- `--all` (every build) must be given on purpose; narrow it with `--host` (`web`, `playgama`) and
  `--game` (`monk`, `corgi`).
- The build id is the dashboard's build column, `version+sha`.
- Try a rule on a dev build first: `?gate=stop` (or `reload`) shows the page without the server,
  `?stages&gate=field` the lobby sent back.

Status: the client and server halves have tests (`client/src/net/gate.test.ts`,
`server/src/gate.test.ts`). **已演练 2026-12-10** on the live server, the server half only (no page asked it): `--dry`, then
`stop --build=0.0.0+r7drill --host=web`, checked with
`curl "https://hk.gamestao.com/v1/gate?h=web&g=monk&b=0.0.0%2Br7drill&e=63"` (`stop`; a real build
still `play`), then `remove <id>`. Each command takes a second or three; the server's answer
follows within about 15 s.

## Web (h.gamestao.com)

### Cloudflare rollback (fastest) — 已演练 2026-12-10

Workers keep earlier versions of `holy-kicker-web` (`wrangler/web.jsonc`). With a Cloudflare
token that can deploy (CI's `CLOUDFLARE_API_TOKEN`, or `wrangler login` as the owner):

```powershell
npx -y wrangler@4.118.0 versions list -c wrangler/web.jsonc
```

```powershell
npx -y wrangler@4.118.0 rollback -c wrangler/web.jsonc
```

`rollback` with no id goes back one version; give a version id from the list to go further
(`npx -y wrangler@4.118.0 deployments status -c wrangler/web.jsonc` names the live one). Add
`-m "<why>" -y` to skip its questions. Rehearsed 2026-12-10, one version back and forward again:
each command took 22–35 s, and h.gamestao.com served the other build about 4 s after it returned,
with that version's own chunks (the assets travel with the version). A version from before a big
asset change has not been tried.
The dashboard (Workers & Pages → `holy-kicker-web` → Deployments) does the same by hand.

Afterwards:

1. **Revert on `main` at once.** The next green push redeploys `main`'s HEAD and would bring the
   bad build back. Use `git revert <sha>` and push, and CI ships the revert.
2. Tabs still on the bad page: when they ask for a chunk that is gone, they get a 404 and reload
   once onto the restored build. For tabs that never ask, add
   `node build/gate.mjs reload --build=<bad id>`. Remove the rule a day later.
3. The server is not touched. If the bad release changed the server too, see "Server" below.

### Revert and let CI redeploy

`git revert <sha>`, then push to `main`. This is the normal deploy path, which runs on every
push, but it waits for `check` and `smoke` first. Use it when the bad build is not urgent, or
after a Cloudflare rollback (step 1 above). As a rollback it is **未演练**.

## Server (hk.gamestao.com)

- **Automatic**: a CI deploy whose new `hk-api` is not healthy within 90 s restores the previous
  image and files and fails the job (`server/deploy/ci-deploy.sh`). Nothing to do but read the
  job log. This has not been seen to fire (**未演练**). Until 2026-12-10 it was not on the box:
  the forced command `/home/deploy/holykicker-ci-deploy.sh` was still the 2026-10-06 script,
  installed before the rollback was written, so no deploy had kept a `:previous` image or a
  `previous/` folder. Reinstalled 2026-12-10 (the old one kept beside it as
  `holykicker-ci-deploy.sh.2026-10-06`); the 12-14 deploy is its first run. After editing
  `ci-deploy.sh`, reinstall it (server/README.md "Deploy from CI"), or the box keeps the old one.
- **By hand**, after a deploy that was healthy but wrong, or after `npm run deploy:server` (which
  never rolls back) — **已演练 2026-12-10**, onto the same image (there was no older one): the
  command took 18 s and `/health` was down 19 s, as `--force-recreate` restarts the tunnel too,
  once `hk-api` is healthy:

  ```powershell
  ssh blightbloom 'cd /home/deploy/holykicker && cp previous/* . && docker tag holykicker-api:previous holykicker-api && docker compose up -d --no-build --force-recreate'
  ```

  `previous` holds only the one deploy before the current one. Then check
  `https://hk.gamestao.com/health`. Revert on `main` too, or the next green push redeploys it.
- **Bad data**: `hk-backup` dumps the database nightly at 03:00 UTC, keeping 14 days. Restore one
  archive with the `mongorestore` command in server/README.md "Backups". Try it on another
  database first (`--nsFrom='holykicker.*' --nsTo='restore.*'`); `--drop` overwrites the
  collections it holds. **已演练 2026-12-10** into `restore.*` (47 s, every count equal, then
  `db.getSiblingDB("restore").dropDatabase()`). Until that day every nightly dump since October
  had failed (`mongodump` has no `--nsInclude`; `docker logs hk-backup` said `backup failed`), so
  there was nothing to restore. Fixed (`--db`) and live on the box since 2026-12-10, with
  `hk-backup` alone recreated; `docker logs hk-backup` should show a `backup` line each morning.
- **The box lost**: `hk-offsite` copies each night's archive to R2 at 04:00 UTC, kept 30 days.
  Fetch one into a volume and restore from it (server/README.md "Backups"). **未演练.**

## Playgama

- **Sandbox (the monk)**: no remote lever reaches it. Build the last good commit and upload it as
  a new archive (release.md "Playgama"). Do this from a clean worktree at that commit, not the
  shared checkout: `git worktree add <dir> <good sha>`, then `npm ci`, `npm run build:playgama`,
  zip, upload, and make it live. Uploading is routine; uploading an older build to go back is
  **未演练**.
- **Catalog (the corgi, frozen)**: the kill switch does not reach it: its build was frozen before the
  client half was written. Rolling back to the latest release is something **only a person in
  the Playgama console** can do; no tool does it. For a later build that asks, `stop --host=playgama
  --game=corgi --build=<bad id>` comes first (whether the catalog's CSP lets the gate through is
  untested, **未演练**). A fixed `send_playgama_catalog_update` is the
  other way, and it needs the owner's yes.

## iOS

### Hot update: stop and revoke

Actions → `ota-ios` → Run workflow:

- **Stop**: `action: stop` (the theme of the app). It publishes a manifest with nothing to
  download (`stop: true`, no url, `minNativeVersion: "999"`) under the live version. No device
  downloads anything until the next publish. It does not take back an update a device already
  switched to. **未演练.**
- **Revoke**: put the bad version(s) in `revoke`, space-separated, with `stop` or with a publish
  of a fixed commit. The list only grows. A device running a revoked version goes back to its
  shell's own bundle at the next launch; a shell's own bundle is never revoked. **未演练.**
- **Roll forward**: publish a fixed commit with the bad version in `revoke`. Devices download it
  and switch at the next launch. This is the only way back for bundles built for shells up to
  1.0 (29), which ignore `revoke` (docs/ios.md "Hot updates").
- The workflow refuses to publish on a commit without a green CI run; a stop needs no new build.
- Check: the run's "Verify from the outside" step shows the manifest with `stop`. Over the next
  days, `ota_fail` and `boot_fail` anomalies on the dashboard tell whether devices went back.

### Shell

A build in the App Store cannot be taken back. The ways out:

- If the fault is in the web layer, ship a hot update (above).
- If it is native, ship a fixed build and ask for an expedited review in App Store Connect.
- While a version is still rolling out with phased release, pause it in App Store Connect.
- Removing the app from sale stops new downloads only.

All of these are **未演练**.

## The yard stages: back to the open field

For after their release ([release.md](release.md) "Release day of the yard stages"): the open-field
chapters stay in the build for one release as the way back. Progress is kept both ways. The arena goes with
them: its button plays the old arena again, whose best and board are apart from the endless yard's.

- **Web and the Playgama catalog**: `node build/gate.mjs field --all` (or `--build=`, `--host=`). A
  player hears it at the next launch, or on the way back to the lobby when the last ask is 10 minutes old or more
  (`GATE_RECHECK_MS`), never in a run: someone who stays in one long run or in the lobby keeps the stages until
  then. `remove <id>` brings the stages in again, heard the same way. Rehearsed locally 2026-12-28 ("Status of the
  levers"). Look at it in a fresh tab: the lobby shows the wave card, not the path.
- **The Playgama sandbox** never reaches our server: upload a build with `STAGES_SHIPPED` false.
- **iOS** does not ask the gate: publish a hot update of a commit with `STAGES_SHIPPED` false
  (`ota-ios`, as any other). If the bundle itself is broken, name it in `revoke` as well: a device then goes back
  to its shell's own bundle, which plays the open field as long as the shell was built before the stages.
- **GameDistribution** is offline: upload a build with `STAGES_SHIPPED` false (docs/store.md "GameDistribution").
- **The daily and weekly do not go back with it.** They follow the engine version, so on an engine with stage
  challenges a player sent back still gets them as stages (docs/live-ops.md "As stages"). If the yards
  break the game itself, use `stop`, or a rollback of the build. Never set `STAGE_CHALLENGES_FROM` back for an engine
  that has boards already: they would mix both forms. Raise the engine version with it instead.
- **Before rolling the server back** past the release that knows `field`, remove the `field` rules.

## After a rollback

- Write down what happened, when (UTC), which builds it hit, and what was used, in the session
  notes and memory. Data readings are split at that time.
- Remove kill-switch rules that are no longer needed (`node build/gate.mjs`, then `remove <id>`).
  A remembered stop clears on the device only when the server answers without it.
- Fix this page wherever a 未演练 step behaved differently from what it says.
