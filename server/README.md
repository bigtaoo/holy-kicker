# @hk/server: analytics, leaderboards and problem reports

A small Node HTTP service, `hk-api`, at **https://hk.gamestao.com**. The game sends it
analytics batches and finished chapter runs, and reads leaderboards from it. Everything is
anonymous: an install keeps a random id (`hk.install` in the host's storage), and boards show
a tag the server derives from that id (HMAC with `HK_TAG_SALT`), never the id itself.

**Names.** Nobody types a name, so the boards carry no player-made text to moderate (no
`msgSecCheck` on WeChat, no approval for user content on Poki). A player signed in to a portal
account goes by its name: CrazyGames asks for it, and moderates its names itself; on iOS a
player signed in to Game Center goes by its nickname (`GKLocalPlayer.alias`), though Game Center
is not required there. A guest on
a host with accounts (CrazyGames where the page offers them) stays off the boards: the client
neither shows them nor enters its runs. Everyone else (the web, WeChat, hosts without accounts)
goes by a dice name, an adjective, a noun and a number from the string tables' lists
(`board.adjs` / `board.nouns`), rolled on the first launch and rolled again with the die next
to the name in the lobby (`client/src/ui/challenge/playerName.ts`). The server keeps the dice name as one
integer (`packDice` in `src/boardWire.ts`), so each viewer reads it in their own language. It
takes a text name from `crazygames` and `ios` only, checked by `checkName` (length, letters, a blocklist)
as a guard against a client that sends something else as one. A row without either (runs from
before names) goes by a dice name made from its tag.

## API

| Route | What |
|---|---|
| `GET /health` | `{ ok: true }` once the database answers a ping within 2 s (`HEALTH_TIMEOUT_MS`), else 503 `{ ok: false }`: the container's healthcheck, the deploy's wait and the uptime monitor read it |
| `POST /v1/events` | an `EventBatch` (src/eventWire.ts): up to 50 events, names from `EVENT_NAMES`; an event numbered `n` is kept once per session (`_id` `session/n`), so a batch sent again is not counted twice → 204; a batch from an automated user agent (src/audience.ts `automated`) is dropped, also with 204 |
| `GET /v1/beacon?h=crazygames&s=open_touch&b=<build>` | an anonymous load checkpoint (`BEACONS`: `open_*` from the CrazyGames page before the SDK, `loaded_*` from the game's first screen): counted per day, host, build and step, no id, whatever the privacy answer → 204 (dropped, still 204, from an automated user agent) |
| `POST /v1/runs` | a `RunPost`: a `RunEntry` and its replay (up to 3 MB). A new best for the install on its board is kept only with a replay the server can check (src/boardDocs.ts `boardReplay`: an engine the server has, from wave 1, as long as the run, a config the run could have had, src/resim.ts `chapterConfig`) and shows once re-simulated → `{ board, rank, best, status: pending \| lower \| unverified \| unranked, tag }`, the rank provisional (where it would place among the shown rows); `best` only for a run kept (`pending`), never for one `unverified` (rank 0), and the client shows a pending rank as still being checked (`results.rankPending`); a stage run that enters no board answers `unranked` with an empty `board` and rank 0 ("Stage runs" below); its `name` or `dice`, if the rules take it, becomes the install's name. The run's loadout must be owned (src/owned.ts, src/runRoutes.ts): with `cloud`, the restore code of a cloud save the client synced just before, the server reads that save (`OWNED_SAVE_VERSION` or newer, the same game, the server's engine) and answers 400 `not owned: <relic \| monk \| sutras \| technique \| form \| inscriptions \| stats>` for a relic, monk, sutra count, technique, relic form or inscription it does not hold, or stats above its gear, training and blessings; with no save to read (no `cloud`, an old save, offline hosts) a run whose stats come within 90% (`NEAR_CAP`) of the board's cap is kept with `flag: 'cap'` for the operator to look at (not shown on the board) |
| `POST /v1/name` | a `NameEntry` `{ install, host, name \| dice }`: the install's name on every board → `{ ok: true }`, or 400 `bad name` |
| `POST /v1/cloud/new`, `/gc`, `/read`, `/write` | the silent cloud save (src/cloudSave.ts, store src/cloudVault.ts, wire src/cloudWire.ts): make a slot, find or make a Game Center player's slot from a signed identity, read a slot, write it with the revision it merged from (409 with the slot's save on a stale one). Bodies, answers and limits: docs/cloud-save.md "The server" |
| `GET /v1/boards/c<N>[h]` | top 50 of chapter N (h: hard), plus the caller's own row (header `x-hk-install`); `GET /v1/boards/arena` the arena's (a `RunEntry` with `arena: true`, ranked by waves, then time survived), `GET /v1/boards/endless` the endless yard's (`endless: true`, ranked the same way; docs/yard.md "The endless yard") |
| `GET /v1/boards/s<N>[h]` | top 50 of chapter N played in stages: its fifth stage's clear time, fastest first ("Stage runs" below) |
| `GET /v1/challenge` | the open challenges (`ChallengeList`, src/challengeWire.ts) and the server's clock: today's daily, made from the UTC date (src/challenge.ts `dailyOf`: id `d20261019`, seed, chapter `furthest`, 20 waves (`DAILY_WAVES`), the server's `ENGINE_VERSION`), and this week's weekly (`weeklyOf`: id `w2026-43`, Monday 00:00 UTC to Monday, its relic, monk, sutras and chapter picked by hand in src/weeklies.ts, else a rotation, the stage form's its own). `?engine=<ENGINE_VERSION>` names the engine the client plays on, for the challenges as stages ("Stage challenges" below; off, so nobody gets them yet) |
| `POST /v1/challenge/runs` | a `ChallengeRun`: the challenge id, a `RunEntry` and its replay (up to 3 MB). Checked against the record (src/challenge.ts: still open or closed at most 2 h ago (`LATE_MS`); `misfit`: the same engine version, the record's seed and waves, no revives, normal mode, a replay from wave 1, the run's chapter, relic and monk matching the replay's; a weekly's also its loadout: that relic and monk with no form, exactly its sutras, no stat bonus, no technique and no inscriptions), then, a daily's, checked for ownership as `POST /v1/runs` is (`cloud`, a `flag: 'cap'` near the cap; a weekly's fixed loadout needs none), then kept once per install per board (`<challenge>-e<engine>-c<chapter>`): a run that would rank in the top 100 (`RESIM_TOP`) waits `pending` for re-simulation, and one in ten of the rest (`SPOT_SHARE`, a spot check) too; the others enter unverified (a weekly keeps each install's best run instead: `lower` for one no better) → `{ board, status: pending \| ranked \| repeat \| lower, rank, total, tag }` |
| `GET /v1/challenge/boards/<board>` | top 50 of a challenge board, plus the caller's own row (`mine`, header `x-hk-install`) and whether it is still `pending`; a weekly's also lists its top 3 verified runs (`top`: tag, pick timeline, whether a replay is kept). Rows here and on the chapter boards carry `mark` (1–3), the tier their install reached in last week's weekly (src/marks.ts) |
| `GET /v1/challenge/boards/<board>/replays/<tag>` | the `ReplayWire` of a weekly top-3 run, to watch; 404 for any other |
| `POST /v1/reports` | a `Report`: the player's note, device, chapter and wave, and a replay of the run (up to 3 MB) → `{ id }` |
| `GET /v1/reports?limit=50` | the newest reports without their replays; `Authorization: Bearer $HK_ADMIN_KEY` |
| `GET /v1/reports/<id>` | one report whole, replay included (same key) |
| `GET /v1/replays/wanted` | `{ want }`: whether the install in `X-HK-Install` is asked for its run replays (`COLLECT` in src/replayShelf.ts) |
| `POST /v1/replays` | a `RunReplay`: a run's id, how it ended (`won`, `lost`, `quit`, or `hidden` for the run so far when the game went to the background) and its replay; 403 from an install not asked; a full shelf drops its oldest replays to make room (507 only for one bigger than the whole shelf) |
| `GET /v1/replays?limit=100` | the newest collected replays, `{ name, at, bytes }`; `GET /v1/replays/<name>` one whole (admin key) |
| `POST /v1/forget` | a player deleting their own data from the game (Settings › Account & data › Delete my data, src/forget.ts): body `{ install, code? }`, the install id the device holds (required: a code alone is refused, 400 `no install`) and its cloud save's code; deletes as the admin route below does and answers the same; its own rate bucket (`forget`, 2 then 1 a minute) |
| `POST /v1/admin/forget` | deletes a player's data on their emailed request (privacy page "Your rights"; src/forget.ts), admin key: body `{ install, code }`, either or both. `install` (the play ID they email) drops its events, `installs` and `active` records, board and challenge rows, name, problem reports and collected replays; `code` (a restore code, as typed) drops that cloud slot, which no install links to → `{ install: { events, installs, active, boards, challenges, names, reports, replays }, cloud }`, how many of each went. Anonymous load beacons stay. The `events` delete uses the `{ install: 1 }` index (built on start since M-B) |
| `GET /v1/gate?h=web&g=monk&b=<build>&e=<engine>` | the kill switch (src/gate.ts, wire src/gateWire.ts, docs/platforms.md "Kill switch"): what a web or Playgama build does before its first screen → `{ action: play | reload | stop, field?: true }` (`field`, from rules of its own beside the action: play the open field, not the yard stages; 400 `bad ask` from a host that does not ask); the rules are read from Mongo (`meta`, `_id: gate`) at most every 15 s (`GATE_TTL_MS`; a launch is answered from the last read while a fresh one runs behind it), the last known kept while the store fails (tried again after 5 s, `GATE_RETRY_MS`); a stop beats a reload, no rule that fits means play |
| `GET /v1/admin/gate`, `POST /v1/admin/gate` | the kill switch's rules, admin key: GET → `{ rules: GateRule[] }`, each with its `id` (8 hex digits) and `at`; POST one change: `{ add: GateRule }` → `{ rules, id }` (409 `full` past 50; a rule names a build, an engine below which it applies, or `all: true`, so a slip cannot stop every build), `{ remove: id }` → `{ rules }` (404 `no such rule`), `{ clear: true }` → `{ rules: [] }`. Each change is one atomic update in Mongo, so two operators never undo each other; a store error is 503 `store`, never an empty list. `node build/gate.mjs` reads and changes them |
| `POST /v1/codes/redeem` | a `CodeRedeem` `{ install, code, host, game }` (src/codes.ts, wire src/codeWire.ts, docs/live-ops.md "Gift codes"): a gift code as typed (case, spaces and dashes ignored), once per install → `{ id, reward: { copper?, jade?, drops? }, again? }` (`again` when this install had it already, so a lost save is paid again without a second use); 404 `unknown`, 410 `expired`, 409 `used up`, 403 `host` (iOS and WeChat take none). The server keeps each code's HMAC, never its text; tries are rate-limited per address, and claims too: 3 a day per address (an IPv6 /64) and group (a batch, or one public code), answered 429 `address rate` with the claim taken back (`codeClaim` in src/liveops.ts); an `again` is not a claim and never counts |
| `GET /v1/admin/codes`, `POST /v1/admin/codes` | the operator's codes, admin key: GET → `{ codes: CodeRow[] }` (hint, reward, uses and used, days, game, note, stopped; never a code's text); POST one change: `{ add: { code, reward, uses?, from?, to?, game?, note? } }`, `{ batch: { n, prefix?, reward, ... } }` (answered once with `made`, the batch's codes, which are not kept) or `{ stop: id }`. A reward is capped by balance.json `codes.max`. `node build/codes.mjs` reads and changes them |
| `GET /v1/live` | the operator's event schedule over each build's shipped one (src/live.ts, wire src/liveWire.ts, docs/live-ops.md "Events") → `{ events: LiveEvent[] }`: `{ id, template: lanterns \| bounty, from, to (UTC days yyyymmdd), game?, note? }`, ended ones dropped after 14 days; anyone |
| `GET /v1/admin/live`, `POST /v1/admin/live` | the schedule, admin key: POST `{ add: LiveEvent }` (also replaces one by id, a shipped one too), `{ end: id }` (today its last day) or `{ remove: id }` → `{ events }`. `node build/live.mjs` reads and changes it |
| `GET /v1/admin/watch` | the alert job's reading (src/watch.ts), admin key: `{ since, at, minutes, messages, alerts }` — this process's answers per minute over the last hour with their 5xx, its last 30 distinct crash messages, and `alerts`: a 5xx share of 5% or more over at least 20 answers in the hour, and each device error (`anomaly`) seen 5+ times today and at least 4× its daily rate in the week before. In memory, so it starts empty at each deploy. `node build/watch.mjs` reads it ("Alerts" below) |
| `GET /v1/stats?days=14&host=crazygames&to=2026-10-09` | operator numbers (src/stats.ts): daily actives, new installs, runs, boards (with the waves lost runs ended on), the first clears of each board (days and runs it took the window's new installs), retention cohorts (D1/3/7/14/30, null until the day is over), the new-player funnel, new installs by device, browser or app, browser, system and country (src/audience.ts: the user agent, the session's `device` and `app` (CrazyGames' `applicationType`, which tells its Android and iOS apps from browsers; else a web view guessed from the user agent) and Cloudflare's `CF-IPCountry`, kept once per install), D1 by what day 0 looked like, battle frame rates by device, system and build with the worst snapshots (`perf` events, src/perf.ts; GPU class, memory and cores from the launch's `session` event) with the textures, texture MB and display objects held, device anomalies by day, by build and kind, with the top errors by message and source (`anomaly`), and a `diagnosis`: findings over both (src/diagnose.ts: leaks within and across runs, memory, lost contexts, stalls, errors, slow devices, a frame-rate drop after a deploy) with the numbers and where in the client to look; `stages` (src/stageStats.ts): per stage of a chapter, "3-2" and hard "H3-2", the runs finished, won and given up, their median lengths, the yards cleared and the doors taken with what stood beside them, and `perf.byStage` its frame rates; `host` optional; `exp` (`kickhint` or `kickhint:spot`) keeps the per-install numbers to one experiment's or arm's installs and `testers=1` keeps installs marked as testers in (docs/experiments.md); `to` (UTC day) ends the window early, for a past week or one finished day (`days=1`), while returns still count up to today; `live` (src/liveStats.ts): shares by source, target and kind, share-card opens, event steps claimed and the operator's codes and events; `economy` (src/economy.ts): buys by item and how with the jade and copper spent, claims by kind with what they paid (docs/retention.md "Economy"); `arms`: per experiment arm, besides the day-0 numbers, how many first runs had a kick and their average wave (docs/experiments.md "kickhint"); `Authorization: Bearer $HK_ADMIN_KEY` |
| `GET /privacy` | the game's privacy policy (src/privacy.en.html; `?lang=zh` or a Chinese browser gets src/privacy.zh.html), linked from the game's settings and its consent card |
| `GET /dash` | the operator's dashboard over `/v1/stats` (src/dash.html; asks for the admin key, keeps it in the browser). How to read it and what to change: docs/retention.md |

A run ranks by: a win over any loss, then more waves, then less time (`runScore`). Every request
is checked whole (`src/rules.ts`) and refused on anything unexpected; a run that could not have
happened (a win short of the last wave, under 4 s per wave) is refused too. Each caller IP has a
token bucket per route (`RATES` in `src/routes.ts`, the route's bucket named by `rateOf`), charged
from the headers before the body is read (429 and the connection closed). Runs are also limited per
install, whatever the address (`RATES.install`: a burst of 8, then 3 a minute, shared by `/v1/runs` and
`/v1/challenge/runs`): past it 429 `{ error: 'install rate' }` (`INSTALL_LIMITED`). A client keeps a
chapter-board run refused so and sends it again later (its board outbox); a challenge run past the
limit is lost (the client does not resend those), which the burst of 8 leaves only to an install
sending far faster than anyone plays. The buckets that
have filled up again are swept once a minute (`Limiter.SWEEP_MS`). At most `BIG_READS` (32) bodies
over 32 KB (`MAX_BODY`) are read at once (`BodyGate` in `src/http.ts`); past that a big POST gets 503 with
`retry-after: 5`. Clients before 10-22 drop a run or a report on a 503 rather than retry, and every run
end sends its replay next to its run, hence the room. A body not fully read within `BODY_MS` (20 s) is
cut off with 408, so a slow upload cannot hold a place.

**Chapter-board runs** are re-simulated by the same queue as challenge runs (below), with the
chapter's config rules (`chapterConfig`: all 50 waves, the run's chapter, mode, relic and monk, up
to 3 revives, no mutator). Its stat bonus may not exceed what a save can reach (src/statCaps.ts, from
`client/src/meta/balance.json`: every gear slot at its best tier with all affixes, the whole training
line, every star blessing, the most grit, and on chapter 1 in normal mode the novice's head start; a
challenge, arena or endless run gets no grit or novice part). The cap is the same for every chapter (a player
with everything can replay any of them); a stat over it, or one no source gives, refuses the run as
`config`. A first best waits as a hidden `pending` row with its replay; a better
one waits as `next` beside the shown best, so a refused run never costs the install the best it
had. Verified, the run shows and its replay is dropped; refused, it goes and its replay is kept as
a problem report. Rows kept before the boards were checked have no `state` and stay shown. A run
with no replay (an older client), from an engine the server lacks or resumed from a snapshot is not kept.

**Stage runs** (docs/yard-design.md: a chapter as five stages of four walled yards and a hall;
src/stageWire.ts, in no release's client yet). A `RunEntry` may carry `stage` (1 to 5), and beside it
`yards` (cleared, 0 to 4) and `doors` (the signs taken, in order, an array); `checkRun` refuses the
run (400) when one of them is malformed, cannot go with the wave reached, or stands on a run without a
`stage`, and never drops one. A run with none of them is an open-field run, as before. The boards are named
`s<N>` and `s<N>h` (the corgi's `s<N>-corgi`), apart from the open field's `c<N>`: the clear time of
the chapter's fifth stage, won, one row per install. A lost run and stages 1 to 4 answer `unranked`
and nothing of them is kept, neither row nor replay (the client keeps those stages' personal bests). A
board run is re-simulated as above, with `stageRunConfig` in place of the chapter's rules: the
engine's own `stageConfig` for that chapter and stage, no development field (`plan`), the same stat
caps, up to 3 revives; the first run's config only on 1-1 in normal mode. The verdict is `config` when
the replay's stage is another than the entry's, or when an older engine has no stages.

**Stage challenges** (docs/live-ops.md "As stages"; built on both sides, off in every release). The daily
as stage 2 of the player's furthest chapter and the weekly as the fifth stage of its chapter, both 17
waves: a record with a `stage` is one, a record without is today's. One constant turns them on,
`STAGE_CHALLENGES_FROM` in src/challengeWire.ts, read by the client too (its offline daily takes the same
form): null, or the first `ENGINE_VERSION` whose client plays them. `GET /v1/challenge` answers stage records only to a client that names such an engine
(`?engine=`); one that names none, a malformed one or an older one gets today's records, and a run is
checked against the form its replay's engine was given. Set it in the push that raises
`ENGINE_VERSION`: boards are per engine, so no board then mixes the two forms. A stage challenge's run
is refused (`misfit`) with `stage` when its entry or config is for another stage or for none (or is a
stage on today's record), and with `config` when its config is not the engine's own `stageConfig` with
the record's seed and mutator: no revives, no `variety`, no more stats than `CHALLENGE_CAPS`. Both are
checked at the door, since a run outside the top 100 enters without a re-simulation. The doors offered
need no field: they follow from seed, chapter and stage. The stage weekly's loadout comes from a list of ten,
`STAGE_WEEKLIES` in src/challengeWire.ts, by the week (`stageWeekly`, which the client's `?challenge&stages` reads
too); an entry in src/weeklies.ts overrides it. Its seed is the week's own (`weeklySeed`), as on the open field, but for the weeks
listed in `STAGE_SEEDS` beside it, whose own seed no bot won on both screens. `node build/stageWeeks.mjs` plays the coming weeks by
bots and finds a seed for one that needs it (docs/live-ops.md "As stages"). Boards, ids, limits and re-simulation are the
other challenges' (below).

**Older engines.** A client not yet updated, or a run queued across a deploy, records on an older
`ENGINE_VERSION`. The bundle carries the last 3 engines before the current one (`OLD_ENGINE_COUNT`
in `build.mjs`): each version's `engine/` as git had it before the next bump (`build/engines.mjs`,
shared with `npm run replays`), put in place of the empty `src/oldEngines.ts` and loaded on first
use (`src/engines.ts` `engineFor`). A board run from one of them is kept and re-simulated on it (its
config checked then, by that engine's lists). A run whose engine the server does not have, or an
older engine that throws on it, is never deleted or reported: it is kept aside as `stale` (the row's
`state`, or `stale` beside the shown best), on no board, and the install's next run takes its
place. The deploy job checks out the whole history and fails when a version is missing
(`HK_OLD_ENGINES_STRICT`); a shallow `npm run check` only warns and bundles fewer.
The tests play real old engines: `fixtures/engines/` holds a frozen copy of each version the bundle
carries (`e<v>.mjs`, from git) and runs the bot recorded on it (`e<v>.runs.json`), and
src/oldEngines.test.ts checks every one verifies on its own engine and a one-byte change is refused.
After an `ENGINE_VERSION` bump run `node server/fixtures/engines/freeze.mjs` (it freezes the new old
version and skips the ones already frozen) and commit what it writes; the test fails until then.
Versions that drop out of `OLD_ENGINE_COUNT` may be deleted.

**Challenge runs** (docs/live-ops.md "Challenges") are re-simulated off the request path
(src/resimQueue.ts), in worker threads (src/resimPool.ts: `HK_RESIM_WORKERS`, default 1, each about
35 MB, a 64 MB heap cap; the worker is the server's own bundle started by src/index.ts as one), as
many runs at once as there are workers, so the API thread never replays a run itself. A worker that
dies or takes over 2 minutes (`VERIFY_TIMEOUT_MS`) is replaced and its run queued again; a run that
fails so 3 times (`MAX_TRIES`) is refused and reported like a mismatch (`resim`), so one replay
cannot take a worker down at every start. A worker that dies before it is ready never ran its run:
the pool gives the run to a fresh one, and after 3 such deaths in a row (`MAX_START_FAILURES`) logs
it and re-simulates on the API thread until a restart. `HK_RESIM_WORKERS` takes a whole number from
0 to 8 (anything else logs and keeps the default); the start log says which way runs are checked.
`HK_RESIM_WORKERS=0` (and the tests) step one run at a time on the API thread instead, a
slice of ticks per turn of the event loop (src/verifier.ts). The
replay must land on the `hashState`, outcome, wave, level and time the run claims
(src/resim.ts); then the run enters the board with its pick timeline (each level-up and shrine:
tick, wave, cards offered, card taken). A mismatch drops the run and is kept as a problem report
with the replay (it may be a determinism bug, not a cheat); a run with no engine here (`engine`) is
kept aside `stale` instead, as for the boards. After a restart the queue picks up
the store's pending runs again. The queue holds at most 10,000 runs (`QUEUE_CAP`); a run past it
stays pending in the store, and once the queue has drained it reads the store's pending runs again
(every minute while the store fails), so a burst never waits for a restart.

**Problem reports** come from the pause panel's "Report a problem" (`client/src/ui/panels/problemReport.ts`):
the host's text box (a DOM dialog on the web, `wx.showModal` on WeChat), then the note with an
`engine/replay.ts` Replay: the RunConfig, the start wave, the commands that changed something
(5 numbers each) and the tick and `hashState` at the moment of the report. `checkReplay` plays it
back and says whether it lands on the same hash (it needs the same `ENGINE_VERSION`), and
`replayEngine` gives an engine to step through it. Offline development builds save the report as
a JSON file instead.

`npm run replays -- --fetch=50` (with `HK_ADMIN_KEY` set), or `npm run replays -- report.json ...`,
reads replays for the operator (`src/replayStats.ts`, `src/replayReport.ts`): per run the damage by
source, each death with what was around the hero, a row per wave (kills, health, how many mobs were
on screen and near, how clumped they stood), how the stick was played (idle, circling, leading the
horde behind the hero), and across runs how often each card was taken when offered. Each replay
plays on the engine it was recorded with: an older `ENGINE_VERSION`'s `engine/` is taken from git
into a temp cache. A run reported twice counts once in the totals.

Collected run replays: for the early days the server asks installs for every real run's replay
(`COLLECT` in `src/replayShelf.ts`: the percent of installs, by a hash of the id, and the last day;
now 100% until 2027-03-31; lower it and push to stop sooner). The client asks once per launch and
sends at the run's end and, for the run so far, when the game goes to the background
(`client/src/net/runReplays.ts`), only while the player allows statistics. Each is kept under the
install's tag and the run's id (a later send of the run replaces the earlier) as a gzipped file in
`HK_REPLAY_DIR` (the `replays` docker volume, `/data/replays`), for 15 days, at most 2 GB (the
oldest go first when full); without `HK_REPLAY_DIR` in memory. `npm run replays -- --collected=200`
reads them; `--host=crazygames` or `--build=<build>` keeps only that host's or build's.

The client side is `client/src/net/` (`Backend`: queue, flush every 20 s and on hide, best
effort) and `client/src/ui/challenge/boardPanel.ts` (the Ranks button on the lobby's chapter card). A run
goes on a board only when no dev URL switch bends the rules (`rankedRun` in `game/scene.ts`).
Development builds stay offline unless `?api=http://localhost:8080`; a release reads no `?api=`
(`apiBase` in `client/src/net/backend.ts`), so no link can point a player's install id elsewhere. WeChat stays offline
until the backend has an ICP-filed domain on the mini-game's request whitelist.

## Storage

MongoDB Atlas, a cluster of its own (`cluster0.qcp0r96`, not daydayup's), database `holykicker` (`HK_MONGO_DB`):
`events` (TTL 90 days; `perf` and `anomaly` ones go after 28 days, `PERF_KEEP_DAYS`, by a weekly prune: `Store.prune` in src/store.ts, looked at a minute after start and every 6 hours, and run when the last run, kept in `meta`, is 7 days old), `installs` (one per install, src/players.ts: first day, host, first build, the days it came back, its day 0 and its way to each board's first clear, folded as batches arrive), `active` (install per day), `best` (one
per install per board), `challenge` (one per install per challenge board: pending with its replay until re-simulated, then entered with its pick timeline; no TTL yet), `names` (one per named install, by tag: a portal name or a dice name), `reports` (TTL 180 days), `beacons` (anonymous load checkpoints: one counter per day, host, build, step and game; no TTL), `cloud` (one cloud-save slot per player, keyed by its "restore code", a secret the device keeps and never shows, src/cloudVault.ts; TTL 30 days after its last write, `CLOUD_LIMITS.slotDays`), `meta` (bookkeeping: when the prune last ran; the kill switch's rules, `_id: gate`). Without `HK_MONGO_URI` the server keeps everything in memory
(development, tests).

## Running

```bash
npm run dev -w server        # memory store on :8080
npm test -w server
```

## Deploy

It runs on the box daydayup owns (Hetzner `blightbloom`; ssh alias `blightbloom`, whose address
`ssh -G blightbloom` prints and CI reads from the secret `SERVER_DEPLOY_HOST`, not from this
public repo) and shares nothing with daydayup but the machine: its own compose project in
`/home/deploy/holykicker` (`deploy/`), its own network, its own Atlas cluster, its own secrets.
Three containers: `hk-api` (256 MB, heap capped at 160 MB; no published port), `hk-tunnel`
(cloudflared) and `hk-backup` (a nightly `mongodump`, "Backups" below). The
box's ports 80/443 are daydayup's Caddy, so the way in is a Cloudflare Tunnel: `hk-tunnel`
dials out to Cloudflare, which serves https://hk.gamestao.com and passes the requests down to
`http://api:8080`. The client's address arrives in `CF-Connecting-IP`.

The corgi reskin shares this backend (docs/reskin.md "Builds"): its builds name themselves on
every request (`game: 'corgi'`, `src/game.ts`), the server keeps the tag on what it stores (Holy
Kicker's documents carry none) and gives the corgi boards of its own (`c3-corgi`). The dashboard
picks the game; `GET /v1/stats?game=corgi` reads the corgi's numbers, Holy Kicker's when not given.

Every green push to `main` deploys it (`.github/workflows/ci.yml`, job `deploy-server`, before
the web build goes out); a push that leaves the bundle unchanged restarts nothing. By hand:

```bash
npm run deploy:server        # build, ship, docker compose up, wait for both containers
```

A deploy from CI keeps the image that ran before it as `holykicker-api:previous` and its files in
`/home/deploy/holykicker/previous/`; when the new `hk-api` is not healthy within 90 s (its
healthcheck reads `/health` every 30 s, so a server that cannot reach Atlas counts as down), it
puts both back, starts the previous server and fails the job. `npm run deploy:server` by hand
does not roll back. To go back by hand:

```bash
ssh blightbloom 'cd /home/deploy/holykicker && cp previous/* . && docker tag holykicker-api:previous holykicker-api && docker compose up -d --no-build --force-recreate'
```

### Uptime

Nothing on the box watches it from the outside; an external monitor does (the operator sets it up
once, by hand): a free UptimeRobot (or Better Stack) HTTP(S) monitor on
`https://hk.gamestao.com/health`, every 5 minutes, alerting by e-mail after 2 failures, with the
keyword `"ok":true` if the plan offers keyword checks. `/health` answers 503 when Atlas does
not, so it catches a database outage as well as a dead container or tunnel.

### Alerts

`.github/workflows/watch.yml` runs `node build/watch.mjs --issue` every hour (minute 23) and 4
minutes after each `ci` run on `main` (so after each deploy). It reads `/health` and
`GET /v1/admin/watch`; when anything is wrong it opens one GitHub issue labelled `alert` (GitHub
mails the repo's watchers), adds a comment when a new kind joins, and closes it with "All clear"
once a run finds nothing. The repo is public, so the issue names only kinds and counts (`5xx`,
`error ×3`, `health`); the messages are for `node build/watch.mjs` run by hand with the admin key
(docs/rollback.md "Alerts"). It needs the repo Secret `HK_ADMIN_KEY` and the Variable
`WATCH_ENABLED=true`; without the variable the job is skipped.

### Backups

`hk-backup` (docker-compose.yml) runs `mongodump` of the `holykicker` database every night at
03:00 UTC into the `holykicker_backups` volume, one gzipped archive a day, and deletes those
older than `HK_BACKUP_DAYS` (default 14, set in `.env`). It reads with `HK_MONGO_URI`, so it
needs no secret of its own; `docker logs hk-backup` shows each night's file and size. A copy
on the same box guards against a bad write or a dropped collection, not against losing the box;
Atlas keeps the data apart from it. On an Atlas tier with Cloud Backup (Flex or M10 and up; M0
has none), also turn on Atlas → the cluster → Backup with a daily snapshot kept 7+ days, which
restores in place from the Atlas UI. (Until 2026-12-10 the dump passed `--nsInclude`, which only
`mongorestore` knows, and failed every night; if `docker logs hk-backup` ever says
`backup failed`, read the line above it.)

**Off the box**: `hk-offsite` (docker-compose.yml, `rclone/rclone`) copies the last two days'
archives to a private Cloudflare R2 bucket every night at 04:00 UTC, an hour after the dump. It
copies, never syncs, so nothing it does removes a file; the bucket's lifecycle rule drops objects
after 30 days. It reads the archives read-only and holds only the bucket's own key, from `.env`:

```bash
HK_OFFSITE_BUCKET=holykicker-backups
RCLONE_CONFIG_OFFSITE_TYPE=s3
RCLONE_CONFIG_OFFSITE_PROVIDER=Cloudflare
RCLONE_CONFIG_OFFSITE_ENDPOINT=https://<account id>.r2.cloudflarestorage.com
RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID=...
RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY=...
```

The key is an R2 API token with Object Read & Write on that one bucket. Without
`HK_OFFSITE_BUCKET` the container logs `off-site copy off` and idles. `docker logs hk-offsite` shows
each night's `off-site copy done` (or `failed`). Copy one now, without waiting for 04:00:

```bash
ssh blightbloom 'cd /home/deploy/holykicker && docker run --rm --env-file .env -v holykicker_backups:/backups:ro rclone/rclone:1.69.1 copy /backups "offsite:holykicker-backups" --include "holykicker-*.archive.gz" --max-age 48h --s3-no-check-bucket -v'
```

Restore from R2 (the box lost, or its volume): fetch an archive into a fresh volume, then restore
it as below with that volume. On a new box, write `.env` first ("Deploy from CI").

```bash
ssh blightbloom 'cd /home/deploy/holykicker && docker run --rm --env-file .env -v hk_restore:/restore rclone/rclone:1.69.1 copy "offsite:holykicker-backups/holykicker-2026-12-10.archive.gz" /restore -v'
```

Restore one night's archive (it overwrites the collections it holds; try it on another
database first with `--nsFrom='holykicker.*' --nsTo='restore.*'`):

```bash
ssh blightbloom 'cd /home/deploy/holykicker && docker run --rm --env-file .env -v holykicker_backups:/backups mongo:8.0 sh -c '''mongorestore --uri="$HK_MONGO_URI" --gzip --archive=/backups/holykicker-2026-10-22.archive.gz --nsInclude="holykicker.*" --drop''''
```

The image is pinned: an exact Node image in `deploy/Dockerfile`, and in `deploy/package.json`
mongodb and, through `overrides`, every package under it at the root lockfile's versions (no
lockfile ships: the box's deploy script takes a fixed set of files). `src/deployPins.test.ts`
fails when the root lockfile moves without them; bump both on purpose.

### Deploy from CI

CI holds an ssh key (`D:\cloud\holykicker_ci_ed25519`, the only readable copy; the private
half is the repo Secret `SERVER_DEPLOY_KEY`) that can do one thing on the box: it is registered
in `/home/deploy/.ssh/authorized_keys` as
`command="/home/deploy/holykicker-ci-deploy.sh",restrict ssh-ed25519 AAAA... holykicker-ci`, so
whatever it asks for, sshd runs `server/deploy/ci-deploy.sh` as `deploy`, with no pty and no
forwarding. Repo Secret `SERVER_DEPLOY_HOST`: the box's address (`ssh -G blightbloom | grep '^hostname'`),
kept out of the public workflow file. Repo Variables: `SERVER_DEPLOY_ENABLED=true`, `SERVER_SSH_KNOWN_HOSTS`
(the box's ed25519 host key line under that same address, checked against
`/etc/ssh/ssh_host_ed25519_key.pub`).

The live script sits outside the deploy target so a deploy cannot replace it; after editing
`ci-deploy.sh`, install it again:

```bash
tr -d '\r' < server/deploy/ci-deploy.sh | ssh blightbloom 'f=/home/deploy/holykicker-ci-deploy.sh; cat > $f.new && bash -n $f.new && chown deploy:deploy $f.new && chmod 700 $f.new && mv $f.new $f && md5sum $f'
```

The md5 should equal `tr -d '\r' < server/deploy/ci-deploy.sh | md5sum`. (`install … /dev/stdin`
fails over this ssh.) Last reinstalled 2026-12-10; the 2026-10-06 script it replaced had no
automatic rollback.

Secrets live in `D:secrets` (`secrets/holykicker/prod.yaml`); the box keeps them in
`/home/deploy/holykicker/.env`, which the deploy never touches. To (re)write it:

```bash
sops -d --output-type dotenv secrets/holykicker/prod.yaml | ssh blightbloom 'umask 077; cat > /home/deploy/holykicker/.env; chown deploy:deploy /home/deploy/holykicker/.env'
```

Variables: `HK_MONGO_URI` (the box's IP is on that Atlas project's Network Access list),
`HK_MONGO_DB`, `HK_TAG_SALT` (never change it: every tag, so every board name, would change),
`HK_ADMIN_KEY`, `HK_TUNNEL_TOKEN` (the tunnel's connector token).

The tunnel is remotely managed (Cloudflare Zero Trust → Networks → Tunnels): its one public
hostname is `hk.gamestao.com` → `http://api:8080`, and Cloudflare keeps the proxied (orange)
DNS record for it.
