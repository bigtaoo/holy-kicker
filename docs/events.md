# Analytics events

Every analytics event the client sends to its own backend, written from the code: the client's
call sites under `client/src`, and the server's checks and readers under `server/src`. The wire
format is `server/src/protocol.ts` and its modules (`eventWire.ts`, `perfWire.ts`, `runWire.ts`). Where their doc comments and the
code disagree, this page follows the code, and the last section lists each difference.

Where the events go: the client sends them to `POST /v1/events` at hk.gamestao.com. The server
stores each event in the Mongo `events` collection, kept 90 days (`perf` and `anomaly` 28 days).
It folds each batch into the install's record (`server/src/players.ts`). The dashboard at
https://hk.gamestao.com/dash reads `GET /v1/stats` (`server/src/stats.ts`, `server/src/perf.ts`,
`server/src/diagnose.ts`, `server/src/liveStats.ts` for shares, card opens and event claims, and
`server/src/stageStats.ts` for stage runs). How to read the dashboard: [retention.md](retention.md). The endpoints, the
storage and the dashboard's data: [server/README.md](../server/README.md).

All paths below are relative to the repository root. `client/src/` is written out once per table
row where it matters; `ui/...`, `net/...`, `platform/...` and `meta/...` paths are under `client/src/`.
Call sites are named by their function or method (`RunFlow.settle`, `EconomyUi.pay`), never by line
number, so they stay right as the code moves.

## Sending, privacy and limits

### How an event goes out

`Backend.track(e, p)` (`client/src/net/backend.ts`, `track`) does three things:

- Hands the event to the host's own analytics (`platform.analytics.event`) unless sharing is
  `off`. Only Playgama has one: see "Playgama's own analytics" below.
- Queues it (`EventQueue`, `client/src/net/events.ts`) when the build has a backend and sharing
  is not `off`. Each event gets `t` (the client clock, ms) and `n`, its number in this launch.
  The server keeps each (session, n) once, so a batch sent again is not counted twice.
- Every 20 s (`FLUSH_EVERY`), and when the game goes to the background, the queue is sent in
  batches of `LIMITS.batchEvents` (50), only while sharing is `send`. A failed batch goes back
  into the queue for the next try.

When the game goes to the background (`platform.onHide`), three things happen in order:

1. `leave` is tracked.
2. The `onHidden` callbacks run: the `perf` snapshot with `why: 'leave'`.
3. The queue is flushed at once (`flushLast`).

There is no backend, so nothing is queued or sent, in these cases (`apiBase` in
`net/backend.ts`, and `client/src/boot.ts`):

