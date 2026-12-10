# Experiments: A/B arms, funnel events and reading the results

Holy Kicker splits new players into arms to test a change against the current game, and reads
the arms side by side on the dashboard. One runs today: `kickhint` (below, from the big update
aimed at 2026-12-14). The earlier `first20` arms were dropped on 2026-11-18 when the short first
run shipped to everyone (docs/retention.md "A shorter first run").

## Defining an experiment

The table is `client/src/meta/experiments.json`, one entry per experiment:

```json
"first20": {
  "note": "what it tests and what each arm does",
  "hosts": ["crazygames"],
  "arms": { "control": 1, "short": 1 }
}
```

- **id and arm names**: lower case, digits and `_`, at most 16 characters (`EXP_NAME` in
  server/src/runWire.ts). An install carries at most 4 experiments.
- **arms**: whole-number weights; `{ "control": 1, "short": 1 }` is half and half, `3`/`1` is 75/25.
  Always keep a `control` arm that plays today's game.
- **hosts**: where new players are enrolled. Roll out one host at a time: add it, ship, read it,
  then add the next. An empty list enrolls nobody.
- **Who is enrolled**: only a save that has played no run yet (`enroll` in
  client/src/meta/experiments.ts). Anyone older gets `''`, not enrolled, and stays out for good,
  even when the experiment reaches their host later. The arm is picked once by the device's own
  random, kept in the save (`arms`), carried through cloud merges (saveMerge.ts) and never
  re-rolled. On the web and iOS a save about to be enrolled is merged with the cloud save first
  (`enrollsNew`, boot.ts): the pass runs behind the art and the shell waits on it at most 4 s, so
  a player back on a new device keeps the cloud's arm (or stays out), and only a save no cloud
  answered for in time rolls on its own. Nothing waits while no experiment runs on the host.
- **Reading the arm in code**: `armOf(save, 'first20')` returns the arm, `''` when not enrolled
  or once the experiment is gone from the table. Keep arm checks in one function (like
  `runWaves`), not spread through the UI.
- **Balance numbers** an arm changes go in `client/src/meta/balance.json` like any other.
- **Dev**: `?arm=<id>:<arm>` (development builds only) forces an arm of an experiment in the table,
  whatever its hosts and the save say; several as `?arm=a:x,b:y`.

## What is sent

- Every event batch carries `exp`, the install's `id:arm` pairs (`first20:short`; none when the
  install is in no running experiment), and `tester: true` for an install marked as a tester. The
  server keeps both on the install (`exp`, `tester` on `Player`), like `build`. Builds that send
  neither are accepted and keep what the install had.
- Playgama: the Bridge progression events get `experiment` and `variant` fields, comma-joined
  (platform/playgama/telemetry.ts `armFields`), so Playgama's own analytics can split too.
- Collected run replays carry `exp`; `npm run replays -- --collected --exp=first20:short` reads
  one arm's runs (`--exp=first20` all arms of it).
- **Testers**: tapping the version line at the bottom of the settings 7 times marks the install
  (the line then says so). The dashboard leaves testers out unless "testers" is ticked. Mark your
  own devices before playing a build under test.
- **Bots**: the server drops event batches and load beacons from automated browsers
  (`automated()` in `server/src/audience.ts`: headless Chrome, crawlers), and makes no cloud slot
  for headless browsers (the narrower `headless()`, so a player taken for a crawler keeps a backup). A headless scanner played h.gamestao.com for a few seconds 3 times after every deploy, 258
  web installs by 2026-12-06; those were marked `tester: true, bot: true` by hand, which takes them
  out of the per-install numbers only: daily actives and load beacons from before the filter shipped
  still count them (about 3 web actives each deploy day). Its signature, should another slip
  through: desktop Linux Chrome in the US, no `session` event (`d0.sessions` 0), under a minute.

### Funnel events

- `offer` (`at`, `outcome`): a rewarded-ad offer. `shown` when its place came up with an ad ready
  (once per screen), `nofill` when no ad was ready, `taken` when the ad paid, `failed` when it was
  tapped and paid nothing. Places: `lobby_chest`, `patrol_double`, `patrol_quick`, `revive`,
  `double`, `challenge_double`, `reroll` (server/src/runWire.ts). Declined = shown − taken − failed.
- `ad` with `kind: 'inter'` and `at` (`results_next`, `results_lobby`, `challenge_next`): an
  interstitial that actually played. A rewarded `ad` has no `kind`.
- `run_start` / `run_end` have `waves`, the run's length. Only a won run of the full 50 waves (or
  one from an older build, which sends none) counts as a clear on the server, and only full-length
  runs go to the boards.
- Day 0 per install now also counts interstitials, offers drawn, offers with no fill and ad-free
  purchases (`iap` buy owned); the dashboard funnel has rows for each and the D1 groups split by them.

## Reading the results

`/dash` has an "Experiments" table and an "experiment" box: type `first20` for all its arms'
installs or `first20:short` for one arm, and every per-install number on the page (retention,
funnel, D1 groups, audience, first run, clears) is for those installs only. Daily actives, runs,
boards, perf and anomalies are counted by event and stay whole. The API is
`GET /v1/stats?exp=first20:short&testers=1`.