- on WeChat and GameDistribution;
- in development unless `?api=` is given;
- where `platform.backendBlocked` (Playgama's sandbox, by its CSP).

### Privacy: held, sent, or dropped

The player's answer is applied by `client/src/net/privacyChoice.ts`, with the rules in
`client/src/meta/privacy.ts` (`privacyRegion`, `sharingOf`).

| Sharing | When | Our backend | Playgama's analytics |
|---|---|---|---|
| `send` | the player said yes; or no answer yet outside the consent region (they see a one-time notice toast) | queued and sent | sent |
| `hold` | no answer yet in the consent region: a host country in the EEA, UK or CH; or else a `Europe/*` time zone, the Atlantic and Arctic zones in `CONSENT_ZONES`, or no time zone at all. WeChat players are always asked. | queued, not sent | sent |
| `off` | the player said no | not queued; the queue is cleared | not sent |

What a held event is worth:

- Held events wait in memory (`EventQueue`, at most `QUEUE_CAP`). They go out once the player
  says yes in the same launch. Nothing writes them to storage, so a launch closed while held
  loses them.
- The beacons go whatever the answer: they carry no install id.
- Anomalies stashed by an offline release (see `anomaly`) go out through `track` on the next
  launch that has a backend, so they follow that launch's answer.

### Envelope (`EventBatch`)

The batch is built by `Backend.batch` (`net/backend.ts`) and checked by `checkBatch`
(`server/src/rules.ts`).

| Field | Type | Meaning |
|---|---|---|
| `install` | string, 8–64 chars | Random id kept by the install for good (`hk.install` in storage; the client makes 20 characters, `newId`). Not tied to an account. |
| `session` | string, 8–64 chars | Random id per launch. |
| `host` | `HOSTS` | `web`, `crazygames`, `poki`, `playgama`, `gamedistribution`, `wechat`, `ios`. |
| `build` | string, at most 32 chars | `__HK_BUILD__`. |
| `locale` | string, at most 16 chars | The game's language now (`getLocale`). |
| `game` | `monk` or `corgi` | The theme (`THEME`); the server reads a missing one as the first game. |
| `exp` | string, `EXP_TAG` | The install's experiment arms (`first20:short`); only when in any (`Backend.tag`). Stored on the install, not on each event (`retag`, `server/src/players.ts`). |
| `tester` | `true` | Present only when the settings version line was tapped `TESTER_TAPS` (7) times. The dashboard leaves testers out unless asked. |
| `events` | `ClientEvent[]`, 1–50 | Each `{ e, t, n?, p? }`. |

### Limits

| Limit | Value | Where |
|---|---|---|
| Events per batch | 50 (`LIMITS.batchEvents`) | `server/src/protocol.ts`, `checkBatch` |
| Props per event | 40 (`LIMITS.props`) | `checkProps` in `server/src/rules.ts` |
| Prop key | at most 24 chars, an `ID` word (`LIMITS.propKey`) | `checkProps` |
| Prop value | string of at most 64 chars (`LIMITS.propString`), a finite number, or a boolean | `checkProps` |
| Event time `t` | at most 7 days late (`LIMITS.late`), 1 day early (`LIMITS.early`) | `checkEvent` |
| Event name | one of `EVENT_NAMES`; anything else fails the whole batch | `checkEvent` |
| Shapes per event | `run_end` build fields (`runBuildOk`); `waves` and `form` on runs, `offer` places and outcomes, interstitial `ad` places (`wireOk`); `stage`, `yards`, `doors` and the `door` event ([Stage runs](#stage-runs)) | `server/src/rules.ts` |
| Client queue | 300 events (`QUEUE_CAP`, `client/src/net/events.ts`); past that the oldest are dropped | `EventQueue.push` |
| Anomalies | 3 of each kind per session (`ANOMALY_CAP`); 20 stashed offline (`STASH_MAX`, `client/src/net/anomalyStash.ts`) | `AnomalyCap` in `client/src/net/anomaly.ts` |
| Perf `mid` snapshots | at most 5 a run (`PERF_MID_MAX`), one look every 180 battle seconds (`PERF_MID_SECS`), sent only when `perfTrouble`; no snapshot under 5 s (`PERF_MIN_SECS`, `client/src/game/perfMeter.ts`) | `PerfReport` in `client/src/net/perfReport.ts` |
| Rate, events | burst 20, 30 a minute per address (`RATES.events`) | `server/src/routes.ts` |
| Rate, beacons | burst 10, 20 a minute per address (`RATES.beacons`) | `server/src/routes.ts` |

A batch from an automated user agent is accepted (204) and dropped (`automated`,
`server/src/audience.ts`).

## Beacons (`GET /v1/beacon`)

Beacons are anonymous load checkpoints, not events. Each is a GET with query `h` (host), `s`
(step), `b` (build), optional `g` (game, sent only by the corgi), and `ms` on all but `open_*`.
They carry no install id and go whatever the privacy answer. The server checks them in
`route` (`server/src/routes.ts`, the `/v1/beacon` branch) and counts them per day, host, build,
step and game, with the `ms` bucket (`Store.beacon`, `server/src/store.ts` and
`server/src/mongoStore.ts`).

| Step | Sent by | When |
|---|---|---|
| `open_desktop`, `open_touch` | `openBeacon`, the inline script in `client/vite.crazygames.config.js`, CrazyGames builds only. It skips localhost. | As the page starts, before the SDK and the game download. No `ms`. |
| `quit_desktop`, `quit_touch` | the same inline script | The page is hidden or left while still loading (`#boot` still on screen). |
| `script_desktop`, `script_touch` | `Backend.loaded` (`client/src/net/backend.ts`), called at the end of `bootGame` (`client/src/boot.ts`) | With `loaded_*`. `ms` = when the game's script finished running (`script` in `bootGame`). |
| `art_desktop`, `art_touch` | `Backend.loaded` | With `loaded_*`. `ms` = when the first screen's art was in (`artMs` in `bootGame`). |
| `loaded_desktop`, `loaded_touch` | `Backend.loaded` | The first screen is up. `ms` = `performance.now()`. |

Notes:

- `touch` means a coarse pointer (`matchMedia('(pointer: coarse)')`).
- `Backend.loaded` sends `script_*` and `art_*` only where `performance` and `document` exist.
  Without them (WeChat) only `loaded_*` goes, with no `ms`. In practice WeChat has no backend
  at all.
- Builds with no backend send no beacons.

**`ms` buckets**: `loadBucket` (`server/src/eventWire.ts`) keeps a count per bucket:

- `LOAD_SECONDS`: `1`, `2`, `3`, `5`, `8`, `13`, `20`, `30`, `60`, each meaning "under that
  many seconds and at or over the bound before" (`3` is 2 to 3 s);
- `60+` (`LOAD_OVER`) for the rest.

The server accepts `ms` as a whole number of up to 7 digits.

**Read by**: `StatsFold.result` (`server/src/stats.ts`, `Stats.beacons`) → the dashboard's
"Loading (every launch)" section (`loading` and `medianLoad` in `server/src/dash.html`).

---

## session

A launch's first event, sent once the shell is up.

**Fires**: the `Shell` constructor (`client/src/ui/shell/Shell.ts`).

| Prop | Type | Meaning | When present |
|---|---|---|---|
| `runs` | number | Runs finished in the save. | always |
| `level` | number | The save's level. | always |
| `device` | `desktop`, `mobile`, `tablet` | The device kind (`bootGame`, `client/src/boot.ts`, from the platform's probe). | always |
| `mem` | number | `navigator.deviceMemory` in GB, 0 when unknown (`sessionDevice`, `client/src/net/perfReport.ts`). | always |
| `cores` | number | `hardwareConcurrency`, 0 when unknown. | always |
| `gpu` | `software`, `weak`, `other`, `hidden` | GPU class (`GPU_CLASSES`). | always |
| `langs` | string | The host's language list: the first 4, comma-joined, cut to 64 chars (`languageProps`, `net/backend.ts`). | always |
| `navLangs` | string | The browser's `navigator.languages`, same form; empty when none. | always |
| `sdk` | string | CrazyGames: `<environment>/<how init ended>` (`CrazyGamesPlatform.sessionProps`). Playgama: `<platformId>/<version>` (`PlaygamaPlatform.sessionProps`). | CrazyGames, Playgama |
| `sdkMs` | number | The CrazyGames SDK's init time, ms. | CrazyGames |
| `basic` | boolean | Ads held for CrazyGames Basic Launch. | CrazyGames |
| `app` | string | CrazyGames' `applicationType` (`web`, `google_play_store`, `apple_store`, `pwa`). | CrazyGames, when the SDK says |
| `invite` | string | The week id, when the launch came from a friend's weekly link. | invited launches |
| `via` | `card` | The launch came from a share card's link (`?from=card`: `WebPlatform.sessionProps` on the web, the Bridge payload in `PlaygamaPlatform.sessionProps`; docs/live-ops.md "Share card"). | launches from a card |

**Read by**:

- `foldDayZero` (`server/src/players.ts`) counts launches (`sessions`). They feed the funnel
  step "launched twice" and the driver "launches on day 0" (`FUNNEL` and `DRIVERS`,
  `server/src/stats.ts`): the dashboard's "New-player funnel" and "Who comes back the next
  day".
- `audienceOf` (`server/src/audience.ts`) takes `device` and `app` for "Who the new players are".
- `sessionDevice` (`server/src/perf.ts`) takes `mem`, `cores` and `gpu` and joins them to the
  launch's `perf` snapshots (`Store.stats` in `server/src/store.ts` and
  `server/src/mongoStats.ts`). They show in "Performance (battle frames)" (worst snapshots)
  and in `diagnose` (`slowDevices`).
- `liveKeys` (`server/src/liveStats.ts`) counts `via: 'card'` as a card open (`LiveStats.cardOpens`), the
  dashboard's live-ops numbers (`/v1/stats` `live`).
- Not read: `runs`, `level`, `langs`, `navLangs`, `sdk`, `sdkMs`, `basic`, `invite`.

## leave

The game went to the background (tab hidden, app switched). It is the last thing many pages send.

**Fires**: `Backend`'s `onHide` handler (`client/src/net/backend.ts`). The props come from
`Shell.leaving` (`client/src/ui/shell/Shell.ts`, with `leaveProps` in `client/src/ui/shell/shellReports.ts`), registered with `Backend.onLeave`.

| Prop | Type | Meaning | When present |
|---|---|---|---|
| `place` | `lobby`, `run`, `results`, `title`, `other` | Where the player was (`Shell.place`; `title` the title screen a new save opens on). | always |
| `secs` | number | Seconds on screen since the previous `leave` (or since launch). | always |
| `tab` | `shop`, `gear`, `play`, `train`, `codex` | The lobby tab on screen (`TABS`, `client/src/meta/progress.ts`). | in the lobby |
| `chapter` | number | The run's chapter. | in a run |
| `wave` | number | The wave, at least 1. | in a run |
| `level` | number | The hero's level. | in a run |
| `kills` | number | The run's kills. | in a run |
| `card` | boolean | A level-up card choice was open. | in a run |
| `stage` | number 1–5 | The stage of its chapter ([Stage runs](#stage-runs)). | in a stage run |
| `tutorial` | `move`, `auto`, `gems`, `done` | The first run's hint step (`TutorialStep`, `client/src/ui/hud/tutorial.ts`). | first run only |
| `focus` | boolean | The game ever had the keyboard focus since launch. | first run, on hosts with `platform.attention` (the web platform and those built on it; not WeChat) |
| `input` | boolean | Any key or click reached the game. | same as `focus` |
| `hover` | boolean | A mouse moved over the game with no button held (it steers the hero, and lets a desktop first run held for the keys go); not counted in `input`. Since 2026-12-21. | same as `focus` |

The run fields come from `runLeave` (`client/src/net/leaveProps.ts`).

**Read by**: `foldDayZero` (`server/src/players.ts`).

- `secs` adds up the day-0 minutes on screen, each `leave` capped at 4 h. They feed the driver
  "minutes on screen on day 0" and the "Experiments" table's day-0 minutes (`ArmRow.minutes`).
- `place` (and `wave` in a run) give where day 0 last left, for the driver "last left the game
  from".
- Not read: `tab`, `chapter`, `level`, `kills`, `card`, `tutorial`, `focus`, `input`, `hover`.

## alive

One minute of unpaused play in a run. If a page dies without a `leave`, the last `alive` still
shows how far the run got.

**Fires**: `RunWatch.update` (`client/src/ui/shell/run/runWatch.ts`), every `ALIVE_EVERY` (60) seconds of
unpaused play while the run is playing.

| Prop | Type | Meaning | When present |
|---|---|---|---|
| `chapter`, `wave`, `level`, `kills`, `card` | as `leave` | The run so far (`runLeave`). | always |
| `stage` | as `leave` | The stage. | in a stage run |
| `tutorial` | as `leave` | The hint step. | first run only |

`alive` never carries `focus`, `input` or `hover`.

**Read by**: `foldDayZero` (`server/src/players.ts`). It sets "last left from: run, wave N" for
the driver "last left the game from". The other props are not read.

## title

The title screen showed: only a development launch with `?title` (a new save's first screen from
2026-12-08 to 12-15; since then a new save goes straight into its first run). No props.

**Fires**: `showTitle` (`client/src/ui/shell/shellOpening.ts`), as the screen goes up.

**Read by**: `foldDayZero` (`server/src/players.ts`) sets `title` on day 0, the funnel step "saw
the title". With no `run_start` after it, the player left on the title screen; their `leave`
says `place: 'title'`, so the driver "last left the game from" shows `title`. Playgama gets
nothing for it.

## tutorial

A first-run hint step reached.

**Fires**: `RunWatch.update` (`client/src/ui/shell/run/runWatch.ts`), once per step as it is reached, first run
only.

| Prop | Type | Meaning |
|---|---|---|
| `step` | `move`, `auto`, `gems`, `done` | The step reached: `move` as the run starts, `done` once the hints are over. |
| `secs` | number | Unpaused seconds since the run began, rounded. |

**Read by**:

- `foldDayZero` (`server/src/players.ts`) marks the tutorial finished on `step: 'done'`, or on a
  bare `tutorial` from old builds. That feeds the funnel step "finished the tutorial", the
  driver of the same name, and the `tutorial` share in "Who the new players are".
- Not read: `secs`, and steps other than `done`.

## run_start

A chapter, challenge or arena run starts. A run resumed from an earlier launch sends `run_resume`
instead.

**Fires**: `trackStart` (`client/src/ui/shell/run/runStart.ts`), from `RunFlow.start`
(`client/src/ui/shell/run/runFlow.ts`) when there is no saved run to resume.

| Prop | Type | Meaning | When present |
|---|---|---|---|
| `chapter` | number | The chapter played. | always |
| `hard` | boolean | Hard mode. | always |
| `waves` | number | Waves the run has: 50 for a chapter, fewer for a short first run or a daily, 999 for the arena and the endless yard (`wireOk`, `server/src/rules.ts`). | always |
| `stage` | number 1–5 | The stage of its chapter ([Stage runs](#stage-runs)). | stage runs |
| `monk` | string | The monk played. | always |
| `relic` | string | The relic carried. | always |
| `form` | 1 or 2 | The relic form (docs/mastery.md Part 2). | a relic form is set |
| `again` | `true` | Started from the results' "play again" (or its power-up step). | from that button |
| `next` | `true` | Started from the results' "next chapter". | from that button |
| `challenge` | string | The challenge id (`d20261019`). | challenge runs |
| `arena` | `true` | An arena run on the old walled field. | arena runs |
| `endless` | `true` | An arena run on the endless yard ([yard.md](yard.md#the-endless-yard)); never together with `arena`. | the arena's button with the yard stages on |
| `technique` | string | The spell the hero started with by technique (docs/mastery.md). | a technique applies |
| `inscriptions` | string | Inscription ids, comma-joined. | inscriptions set |

**Read by**:

- `Store.stats` (`server/src/store.ts`, `server/src/mongoStats.ts`) counts runs per day for
  the "Daily" section.
- `foldDayZero` (`server/src/players.ts`) counts `starts`. They feed the funnel step "started
  a run" and the "Experiments" column for a second run (`ArmRow.second`).
- The props are validated (`waves`, `form`) but not read.

## run_end

A run ended: won, lost, or given up. A run given up from the resume screen counts too.

**Fires**: `RunFlow.settle` (`client/src/ui/shell/run/runFlow.ts`), from `RunFlow.end`. The props are built by
`runEnd` (`client/src/ui/shell/run/runEnd.ts`) from `runSummary`
(`client/src/ui/shell/run/runSummary.ts`) and `runBuild` (`client/src/net/leaveProps.ts`).

| Prop | Type | Meaning | When present |
|---|---|---|---|
| `chapter` | number | The chapter. | always |
| `hard` | boolean | Hard mode. | always |
| `won` | boolean | The run was won. | always |
| `wave` | number | The wave reached, at least 1. | always |
| `tenths` | number | The run's time in tenths of a second (sim ticks). | always |
| `level` | number | The hero's final level. | always |
| `kills` | number | Kills. | always |
| `monk` | string | The monk. | always |
| `relic` | string | The relic. | always |
| `waves` | number | Waves the run had (as `run_start`). | always |
| `spells` | string | The final spells, `<id><level>[+]`, comma-joined (`RUN_BUILD.spells`). | always |
| `passives` | string | The final passives, `<id><level>`, comma-joined: at most five, four slots and the monk's own card, which takes none (`RUN_BUILD.passives`). | always |
| `tags` | string | The synergy tags lit at the end, `<tag><count>`, most first, comma-joined (engine `litTags`, `RUN_BUILD.tags`; docs/cards.md). | from engine 65 (empty when none) |
| `relicLv` | number 1–5 | The relic's level. | always |
| `awakened` | boolean | The relic awakened. | always |
| `moving` | number 0–100 | The share of live ticks the hero moved. | always |
| `travel` | number | Distance moved per kill, in world units (at most 100000). | `kills` > 0 |
| `dealt` | string | Each damage source's share of the run's damage in percent, most first, `<source><percent>` comma-joined, at most 64 characters (`tallyLine`, `RUN_BUILD.tally`; docs/content.md "Build tally"). | always (empty before any damage) |
| `felled` | string | Each source's kills, as `dealt`. | always |
| `rerolls`, `adRerolls`, `bans`, `skips` | number | The card actions used this run (docs/content.md "Card actions"). | always |
| `sites`, `opened` | number | The wayside sites and curse steles met, and those walked into (docs/run-variety.md). | runs with variety (engine 67: chapter runs past the first, not challenges, the trial or the arena) |
| `curses` | number | The curses taken. | as `sites` |
| `affixes` | number | The elites with an affix met. | as `sites` |
| `kicks` | number | The hero's own Holy Kicks this run (`RunWatch.kicks`; `RUN_BUILD.maxKicks`). | runs played to the end in this launch (from the big update); not a run given up from the resume screen |
| `gaveUp` | boolean | The run ended while still playing (given up). | always |
| `cause` | `crowd`, `touch`, `charge`, `slam`, `emerge`, `bullet`, `zone`, `chase`, `level` | What felled the hero (`DeathCause`, `client/src/ui/hud/deathInfo.ts`). | lost runs, when known |
| `challenge` | string | The challenge id. | challenge runs |
| `arena` | `true` | An arena run on the old walled field. | arena runs |
| `endless` | `true` | An arena run on the endless yard ([yard.md](yard.md#the-endless-yard)); never together with `arena`. | the arena's button with the yard stages on |
| `stage`, `yards`, `doors` | number 1–5, number 0–4, string | The stage, the yards cleared and the signs taken ([Stage runs](#stage-runs)). | stage runs |

**Read by**:

- `Store.stats` (`server/src/store.ts`, `server/src/mongoStats.ts`):
  - counts ended runs per day for "Daily";
  - folds `chapter`, `hard`, `won`, `gaveUp`, `wave` and `waves` into `EndCount` (with
    `shortRun` and `arenaEnd`, `server/src/stats.ts`), which `boardsOf` turns into "Boards".
- `foldDayZero` (`server/src/players.ts`) folds `wave`, `won` and `waves` (through `cleared`)
  and `gaveUp` into the day-0 numbers. They feed:
  - the funnel steps "finished a run", "reached wave 10/20", "cleared a chapter" and "finished
    3+ runs";
  - the drivers "runs finished on day 0", "furthest wave on day 0", "first run ended on wave" and
    "gave up a run";
  - "Where the first run ended";
  - the `ran` share in "Who the new players are".
- `foldDayZero` keeps the first finished run's `kicks` as `firstKicks`, which the Experiments
  table's "kicked in 1st run" and "1st-run wave" read per arm (`ArmRow`, `server/src/stats.ts`;
  docs/experiments.md "kickhint").
- `foldProgress` (`server/src/players.ts`) folds `chapter`, `hard`, `won` and `waves` into
  "First clears".
- The build fields are validated (`runBuildOk`, `server/src/rules.ts`) but not read, except `kicks` (above).
- `endless` puts the run in a row of its own under "Boards" (`statsOf`, `server/src/stats.ts`).
- Not read: `tenths`, `level`, `kills`, `monk`, `relic`, `cause`, `challenge`, `arena`.

## run_resume

A run kept from an earlier launch picked up again. It sends no `run_start`.

**Fires**: `offerResume` (`client/src/ui/shell/shellOpening.ts`), on the resume screen's Resume button.

| Prop | Type | Meaning |
|---|---|---|
| `chapter` | number | The run's chapter. |
| `hard` | boolean | Hard mode. |
| `wave` | number | The wave it resumes on, at least 1. |
| `stage` | number 1–5 | The stage of its chapter; stage runs only ([Stage runs](#stage-runs)). |

**Read by**:

- `foldDayZero` (`server/src/players.ts`) treats it like `alive`: last seen in a run at `wave`.
- Not read: `chapter`, `hard`.

## Stage runs

A chapter played as five stages of four walled yards and a hall (docs/yard-design.md,
`server/src/stageWire.ts`): a run whose state holds a stage (`s.yard.stage`). No release plays
one yet; until then only a stage's development link does (`?direct&yard=8-3`), whose events go to the
dev server alone. The prototype yards (`=five`, `=single`, `=open`) have no stage and send no run events.
A malformed field fails its batch, as any other. Events without a `stage` are the open field's.

A stage's `run_end` is sent once, by `RunFlow.tellStage`: for a won stage that ends on its reward strip as the
strip comes up, so a page closed there still counts; for a lost stage, a fifth stage or one given up as it goes
on to the results. A `leave` while the strip is up still says `place: 'run'`, with its `run_end` already sent.

Fields on the run events, beside the ones each sends for every run (`stageProps` and `stageEndProps`,
`client/src/net/stageProps.ts`):

| Prop | Type | Meaning | On |
|---|---|---|---|
| `stage` | number 1–5 | The stage of its chapter. | `run_start`, `run_resume`, `run_end`, `leave`, `alive`, `perf` |
| `hard` | boolean | Hard mode (`run_start`, `run_resume` and `run_end` send it already). | `perf` |
| `yards` | number 0–4 | Yards cleared: 4 for a run that reached the hall or won. | `run_end` |
| `doors` | string | The signs taken, in order, comma-joined, empty for none (`coin,elite,sutra`). | `run_end` |

A stage run's `waves` is 17: four waves a yard and the hall.

`door`, one per door walked through between two yards. The hall's door carries no sign and sends none.

**Fires**: `RunFlow.onEvent` (`client/src/ui/shell/run/runFlow.ts`) on the engine's `doorTaken`, with
`doorProps` (`client/src/net/stageProps.ts`).

| Prop | Type | Meaning |
|---|---|---|
| `chapter` | number | The chapter. |
| `hard` | boolean | Hard mode. |
| `stage` | number 1–5 | The stage. |
| `yard` | number 1–3 | The yard it leaves. |
| `signs` | string | The signs offered, comma-joined, in any order: two, one alone on a first run. |
| `took` | `sutra`, `medicine`, `coin`, `elite`, `merchant`, `blood`, `bell`, `stele`, `mark` | The sign taken, one of `signs` (`DOOR_SIGNS`, the engine's `SIGN_IDS`). |

**Read by**:

- `tallyStage` (`server/src/stageStats.ts`) folds `run_end` (`chapter`, `hard`, `stage`, `trial`, `won`,
  `gaveUp`, `tenths`, `yards`) and `door` (all but `yard`) into the dashboard's "Stages" section. A
  stage run's `run_end` stays out of "Boards" and "First clears" (`foldProgress`), and counts as a
  cleared chapter only when it won stage 5 (`cleared`, `server/src/players.ts`).
- `perfOf` (`server/src/perf.ts`) makes frame rates by stage of `perf`'s `chapter`, `hard` and `stage`,
  and `diagnose` (`server/src/diagnose.ts`) the finding `slow_stage`.
- Not read: `doors` on `run_end`, `yard` on `door`, `stage` on the other events.

## ad

An ad that played. A rewarded ad is reported only when it paid; an interstitial when it started.

**Fires**:

- Rewarded: `rewardedAd` (`client/src/ui/shell/shellReports.ts`), through `Shell.rewarded`. It is reached from:
  - `revive`: `RunFlow.revive` (`client/src/ui/shell/run/runFlow.ts`);
  - `reroll`: the run HUD's `adReroll` in `RunFlow.start` (docs/content.md "Card actions");
  - `challenge_double`: `settleChallenge` (`client/src/ui/shell/run/runEnds.ts`);
  - `double`: `settleArena` (`client/src/ui/shell/run/runEnds.ts`, arena results) and
    `showResults` (`client/src/ui/shell/run/runResults.ts`, chapter and yard stage results) and `stripDouble`
    (`client/src/ui/shell/run/stageEnd.ts`, a won yard stage's strip);
  - `patrol_double`, `patrol_quick` and `lobby_chest`: `EconomyUi.watch`
    (`client/src/ui/economy/lobbyEconomy.ts`), from `EconomyUi.collect`, `EconomyUi.quick` and
    `EconomyUi.open`.
- Interstitial: `RunFlow.inter` (`client/src/ui/shell/run/runFlow.ts`). The places are set by
  `showResults` in `runResults.ts` (`results_next`, `results_lobby`), `settleChallenge` (`challenge_next`),
  and `settleTrial` and `settleArena` (`results_lobby`) in `client/src/ui/shell/run/runEnds.ts`.

| Prop | Type | Meaning | When present |
|---|---|---|---|
| `at` | rewarded: `OFFER_PLACES` (`revive`, `reroll`, `double`, `challenge_double`, `patrol_double`, `patrol_quick`, `lobby_chest`); interstitial: `INTER_PLACES` (`results_next`, `results_lobby`, `challenge_next`) | Where the ad was offered or started. | always |
| `free` | `true` | The iOS ad-free card paid the reward with no ad shown. | rewarded, ad-free owners |
| `kind` | `inter` | An interstitial. | interstitials only |

**Read by**:

- `foldDayZero` (`server/src/players.ts`) counts `kind: 'inter'` as `inters`. Every other `ad`
  without `free` counts as a rewarded ad watched (`ads`). They feed:
  - the funnel steps "watched a rewarded ad" and "saw an interstitial";
  - the drivers "rewarded ads watched on day 0" and "interstitials on day 0";
  - the "Experiments" ads columns.
- `at` is validated for interstitials (`wireOk`) but not read.

## offer

A rewarded ad offered (drawn with an ad ready or not), and what came of it.

**Fires**:

- `shown` or `nofill`:
  - lobby offers through `OfferLog.place` (`client/src/net/offers.ts`), placed by
    `EconomyUi.shopTab` (`lobby_chest`) and `EconomyUi.overlay`'s patrol panel (`patrol_double`,
    `patrol_quick`) in `client/src/ui/economy/lobbyEconomy.ts`. Each place is reported once a
    launch.
  - run offers through `offered` (`client/src/net/offers.ts`), from `RunFlow.start` (`revive`,
    `reroll`), `settleChallenge` (`challenge_double`), and `settleArena`, `showResults` and `stripDouble`
    (`double`). A double is reported only when there is copper to double.
- `taken` or `failed`: `rewardedAd` (`client/src/ui/shell/shellReports.ts`, through `Shell.rewarded`), after each rewarded ad
  was tried.

| Prop | Type | Meaning |
|---|---|---|
| `at` | `OFFER_PLACES` (`server/src/runWire.ts`) | Where it was offered. |
| `outcome` | `shown`, `nofill`, `taken`, `failed` (`OFFER_OUTCOMES`) | Drawn with an ad ready, drawn with none, watched to the reward, or tried and not paid. |

**Read by**:

- `foldDayZero` (`server/src/players.ts`) counts `shown` as `offers` and `nofill` as `nofill`.
  They feed the funnel step "was offered a rewarded ad" and the driver "rewarded offers with no
  ad on day 0".
- Both props are validated (`wireOk`). `taken` and `failed` are not read.

## buy

Something bought with copper, jade or an ad in the lobby, or by the results' power-up step.

**Fires**:

| Item | Call site | Props besides `item` |
|---|---|---|
| `patrol` (quick patrol) | `EconomyUi.quick` (`client/src/ui/economy/lobbyEconomy.ts`), sent by `EconomyUi.pay` | `pay` (`ad` or `jade`), `spent`, `copper`, `jade`, `drops` |
| `chest` | `EconomyUi.open`, sent by `EconomyUi.pay` | `kind` (`free`, `ad`, `copper`, `jade`), `spent`, `copper`, `jade`, `drops` |
| `chest` (targeted) | `EconomyUi.buyJade` (the jade chest's picker), sent by `EconomyUi.pay` | `kind: 'jade'`, `pick`, `spent`, `copper`, `jade`, `drops` |
| `train` (lobby) | `LobbyScreen.trainTab` (`client/src/ui/lobby/LobbyScreen.ts`) | `node`, `spent` |
| `monk` | `lobbySheet` (`client/src/ui/lobby/lobbySheets.ts`), the monk sheet's buy | `monk`, `spent` |
| `dye` | `dyeSheet` (`client/src/ui/lobby/lobbySheets.ts`), the dye sheet's buy (docs/economy.md "Robe dyes") | `monk`, `dye`, `spent` |
| `train` (results) | `showResults`'s `upgrade` (`client/src/ui/shell/run/runResults.ts`) | `node`, `spent`, `from: 'results'` |
| `merge` (results) | `showResults`'s `upgrade` | `n`, `spent`, `from: 'results'` |
| `lamp` | `EconomyUi.lamp` (docs/economy.md "Offering lamps") | `n`, `spent`, `title`, `dye` |

| Prop | Type | Meaning | When present |
|---|---|---|---|
| `item` | `patrol`, `chest`, `train`, `monk`, `dye`, `merge`, `lamp` | What was bought. | always |
| `spent` | number | `patrol` and `chest`: the jade paid beyond what the haul paid in (a copper chest reports 0). `train`: copper. `monk`: its jade price (`monkPrice`). `dye`: its jade or copper price (`dyePrice`). `merge`: what the step spent. `lamp`: its copper price. | always |
| `pay` | `ad`, `jade` | How a quick patrol was paid. | `patrol` |
| `kind` | `free`, `ad`, `copper`, `jade` | How a chest was opened. | `chest` |
| `pick` | string | The gear item a targeted jade chest was bought for (`ItemId`). | targeted `chest` |
| `node` | string | The training node. | `train` |
| `monk` | string | The monk bought; for `dye`, the monk it was bought for. | `monk`, `dye` |
| `dye` | string | The dye bought (a `BALANCE.dyes.list` id); for `lamp`, the offering dye it gave. | `dye`; `lamp` 36, 72, 108 (monk build) |
| `n` | number | Merges done; the lamp lit (1–108). | `merge`, `lamp` |
| `title` | number | The title the lamp earned (1–12). | `lamp`, every 9th |
| `copper`, `jade` | number | The haul paid out. | `patrol`, `chest` |
| `drops` | number | Gear drops in the haul (a count). | `patrol`, `chest` |
| `from` | `results` | Bought by the results' "Power up and play again". | results buys |

Gear merged in the lobby sends no `buy`.

**Read by**:

- `foldDayZero` (`server/src/players.ts`) counts any `buy` (`buys`) for the driver "bought in
  the lobby".
- `economyKey` and `tallyEconomy` (`server/src/economy.ts`) count buys for the dash's "Economy"
  section by `item` and how (`kind` for a chest, `pay` for a patrol, `from: 'results'`), summing
  `spent` (copper or jade by `spentIn`), `copper`, `jade` and `drops` (docs/retention.md
  "Economy").

## claim

A reward paid out: daily tasks, weekly goals, achievements, chests, patrols, gifts, streaks, the
season trial, the return gift, gift codes and events.

**Fires**: in the lobby, `EconomyUi` (`client/src/ui/economy/lobbyEconomy.ts`) sends a claim either
through `EconomyUi.claim` (no haul props) or through `EconomyUi.pay` (with the haul). The panels'
callbacks are set in `EconomyUi.overlay`.

| `what` | Call site | Other props |
|---|---|---|
| `task` | the tasks panel's `claimTask` → `EconomyUi.claim` | `task` (its index), `kind` (the task's kind) |
| `bonus` | the tasks panel's `bonus` → `EconomyUi.claim` | none (the day's bonus) |
| `goal` | the tasks panel's `claimGoal` → `EconomyUi.claim` | `goal` (index), `kind` |
| `achievement` | the tasks panel's `claim` and `claimAll` → `EconomyUi.claim` | `goal` (index); `all: true` from Claim all (one event per achievement) |
| `progressChest` | `EconomyUi.progressChest` → `EconomyUi.pay` | `chapter`, `hard`, `index`, plus the haul |
| `stageChest` | `EconomyUi.stageChest` → `EconomyUi.pay` (a yard stage's chest; development only for now) | `chapter`, `hard`, `index` (0 to 4), plus the haul |
| `weekBonus` | the tasks panel's `weekBonus` → `EconomyUi.pay` | the haul |
| `merit` | the tasks panel's `claimMerit` → `EconomyUi.pay` | the haul |
| `trial` | the tasks panel's `claimTrial` → `EconomyUi.pay` (docs/economy.md "Season trial") | the haul (a dye it gives shows as a toast, not a prop) |
| `gift` | the gift panel's `claim` → `EconomyUi.pay` | `n` (the gift's place), `monk` (when it gives one), plus the haul |
| `gift` (first) | `settleChapter` (`client/src/ui/shell/run/runResults.ts`), from `RunFlow.settle` | `n: 0`, `copper`, `jade`, `drops` |
| `patrol` | `EconomyUi.collect` → `EconomyUi.pay` | `hours` (one decimal), `double` (boolean), plus the haul |
| `back` | the return gift panel's `claim` → `EconomyUi.pay` (docs/live-ops.md "Return gift") | `n` (gifts given before this one), `tier` (the absence's tier), plus the haul |
| `code` | `EconomyUi.paidCode` → `EconomyUi.pay` (docs/live-ops.md "Gift codes") | `code` (the code's id, never its text), plus the haul |
| `event` | the event panel's `claim` → `EconomyUi.pay` (docs/live-ops.md "Events") | `event` (its id), `steps` (the steps paid, comma-joined), plus the haul |
| `event` (carried) | `RunFlow.settle`: a replaced event's unclaimed prize, paid with the next run (`EventRun.carried`, `client/src/meta/events.ts`) | `event`, `steps`; no haul props |
| `streak` | `settleChallenge` (`client/src/ui/shell/run/runEnds.ts`) | `n` (the daily challenge streak), `jade` (its jade) |

The haul is `copper`, `jade` (numbers) and `drops` (a count of gear drops). A claim never
carries `spent`.

**Read by**:

- `liveKeys` (`server/src/liveStats.ts`) counts `what: 'event'` once per step in `steps`
  (`claimSteps`; a bare `step`, or neither, counts as one step), for the live-ops numbers' event
  claims (`LiveStats.claims`, `/v1/stats` `live`).
- `economyKey` and `tallyEconomy` (`server/src/economy.ts`) count every claim for the dash's
  "Economy" section by `what`, a `back` by `tier`, a `code` by `code` and an `event` by `event`,
  summing the haul (docs/retention.md "Economy").

## share

A share made, a share card sent or a challenge link copied.

**Fires**:

- `Shell.shared` (`client/src/ui/shell/Shell.ts`): WeChat's share menu answered
  (`installWeChatShare`, `client/src/main.wechat.ts`).
- `weeklyInvite` (`client/src/ui/shell/run/runShare.ts`): a weekly challenge's "challenge a friend"
  link copied.
- `shareOffer`'s `send` (`client/src/ui/share/shareOffer.ts`): a share card sent from the results
  (docs/live-ops.md "Share card").

| Prop | Type | Meaning | When present |
|---|---|---|---|
| `to` | `chat`, `moments`, `link`, `system`, `download` | WeChat chat or moments; `link` for a copied link; a card's way (`ShareWay`): the system share sheet, a download, or its link copied. | always |
| `from` | `lobby`, `results`, `run`, `weekly`, `card` | Where the player was; `weekly` for a weekly link; `card` for a share card. | always |
| `kind` | `chapter`, `daily`, `weekly`, `arena` | The card's kind (`CardKind`). | `from: 'card'` |
| `ok` | boolean | The link was copied, or the card went out. | `to: 'link'`, `from: 'card'` |

**Read by**: `liveKeys` (`server/src/liveStats.ts`) counts shares by `from`, `to`, `kind` and
`ok` (`LiveStats.shares`, `/v1/stats` `live`; aggregated over `LIVE_PROPS` in
`server/src/mongoStats.ts`).

## iap

An in-app purchase or restore of the iOS ad-free card answered.

**Fires**: `EconomyUi.adFree` (`client/src/ui/economy/lobbyEconomy.ts`).

| Prop | Type | Meaning |
|---|---|---|
| `what` | `buy`, `restore` | The action. |
| `item` | `adfree` | The product. |
| `outcome` | buy: `owned`, `cancelled`, `pending`, `failed`; restore: `owned`, `none`, `cancelled`, `failed` | `BuyOutcome`, `RestoreOutcome` (`client/src/platform/types.ts`). |

**Read by**:

- `foldDayZero` (`server/src/players.ts`) counts `what: 'buy'` with `outcome: 'owned'` (`iaps`).
  It feeds the funnel step "bought ad-free" and the driver "bought ad-free on day 0".
- `item` is not read.

## perf

A frame-rate and memory snapshot of the run's battle frames since the previous one. Lobby,
pauses and card choices are left out.

**Fires**: `PerfReport.track` (`client/src/net/perfReport.ts`).

- `why: 'mid'` from `PerfReport.frame`: a look every 180 battle seconds, at most 5 a run, sent only when
  `perfTrouble` (`server/src/perfWire.ts`). A healthy stretch rolls into the next snapshot.
- `why: 'end'` from `PerfReport.send`, through `PerfReport.end`, called by `RunFlow.settle`
  (`client/src/ui/shell/run/runFlow.ts`).
- `why: 'leave'` from `PerfReport.send`, through the `Backend.onHidden` callback the
  `PerfReport` constructor registers.

Only measured runs get a meter (`PerfReport.start`, called by `RunFlow.start`: ranked runs that
are not being recorded). Dev switches, the sandbox and bot runs send none. No snapshot is sent under 5
battle seconds (`PERF_MIN_SECS`).

| Prop | Type | Meaning | When present |
|---|---|---|---|
| `why` | `end`, `leave`, `mid` | Why the snapshot was taken (`PERF_WHY`). | always |
| `secs` | number | Battle seconds in this snapshot. | always |
| `fps`, `p5` | number | Median and 5th-percentile frame rate. | always |
| `long` | number | Frames of 50 ms or longer. | always |
| `lv0`, `lvMin`, `lv` | `crawl`, `slow`, `saver`, `low`, `mid`, `phone`, `high` | Quality level at the run's start, its lowest, and now (`LEVELS`, `client/src/game/quality.ts`). | always |
| `mobs` | number | Most mobs alive at once. | always |
| `hz` | number | Display refresh rate as measured; 0 when unknown. | always |
| `miss`, `hitch` | number | Refreshes missed; frames that missed any. | always |
| `hitchWork`, `hitchBoss`, `hitchWave` | number | Hitches after our own slow work; with a boss or elite up; in a wave's first seconds. | always |
| `work95`, `workMax`, `sim95`, `view95`, `draw95` | number | Frame work in ms: p95, max, and p95 of engine, view and draw. | always |
| `nth` | number | Runs started since launch, this one included. | always |
| `chapter` | number | The run's chapter. | always |
| `stage`, `hard` | number 1–5, boolean | The stage of its chapter, and hard mode ([Stage runs](#stage-runs)). | stage runs |
| `tex`, `texUp`, `texMB` | number | GPU texture sources, their change since the run's first battle frame, and their MB. | always |
| `nodes`, `nodesUp` | number | Display objects on stage and their change. | always |
| `ready` | number | Ms from the tap on Play (or again, next, Resume) to the first battle frame. | a tap started the run |
| `heap` | number | JS heap in use, MB. | Chrome (`performance.memory`) |
| `heapUp` | number | The heap's change since the run started. | Chrome |

The snapshot fields come from `PerfMeter.snapshot` (`client/src/game/perfMeter.ts`). The rest
come from `PerfReport.props`.

**Read by**:

- `Store.stats` (`server/src/store.ts`, `server/src/mongoStats.ts`) builds `PerfSnap` and joins
  it to the launch's `session` device fields.
- `perfOf`, `rowOf` and `pacingOf` (`server/src/perf.ts`) read `secs`, `fps`, `p5`, `long`,
  `lvMin`, `mobs`, `heap`, `tex`, `texMB`, `nodes`, `why`, and the pacing fields `hz`, `miss`,
  `hitch`, `hitchWork`, `hitchBoss`, `hitchWave`, `work95`, `sim95`, `view95` and `draw95`.
  They make "Performance (battle frames)".
- `diagnose` (`server/src/diagnose.ts`) also reads `heapUp`, `texUp`, `nodesUp` and `nth` (leaks
  within and across runs), plus `heap` and `texMB` (high memory). It makes "Diagnosis
  (performance)".
- Not read: `lv0`, `lv`, `workMax`, `chapter`, `ready`.

## anomaly

One thing gone wrong on the device, sent as it happens, at most 3 of each kind per session.

**Fires**: the `report` inside `watchAnomalies` (`client/src/net/anomaly.ts`).

| Kind | Trigger |
|---|---|
| `webgl_lost` | `webglcontextlost` on the canvas. |
| `error` | Any of: `window` `error`; `unhandledrejection` (no `src`); errors caught before the reporter was up (`early`, place `boot`); the host's script errors (`platform.onScriptError`, WeChat); a frame that threw (the returned `error`, from `Shell.fault`). |
| `memory` | The host's memory warning (`platform.onMemoryWarning`, WeChat). |
| `stall` | One battle frame of 1000 ms up to (not including) 5000 ms, with the page visible (the returned `frame`, `StallWatch`; `STALL_MS`, `STALL_MAX_MS`). |
| `boot_fail` | iOS: the previous launch never finished. Stashed by `client/src/main.ios.ts` before boot, built by `unfinished` (`client/src/platform/ios/bootTrail.ts`). |
| `ota_fail` | iOS: a hot update the updater rolled back, stashed by `client/src/main.ios.ts` (`failedOta`). |

Stashing:

- A release with no backend keeps anomalies on the device (`AnomalyStash`, storage key
  `hk.anomalies`, the newest 20).
- A launch that fails to boot stashes its errors there too (the `catch` in `boot`, `client/src/boot.ts`,
  place `boot`).
- The next launch that has a backend sends them all as `watchAnomalies` starts, stamped
  with that launch's time, build and session. The per-session cap does not apply to them.

| Prop | Type | Meaning | When present |
|---|---|---|---|
| `kind` | `ANOMALY_KINDS` | As above. | always |
| `place` | `run`, `lobby`, `results`, `other`, `boot` | Where the player was (`Shell.place`, through the `where` callback `bootGame` passes `watchAnomalies`); `boot` for boot-time errors, `boot_fail` and `ota_fail`. | always |
| `wave` | number | The run's wave. | in a run |
| `msg` | string | The error message: printable ASCII, cut to 64 chars (`cleanMsg`). For `boot_fail`, the first error caught. For `ota_fail`, `running <bundle>`. | `error`; `boot_fail` with errors; `ota_fail` |
| `src` | string | Where it was thrown, `file.js:line:col`. | `error`, when known |
| `level` | number | The host's warning level. | `memory` |
| `ms` | number | The stalled frame's length; for `boot_fail`, ms from the script's start to the last step. | `stall`, `boot_fail` |
| `tex`, `texMB`, `nodes` | number | What the game held then. | `webgl_lost`, `memory` |
| `heap` | number | JS heap, MB. | `webgl_lost`, `memory`, on Chrome |
| `stage` | string | The last boot step reached. | `boot_fail` |
| `info` | string | What that step said (canvas resolution, MSAA). | `boot_fail`, when given |
| `errors` | number | Errors caught, when more than one. | `boot_fail` |
| `bundle` | string | The hot-update bundle. | `boot_fail`, `ota_fail` |
| `build` | string | The failed launch's build. | `boot_fail` |

**Read by**:

- `anomalyKey` (`server/src/perf.ts`) counts by day, build, `kind`, `msg`, `src` and `level`.
  From those, `anomaliesOf` (`server/src/perf.ts`) makes the dashboard's "Anomalies" section:
  by day, by build, the top errors, and memory warnings by level.
- `diagnose` (`server/src/diagnose.ts`) uses the counts: device trouble (memory, lost
  contexts), stalls per battle hour, and errors.
- Not read: `place`, `wave`, `ms`, `tex`, `texMB`, `nodes`, `heap`, `stage`, `info`, `errors`,
  `bundle`, `build`. They are kept in the stored event, for a direct query.

## Playgama's own analytics (sent to Playgama, not to our server)

On the Playgama host only (set up in the `PlaygamaPlatform` constructor),
`bridgeAnalytics` (`client/src/platform/playgama/bridgeAnalytics.ts`) receives every tracked event
through `platform.analytics.event`.

- It maps some events to Playgama telemetry (`progressionEvent`,
  `client/src/platform/playgama/telemetry.ts`) and sends them with `bridge.track`, which calls
  Bridge's `sdk.analytics.send` (`client/src/platform/playgama/bridge.ts`).
- None of this reaches hk.gamestao.com. It goes out even where our backend is blocked
  (the sandbox).
- It stops only when sharing is `off`: a held answer still sends.

| Our event | Playgama event | Fields |
|---|---|---|
| `run_start` | `progression_started` | `step_id` (`chapter_N` or `chapter_N_hard`), `step_index` (the chapter), `mode` (`normal` or `hard`), `monk`, `relic` |
| `run_end`, won | `progression_completed` | the above plus `wave`, `duration_sec`, `hero_level`, `kills`, and the run's stutters: `run_frame_count`, `run_fps_avg`, `run_frame_max_ms`, `run_frames_over_100ms`, `run_frames_over_250ms`, `run_frames_over_500ms`, `run_frames_over_1000ms` (`RunStutter`) |
| `run_end`, not won | `progression_failed` | as completed, plus `reason`: `gave_up`, the death `cause`, or `unknown` |
| `tutorial` | `tutorial_step`, or `tutorial_completed` for `done` | `step_id`, `step_index` (1–4), `seconds` |
| `alive` | `run_alive` | `chapter`, `wave`, `hero_level`, `kills`, `card` (a card choice open), and on the first run `tutorial` (the hint up). Since 2026-12-21 |
| `leave` | `session_leave` | `place` (`lobby`, `results`, `run`, `title`, `other`), `seconds` (on screen since the last), then in a run as `run_alive`, in the lobby `tab`. Since 2026-12-21; sent in the sandbox too, where our backend is off |

Not mapped from our events, the boot's own steps go from `main.playgama.ts` (`PlaygamaPlatform.bootStep`,
since 2026-12-21), so a launch that never got ready says how far it got:

- `boot_step` as boot.ts reaches each step: `step_id` `probe`, `app`, `gl`, `art`, `gate` (only when the
  kill switch shows its page), `shell`, `start`, `started` with `step_index` 1–8, and `ms` since the page
  began loading (`bootStepEvent`). Bridge's own `game_ready` comes between `art` and `shell`.
- `boot_failed` when the boot throws: `step_id` the last step reached (`script` before `probe`) and `ms`;
  the error itself is in Bridge's error reports.
- Both carry the device fields below, not attention or arms, and go before the save says whether the
  player turned sharing off.

Every mapped event also carries:

- `device` (`ios`, `android`, `desktop`, `other`), `form` (Bridge's `mobile`, `tablet`,
  `desktop`, `unknown`) and `touch` (`deviceFields`);
- `focus`, `input` and `hover` (attention);
- `experiment` and `variant` (`armFields`, from the envelope's `exp`), once the install is
  tagged.

`performance_sample` is a separate stream of battle frames, not mapped from our events. One goes
about every 30 active seconds (`SAMPLE_MS`), and the rest at `run_end` and when the game is
hidden, if at least 5 s (`SAMPLE_MIN_MS`). Its fields:

- `target_fps`, `window_ms`, `active_ms`, `frame_count`, `fps_avg`, `fps_p10`;
- `frame_time_p50_ms`, `frame_time_p95_ms`, `frame_time_p99_ms`, `frame_time_max_ms`;
- `build_version`;
- `frames_over_50ms`, `frames_over_100ms`, `frames_over_250ms`, `frames_over_500ms`,
  `frames_over_1000ms`;
- `memory_measurement_supported`, and on Chrome `memory_used_mb` and `memory_measurement_type`;
- the device fields.

No other host has `platform.analytics`: CrazyGames, GameDistribution, iOS, WeChat and web
forward nothing.

## Doc comment vs code

Where the event doc comment in `server/src/eventWire.ts` (above `EVENT_NAMES`, and on `BEACONS`;
`AnomalyProps` in `perfWire.ts`) differs from the call sites:

1. **`session` `sdk`**: documented for CrazyGames only. Playgama sends it too, as
   `<platformId>/<version>` (`PlaygamaPlatform.sessionProps`).
2. **`claim` `what`**: the comment lists `task`, `bonus`, `goal`, `weekBonus`, `merit`,
   `achievement`, `patrol`, `back`, `event` and `code`. The code also sends:
   - `progressChest` and `stageChest` (`chapter`, `hard`, `index`);
   - `gift` (`n`, `monk`, and the haul);
   - `trial` (the haul);
   - `streak` (`n`, `jade`).
   The comment's summary "a daily task, achievement or patrol" undersells it.
3. **The haul**: the comment says chests and patrols carry `copper`, `jade` and `drops`. The
   `weekBonus`, `merit`, `gift`, `progressChest`, `stageChest`, `trial`, `back`, `code` and `event` claims carry
   them too (an event prize carried into a run does not).
4. **`ad` `at`**: the comment says `lobby`, `revive` or `double`. The code never sends `lobby`.
   Rewarded ads use `revive`, `reroll`, `double`, `challenge_double`, `patrol_double`,
   `patrol_quick` and `lobby_chest`. runWire.ts's `OFFER_PLACES` has them right.
5. **`buy` `spent`**: "copper for training, merges, cloth dyes and lamps, jade otherwise" holds,
   but a dye may be priced in jade (`dyePrice`), and a chest bought with copper still reports
   `spent: 0`, because only jade is counted. A merge's `buy` is sent only from the results'
   power-up step; gear merged in the lobby sends none. A targeted jade chest's `pick` is not in
   the comment.
6. **`run_start` props**: the comment names only `challenge`, `technique`, `form`,
   `inscriptions`, and `waves` through runWire.ts. The code always sends `chapter`, `hard`,
   `monk` and `relic`. It also sends `again` or `next`, and `arena` or `endless`.
7. **`run_end` props**: besides `cause`, `challenge`, `waves` and the build fields, the code
   always sends `chapter`, `hard`, `won`, `wave`, `tenths`, `level`, `kills`, `monk`, `relic`
   and `gaveUp`, plus `arena` or `endless` on arena runs. The server reads `gaveUp` and `won`, but the
   comment names neither.
8. **`anomaly` `place`**: `AnomalyProps` says `run`, `lobby`, `results` or `other`. Boot-time
   errors, `boot_fail` and `ota_fail` send `boot`.
9. **Beacons**: the `BEACONS` comment puts `open_*` and `quit_*` in "the portal page's inline
   script". Only the CrazyGames build has that script (`openBeacon` in
   `client/vite.crazygames.config.js`), and CrazyGames is not in use. The web, iOS and Playgama
   catalog builds send only `script_*`, `art_*` and `loaded_*`, so the dashboard's opened count
   is CrazyGames-only.
10. **`alive`**: the comment says it has "what a `leave` in a run has". It lacks `focus` and
    `input`, which a first-run `leave` carries in a browser. The list the comment gives matches
    the code.
11. **`share` from a card**: the comment knows only WeChat's `chat` and `moments` and a weekly
    `link`. A share card sends `from: 'card'`, `to` (`system`, `download` or `link`), `kind` and
    `ok`, and a launch from its link sends `session` `via: 'card'`; neither is in the comment.