- **Primary**: D1, back on day 1, of the installs whose next day is over.
- **Secondary**: day-0 minutes on screen and the share who started a second run on day 0.
- **Guardrail**: rewarded ads and interstitials per install on day 0. A winning arm that halves
  ads is not a win without looking at revenue.
- **How many**: telling D1 25% from 30% (95% confidence, 80% power) takes about **1,250 installs
  per arm**. Below that, a gap of a few points is noise. Don't stop early because one arm looks
  ahead.
- **Per host**: pick one host on the dashboard. Hosts differ more than arms (audience, ads,
  loading), and a mix that shifts over the weeks moves both arms.
- **CrazyGames Basic Launch** shows no real ads (`basic` on the `session` event), so the ads
  guardrail means nothing there; read it on Full Launch or another host.
- New installs only: an install enrolled on day N is in the window's cohort of day N. Choose a
  window that starts on the day the experiment shipped.

## kickhint: how the kick's first hint is shown (from 2026-12-14)

The Holy Kick is the game's own move (docs/kick.md), but a new player meets it only through a
small line the first time it is charged ("Charged! Press Space for a Holy Kick", or a tapping
finger; `ui/hud/kickHint.ts`), up for 10 s (`KICK_HINT.secs`), once per device until its first
kick (`kickTold`). In the middle of a horde that line is easy to miss.

- **Hypothesis**: a louder first hint, the game slowing down as it shows and the hint staying up
  until the kick, makes more new players kick in their first run, and a player who has kicked
  once plays the run the game is built around.
- **Arms** (`client/src/meta/experiments.json`, 1:1 on `web`, `ios` and `playgama`):
  - `control`: the hint as it is.
  - `spot`: the first time the hint shows in a run, the game eases into slow motion
    (`BALANCE.firstRun.slowMo.kick`: 35 % speed, a 1.05 zoom, held 2.5 s, 0.6 s to ease back,
    `game/slowMo.ts`), the hint stays up with no timeout until the kick, and the kick ends the
    slow motion at once (`kickSpot`, `ui/shell/run/runWatch.ts`). Nothing else changes; a device
    that has kicked once never sees either hint again.
- **Primary**: the share of new installs whose first finished run had at least one kick of their
  own. `run_end` carries `kicks` (the run's own Holy Kicks, `runBuildOk` takes 0 to 100,000);
  `foldDayZero` keeps the first run's as `firstKicks` (`server/src/players.ts`), and the dash's
  Experiments table shows it per arm as **kicked in 1st run** (kicked / installs whose first run
  sent `kicks`, which only builds from the big update do).
- **Secondary**: D1; day-0 minutes; the share who started a second run on day 0; **1st-run
  wave**, the first run's average wave over the same installs (the slow motion must not cost the
  first run its reach).
- **Guardrail**: rewarded ads and interstitials per install on day 0 (the Experiments table and
  the funnel with the box set to one arm).
- **How many**: telling 50 % from 65 % kicked (95 % confidence, 80 % power) takes about **170
  installs per arm** on one host. The D1 secondary needs ten times that and will not settle in
  this experiment; read it only as "no arm is clearly worse".
- **Stop conditions**:
  - Done: both arms past 170 installs with a first run on one host, or six weeks after the
    release, whichever comes first. Pick the winner by the primary; take `spot` only if its
    1st-run wave and second-run share are not lower by more than the noise (a few points).
  - Early, and only for harm: with 50 or more per arm, `spot`'s second-run share or 1st-run wave
    clearly below control (10 points, 3 waves), or a problem report or device error naming the
    slow motion or the hint. Pause by setting `hosts` to `[]` (below). Never stop early because
    `spot` looks ahead.
- **Reading it**: `/dash`, one host at a time, window from the release day, "experiment" box
  `kickhint`; the Experiments table has a row per arm. `kickhint:spot` narrows every per-install
  number to that arm. The hint shows only on a device that has not kicked, so a returning player
  on an old device is in neither column's numerator by design: they are not enrolled.
- **Enrolment, audited 2026-12-10**: the arm is rolled only for a save with no run yet
  (`enroll`). On the web and iOS that save is merged with the cloud first: boot waits on it at most
  4 s (`enrollsNew`, `CLOUD_WAIT_MS`). A cloud answer that came later used to merge the fresh
  save's own roll onto a returning player's cloud save, putting an old player in an arm;
  `saveMerge.ts` now drops the arms of a fresh save (no run, first run not done) when the other
  side is not fresh, so the returning save keeps its own (no arm). Playgama has no cloud of ours:
  its Bridge storage is the save, read before the shell starts.
- **Dev**: `?arm=kickhint:spot` (or `:control`) in a development build; the hint needs a save
  that has not kicked (a new save, or `kickTold` cleared).

## Stopping an experiment

1. **Pause**: set its `hosts` to `[]` and ship. Nobody new is enrolled; installs already in an arm
   keep it and keep being tagged, so their later days still read.
2. **Pick the winner**: make the winning arm's behaviour the game for everyone (change the code
   behind `armOf`, then remove the check).
3. **End**: delete the entry from experiments.json. Saves keep the old arm, but it is no longer
   sent (`experimentTag` only tags experiments still in the table) and `armOf` returns `''`.
   Never reuse an ended experiment's id: the server still holds its tags on the old installs.
