# Retention: reading the numbers and moving them

The dashboard is **https://hk.gamestao.com/dash** (admin key: `HK_ADMIN_KEY`, see
server/README.md). It reads `GET /v1/stats` and shows one game and one host or all of them.
Holy Kicker and its corgi reskin share the backend but never their numbers: pick the game first
(`?game=corgi`; Holy Kicker's when not given). Then pick the host you shipped to: CrazyGames, Poki
and our own web build bring different players, and our own test installs land on `web`.

Playgama's sandbox (Bridge platform `playgama_sandbox`) admits no request outside Playgama's own
hosts, so the game plays offline there and its players never reach this dashboard (no boards, no
problem reports either). Their numbers are in Playgama's telemetry only: Bridge's own session and
ad events, plus ours through `bridge.analytics.send` (`client/src/platform/playgama/telemetry.ts`):
`progression_started` / `_completed` / `_failed` per chapter and mode, the first run's tutorial
funnel (`tutorial_step` as each hint comes up, `step_id` `move` / `auto` / `gems` with `step_index`
1–3, then `tutorial_completed`, `done` and 4, each with `seconds` into the run), a `run_alive` each
minute of play and a `session_leave` as the page goes away (both with the wave; from 2026-12-21, so a
session that ends mid-run says where), the boot's `boot_step`s (how far a launch that never got ready
came), and a `performance_sample` every 30 s of battle. A run's end also carries that run's own stutters
(`run_frame_count`, `run_fps_avg`, `run_frame_max_ms`, `run_frames_over_{100,250,500,1000}ms`, from
c5277ab), so a funnel split by them shows whether stuttering runs are the ones given up. Each of ours also carries the player's device: `device`
`ios` / `android` / `desktop` / `other`, `form` Bridge's `mobile` / `tablet` / `desktop` / `unknown`
and `touch` (the field's top values give the split). The users per `step_id`
(`get_game_telemetry_event_analytics`, event `tutorial_step`, field `step_id`) against
`tutorial_completed` show the step first runs end on; a resumed run teaches nothing, so a player
who relaunches mid-run never completes it. They go out unless the player turned sharing off (a held
EEA answer still sends, as Bridge's own telemetry does). The catalog (platform `playgama`) still
talks to the backend as host `playgama`; whether its page lets that through is not yet known.

The console shows two sets of numbers for a sandbox game. **Game Performance** counts every
session, live. **Sandbox targets** (plays and average play time, genre-tuned: 100 plays at 5:00 for
both of ours) count only the sessions Playgama deems eligible, recounted once a day. Only the
targets open the review, and Playgama does not say what makes a session eligible. The monk's two
sets nearly matched (172 plays at 4:01 against 172/100 at 4:00), while the corgi's targets still
read 0/0 hours after Game Performance passed 190 plays at 4:59, so read the targets the day after.
A free boost delivers in one wave within about an hour of starting, whatever end date it shows,
and then stops; telemetry runs about 2 hours behind. Once the targets open the review, a human
passes the QA Tool's certification and submits in the console (the corgi on 2026-10-30, build
2f3e5ef). Its questionnaire asks which Bridge features the game uses; ours: interstitials yes (on
leaving the results, never on Play again or after the first run, at most one per
`ads.interstitialMinutes`), rewarded yes, authorization no (no `player.*` calls; saves go through
Bridge storage).

## What is measured

- **Install**: a random id kept in the host's storage (CrazyGames: its data module, so it follows
  a signed-in player across devices). Clearing site data or a private window makes a new install,
  so new installs run a little high and retention a little low. Portals' own consoles count the same
  players their way; compare trends, not absolute numbers. A local preview of the CrazyGames build
  (the SDK's `local` environment) reports as `web`, so the `crazygames` numbers are players only.
- **Day**: UTC calendar day of the batch's arrival. **D*N***: share of the installs first seen on a
  day that sent anything again exactly *N* days later (classic retention, not rolling). A cell
  stays empty until its day is over.
- **Window**: the last 1 to 90 days, ending today, or on an earlier day picked in the dash (`?to=`
  on `/v1/stats`). One finished day is `days=1` with that day; its installs' returns still count
  up to today, so a past day's D1 is there once the day after it is over.
- **Day 0**: everything an install did on its first day: launches, runs started and finished,
  furthest wave, the wave its first run ended on, the tutorial, lobby purchases, ads, minutes on
  screen (`leave` events), and where it was when it last left (lobby, results, or mid-run and on
  which wave; a run whose page died with no `leave` counts as left mid-run at its last `alive`,
  the beat each minute of play sends). Ads are the ones watched: a reward paid with no ad (iOS's ad-free card, every
  rewarded offer while CrazyGames keeps the game in Basic Launch) is tracked as `free` and left
  out, so "watched an ad" stays "no" on CrazyGames until Full Launch.
- **Boards**: every finished run in the window by chapter and mode, with the wave each lost one
  ended on (died or gave up there); the boss waves (20, 35, 50) are marked.
- **Daily challenge** (from the challenge build, not on the dash yet): a challenge run's
  `run_start` and `run_end` carry `challenge` (the day's id, `d20261019`); the dash does
  not tell them apart yet, so they also count as runs on their chapter's board. The challenge boards
  themselves (`/v1/challenge/boards/…`, server/README.md) show how many played each day; how many
  of a day's active installs open the daily is the lever to watch once it ships.
- **Stages**: the runs of chapters played in stages (docs/yard-design.md; none until a client sends
  them), by stage, "3-2" and hard "H3-2": won, given up, median length, how many yards were cleared
  before the end, and how often each door sign was taken when it was offered.
- **First clears**: of the window's new installs, how many tried each board and cleared it, and
  the median days since their first day and runs it took. Only runs from 2026-10-07 on are
  counted, and installs still stuck are left out of the medians.
- **Build**: the version and commit (`0.0.1+61b33eb`), kept per install as the first build it
  played. "first build played" is the before/after comparison for a change.
- **Who**: device (desktop, mobile, tablet), browser, system and country, kept once per install
  from its first batch (installs before 2026-10-10 are `unknown`). The device is the game's own
  call (the CrazyGames SDK knows tablets; iPadOS Safari passes for a Mac otherwise), browser and
  system come from the user agent, the country from Cloudflare by address (never kept; checked
  live on 2026-10-10). CrazyGames builds uploaded before that day do not send the device, so
  their iPads count as desktop (macOS, Safari) until the next upload. "Browser or app" (from
  2026-10-21) tells CrazyGames' own Android and iOS apps (`android-app`, `ios-app`) from browsers
  by the SDK's `applicationType`, which builds send from the first upload after that day; without
  it a web view is guessed from the user agent (`webview`: Android's `; wv)`, iOS without Safari,
  WeChat), which on iOS also takes in Facebook's and Instagram's in-app browsers. "Who the
  new players are" shows each group's size, how many finished a run on day 0 and its D1: a device
  or browser far below the rest is a bug or a performance problem there before it is a design one.
- **Loading** (from 2026-10-14's CrazyGames build): two anonymous counts per launch, no id and
  whatever the privacy answer. `open` is sent by an inline script in the portal page before the SDK
  and the game's code load; `loaded` once the first screen is up. Both split into touch and desktop
  (`pointer: coarse`). Opened but never loaded is a launch lost to download size, a crash or a
  closed tab before the game showed anything, which no event can see. The `session` event also
  carries the CrazyGames SDK's environment and start (`sdk`: `crazygames/ok`, `/timeout`,
  `/noscript`), its start time in ms (`sdkMs`) and whether the game is in Basic Launch (`basic`).
  The `script_*` and `art_*` beacons time the two phases of a load in seconds buckets: on
  2026-10-24 an iPad in Safari took 10–20 s over the script and 20–30 s to the first screen
  (desktop: under 1 s), so a slow network, not the game, sets the wait. For such a wait the page's
  loading screen (`client/index.html`) never stands still: its bar creeps on through the script
  and a percentage under it counts along, then follows the real load. Repeat visits skip it: web
  builds keep the hashed `assets/` scripts for a year (`build/cacheHeaders.mjs` writes Cloudflare's
  `_headers`; everything else is revalidated on every visit). That cache is why the web build has
  no single-page fallback (`wrangler/web.jsonc`): with one, a script a deploy removed came back as
  index.html under the script's name and was kept a year, and an iPad whose Safari restored the
  previous deploy's page sat on a black screen until its site data was cleared. A missing file is
  a 404 now, and the page reloads itself once when its entry, a preloaded chunk or a later import
  fails to load (the inline guard in `client/index.html`). Cloudflare's own request log (zone
  GraphQL, `httpRequestsAdaptiveGroups`) shows what such a device actually fetched; Safari on an
  iPad says Macintosh.

Below ~100 new installs a day, any share swings by several points from noise alone. Pool a week
before believing a change, and never read a single day.

## The loop

1. **Find the drop.** The funnel says where new players stop on day 0; "Where the first run ended"
   shows walls; "last left the game from" says what they were looking at when they quit for good.
2. **Find the aha.** In "Who comes back the next day", look for the day-0 behaviour with the
   biggest gap in D1 (e.g. 4–6 runs finished: 40%, one run: 16%). That behaviour is the target:
   get more new players to it, sooner. Correlation is not cause (keen players both play more and
   come back), but it says where to push.
   **Watch the runs behind it.** Until 2027-03-31 every real run's replay is collected (kept 15
   days; `COLLECT` in `server/src/replayShelf.ts` is the switch): `npm run replays --
   --collected=200` says per run what hurt the hero, where they died, how they played the stick
   and which cards they took, so a wall in the funnel comes with the runs that hit it.
3. **Change one thing** per release, and note the commit.
4. **Compare builds.** "first build played" splits D1 by the release new players started on. Wait
   for a few hundred installs on the new build before calling it.

## Checking a new upload

The dashboard needs days; a broken upload should show within hours. `tools/launch_check.mjs`
compares a host's newest build with the one before it, each over the same age (the hours the
newest has been up), split desktop / touch; `--game corgi` looks at the corgi's (both games' builds
of one commit share its name):

```bash
node tools/launch_check.mjs --host crazygames --since 2026-10-14
```

`--builds 3997841,baee706` picks the builds (any part of the name; default: the two newest that
sent a `session` since `--since`), `--all` drops the same-age window, `--save f.json` /
`--load f.json` keep or reuse the raw pull. It reads production MongoDB through the hk-api
container (`ssh blightbloom`, read only) and prints, per build and device: new installs and
launches; load beacons with their median bucket; first runs on screen 60 s or more (a proxy for
CrazyGames' conversion; desktop needs ~63%), the median day-0 time on screen, first runs left at
the tutorial's `move` step (with 0 kills or some, and on new builds whether the game ever had
the keys or saw input), replay after the first death, a second run, reaching the lobby; runs
that stopped with no `leave` or `run_end` (the page died) with the wave the last `alive` saw;
`run_resume`; stalls, `perf` trouble snapshots and problem reports. A "–" means the build does not
send that event. With tens of installs per build a few players move any share by 5–10 points:
look for a step change, a share halving or a count going from 0 to many, not for small drifts.

## Symptoms and levers

| What the dashboard shows | Likely cause | Levers in this game |
|---|---|---|
| opened → started a run under ~85% | Load time, a blank or broken first screen on some devices, a first screen that does not say "play" | Problem reports by device; smaller first download; the first run starts straight away for new players (it does: `firstRunDone`) |
| started → finished the tutorial low | Hints that block or confuse | Fewer, shorter hints (`ui/hud/tutorial.ts`); hints shown only when the action is needed |
| first runs pile up on one wave | A difficulty wall | That wave's spawns, the first elite (wave 5) and the first boss; the hero's first level-ups; `balance.json` |
| left mid-run, early waves, and not back | Boredom or frustration before the build comes together | A strong card in the first two level-ups; faster early waves (the 1.5x fast-forward, `FAST_SPEED`, helps players who know it is there) |
| one run finished on day 0, D1 low | Nothing pulled them into a second run | A result screen that shows progress (new card unlocked, training now affordable, "next time: wave 20"), a short and obvious "again" button |
| D1 fine, D3/D7 drops below ~30% of D1 | Nothing to come back for | Daily tasks and their rewards, weekly goals and their chest, the merit path's next step (`balance.json` `merit`: points per claim, step thresholds), patrols that finish overnight, chapter unlocks spaced over days, a training goal just out of reach |
| a boss wave spikes in a board's lost runs | That boss is a wall | Its health, or grit (`BALANCE.grit`) for the players stuck there; docs/design.md "Pacing targets" |
| first clears of the later chapters fall far behind the journey the design aims for (all 20 around day 60) | The later chapters are too hard for the gear players have by then | `LADDER` (and `HARD` for hard mode) in engine/chapters.ts, grit; compare with the bots' numbers (`npm run journey`, docs/design.md) |
| chapter 1 clear rate very low | The first win comes too late | Ease chapter 1's last waves, or make the first clear reachable within the first 3–4 runs with training |
| bought in the lobby: big D1 gap | Meta progress is the hook | Make the first purchase happen on day 0 (start with enough copper for one training node; the first nodes cost 50/70/90 since 2026-10-22, so a wave-9 death buys one) |

## Another run, and tomorrow (2026-11-18)

A review of the loop found the results' reasons to go on spread over the lobby: copper to spend
meant Collect → lobby → tab → buy → Play (five taps), a loss offered nothing shorter than the
chapter again, and nothing on the results said what tomorrow brings. So (docs/design.md "The way
back in"): "Power up & play again" spends the copper and replays in one tap (`buy` events with
`from: 'results'`, `run_start` follows); after a loss today's daily is offered from the results
(`run_start` with `challenge`); once the daily is played a line names tomorrow's streak day,
gift and full patrol. Read it as: results → `run_start` within a minute (more runs per session),
the share of buys `from: 'results'`, daily plays after a loss, and D1 for players who saw the
tomorrow line (they played the daily) against those who did not.

## First run: where players leave (2026-10-19)

Backend events of the 262 CrazyGames installs first seen 10-14..10-17 (builds 6a16373 to baee706,
ordered by the device's `t`), Newgrounds build 81b1aee (10-18) and Playgama build 012848d (10-18):

- **Loading** (desktop): 239 page opens, 199 first screens (17% of desktop visits lost, 15 of them
  quit within 1–3 s); touch 145 → 142. 32b530e (WebP art, languages on demand) trims the first load.
- **In the run**: every install started one; 73% stayed 60 s or more (desktop 70%, mobile 81%,
  tablet 63%), 84% finished the tutorial (median 22 s on desktop, 17 s on phones). Of the 72 first
  runs under 60 s, **30 left with a level-up card open, at levels 2–6** (desktop 17 of 47, mobile
  11 of 14): 11.5% of installs, the biggest single drop. Next: 15 at the `move` hint with no card
  (10 of them desktop, gone within 5 s), 12 whose page died with no `leave` (8 after the tutorial), ~6 after the
  tutorial at level 5 (40–49 s).
- **Fix**: cb3217d (a level-up before the player moved takes its card) and c40c5b8 (the first run's
  5 opening cards take themselves, seed 92). On Newgrounds 81b1aee, which has both, none of the 11
  desktop first runs under 60 s ended at a card (17 of 47 on CrazyGames before). Expected on
  CrazyGames: if half of those 30 stay past a minute, first runs of 60 s or more go 73% → ~78%,
  desktop 70% → ~75%, and with 83% of desktop visits loading, desktop conversion reaches about the
  63% Basic Launch bar. The first card the player picks now comes at level 7, about a minute in;
  cards left open at levels 7–9 (61–100 s) were 9 of the 25 first runs left between 60 and 120 s.
- **Next drop**: the `move` hint on desktop. 10 of 15 Newgrounds desktop first runs ended there,
  7 with the page focused but no key or click ever, 6 within 6 s: players who looked and left, not
  players who could not steer. CrazyGames builds from e5c62db say the same with `focus` / `input`.
- **Playgama** (ad traffic, 012848d with the fix): 326 started a run, 44% finished the tutorial,
  39% passed 60 s; Bridge's session facts are too coarse to name the step, so builds from this
  commit send `tutorial_step`. Read it before changing the hints.
- **Playgama corgi** (bee17d6, 10-25 share traffic, ~93% desktop): 243 users at `move`, 99 at
  `auto`, yet 137 reached 30 s of play, so ~38 played on without ever steering 1.2 s. Reproduced:
  Playgama's consent popup covers the iframe while the run plays behind it, and once it closes the
  keys do not reach the game until a click. **Fix**: a desktop first run whose keys cannot reach it
  (`keysReach()` false) stands still on the click hint until they can (RunWatchDeps.hold); Playgama
  run and tutorial events now carry `focus` / `input` too, so the next read tells the two apart.
  Phones went on playing behind the popup and came back to a pause panel mid-wave 1, seen in the QA
  of a2c6ecee; from the build after it a touch device's first run on Playgama (`Platform.covered`)
  waits for the first finger (`ui/shell/run/startHold.ts`). Judge it by touch users who moved.
  The desktop hold leaked too: the game focuses itself as it boots, so `keysReach()` was true behind the
  popup (14 of 26 desktop players on 12-15 and 12-16 began with `focus: true, input: false`). Under
  `covered` the focus no longer counts: a desktop waits for a mouse move, a click, a key or a pad since the run began.
  Its `performance_sample`s had 3x the monk's frames over 50 ms; a local first minute on a
  throttled CPU found no 1 s freeze in either build, only 150–400 ms stalls when the quality
  governor resized the canvas mid-fight (fc98cdb now waits for a calm frame). Sandbox builds:
  bee17d6, dd79b04 from ~14:15 UTC, c5277ab (events with `run_frame_count`) from ~15:42 UTC.
  The monk's sandbox moved from 012848d to df8474b (the same game code as c5277ab) at ~21:35 UTC
  on 10-25, and its free starter boost (~50 plays) was claimed then, so its new plays all land on it.

## A shorter first run

Since 2026-11-18 a new player's first run (chapter 1, normal) is 20 waves, not 50
(`BALANCE.firstRun.waves`, `runWaves` in client/src/meta/progress.ts): it ends on the first
mid-boss, a first win after about 5 minutes of game time (20 waves of 15 s, `WAVES.ticks`; more
on the wall clock, since level-up picks pause it) instead of 12.5 (50 waves), so a portal session
(Playgama's catalog averaged 8.4 minutes) reaches the lobby, its gear, shop and training. Shipped to everyone, not as an
A/B test (the `first20` experiment is gone): traffic is too thin for arms, so read D1 and day-0
minutes before and after the change. Its rules:

- A won short run is no clear: chapter 2 stays locked, no stars, no grit; it pays its copper and
  xp, the first-run gear drop and the chests on waves 5 and 20 (`Reward.intro`, `settleRun`).
- The engine ends a run whose last wave is a mid-boss on that boss falling, as a daily does.
- The results say "First trial passed!" (corgi "Boot camp complete!"), show wave 20 and "Next: all
  50 waves of chapter 1"; the second button is "Clear chapter 1", the full chapter.
- Only the first run is short; every later run, and any run of a save with `firstRunDone`, is the
  full chapter. A first run lost before wave 20 is an ordinary lost run (grit included).
- It is never a clear on the server and never goes on a board (runEnd.ts `counted`): `run_start`
  and `run_end` carry `waves: 20`.

## The first three minutes (2026-12-03)

A first run's opening (ENGINE_VERSION 53), shaped so the first minutes have a goal and two high
points instead of a long middle of auto-picked cards:

- **The first card the player picks** (level 7, about a minute in; `FIRST_RUN_PICK` in
  engine/content.ts) deals 2 cards, not 3, the hand nudges after 1 s instead of 3
  (`cardNudge.soon`), and the pick sets off a blast around the hero (`pickBlast`, a nova of 10
  hits) under a 1.2 s slow-motion with a "Learned: X" banner (`firstRun.slowMo.card`,
  client/src/game/slowMo.ts). It comes once: the engine marks that level-up's offer
  (`Player.hand`), so a shrine's insight dealt at level 7 is an ordinary offer, and the client
  plays the beat on the engine's `pick` event, also when the card took itself or the next
  level's offer came in the same tick. Only the short first run is a `firstRun` to the engine.
  The first-run deals moved the talismans to that card, so it is a new spell that homes in,
  not a passive's number.
- **A near goal**: the HUD's goal line counts down to the first elite ("Elite in 58s"), then to
  the first chest ("Chest in 15s"), and after it to each next elite and the boss ("Boss in 40s"),
  so no stretch of the 20 waves goes without one; the wave-5 elite wears its own bar labelled "Elite", and its
  fall gets a hit-stop and "Elite defeated!": the sim stops for 80 ms (5 frames, the corpse held in
  its white hit flash), then eases back to full speed by 0.33 s, while the camera snaps in 7 %, a
  10-unit jolt shakes it and a flash, two rings and sparks burst from the elite at full speed (`firstRun.slowMo.elite`,
  `FxPool.beat`). The first version slowed everything to 0.3x for 1.2 s, the hero included, with
  nothing on screen marking why, and players read it as the game stuttering. A first run pays its first chest on wave 5
  instead of 10 (`firstRun.chestWave`, `chestWaves(first)` in meta/progress.ts), so its two
  chests are on waves 5 and 20; the death panel's nearest goal counts to the same chests.
- **The opening horde** comes as 4 packs on the ring (`WAVES.openingPacks`), not a scattered
  ring, so the first seconds mow clumps; the camera starts 1.18x closer and eases out over waves
  1-2 (`firstRun.zoom`, `openingZoom`).

**Bots** (first run, 20 waves, no revive, 60 seeds, old engine vs new): casual wins 57 → 60,
the still bot 20 → 20 (death wave median 20), the straight-line bot 11 → 11 (median 13); casual's
median lowest health 73% → 68%, kills at 60 s 598 → 619. Each change alone sits within noise. The
difficulty is unchanged; the opening is busier.

**Expected** (written before the data, docs/retention.md "The loop"; read with the data-check
method, first runs of new players who touched the screen):

- Of first runs alive at 60 s, the share alive at 150 s: about 70% before → **90% or more** means
  it works, under 75% means no effect.
- First runs left with the level 7-9 card open: about 1 in 4 of those that left between 60 and
  120 s before → 0-1 after.
- First runs of 30 s or more must not drop (the packs and the zoom touch the first seconds).

## Live ops

The return gift, events, gift codes and the share card (docs/live-ops.md "Live ops") have one
section on the dash, **Live ops** (`/v1/stats` `live`, server `src/liveStats.ts`). It counts only
event names that already exist, told apart by their props:

- **Shares**: `share` with `from: card`, by where the run was (`kind`: chapter, challenge, arena)
  and which way it went (`to`: the share sheet, a download, the link); `ok` when the sheet sent
  it, the picture saved or the link copied. **Card opens** are launches with `via: card`, from a
  card's `?from=card` link: what the card brings, not what it costs. Shares are never rewarded,
  so these are honest; a few a week is normal at this traffic.
- **Event claims**: `claim` with `what: event`, how many claimed each step of each event in the
  window. A track whose late steps nobody reaches is too long: lower the steps in `balance.json`
  `events.templates` (the next build) rather than raise the day's cap, which is what makes
  coming back daily pay.
- **Gift codes**: every code group's uses so far (all time, from the server's own table, never a
  code's text), and **the schedule** with what runs today. Change them with the admin scripts,
  which read the key from the environment (`HK_ADMIN_KEY`, decrypted with sops as for the dash):

```powershell
node build/codes.mjs list
```
```powershell
node build/codes.mjs add HOLYKICK2027 --copper=500 --jade=50 --uses=1000 --to=2027-01-04 --note=discord
```
```powershell
node build/live.mjs list
```
```powershell
node build/live.mjs end lantern2026
```

`build/codes.mjs batch` prints one-use codes once (the server keeps only their HMAC), so keep the
output where the streamer or player gets it. A schedule change reaches a player at their next
launch online; offline hosts keep the dates their build shipped.

**Reading a return gift**: it should show as a second day: of the installs that start a return
(4+ days away), how many open the game again the next day. Compare D1 of returning players before
and after it shipped rather than the gift's claims, which count only those already back.

## Economy

What the lobby sells and what it pays out has one section on the dash, **Economy** (`/v1/stats`
`economy`, server `src/economy.ts`). Like Live ops it counts by event over the host's whole
traffic in the window: the "experiment" box does not narrow it. It reads two existing events,
`buy` and `claim` (docs/events.md), and adds none.

- **The tiles**: installs that bought anything, the jade and the copper spent, and the claims of
  the return gift, gift codes, the season trial and events.
- **Buys**: one row per item and how it was bought: a chest by how it was opened (`free`, `ad`,
  `copper`, `jade`), a patrol by how it was hurried (`ad`, `jade`), `results` for a buy from the
  results' "Power up and play again". Each row has the buys, the installs, the jade and copper
  spent, and for chests and patrols what they paid back. `spent` is copper for training, merges
  and lamps, jade for the rest, and a dye's by its price (`spentIn`: a dye priced in copper costs
  `DYE_COPPER_FROM`, 10,000, or more, `server/src/eventWire.ts`, kept below every copper price by
  a client test). A copper chest reports 0 spent: the copper it costs is not sent.
- **Claims**: one row per kind (`task`, `bonus`, `goal`, `weekBonus`, `merit`, `achievement`,
  `patrol`, `progressChest`, `stageChest`, `gift`, `streak`, `trial`, `back`, `code`, `event`), the return gift
  split by its tier, a gift code by its group, an event by its id, with the jade, copper and gear
  drops they paid.

**Reading it**: the dash compares sinks with faucets. Jade paid by claims against jade spent says
whether jade piles up (the dyes and the jade chest are its sinks, docs/economy.md); copper the same
with training, merges, lamps and copper dyes. A sink nobody buys (a dye row that stays empty for
weeks) is priced too high or not seen; a claim with many claims but few installs is one player
farming it. At tens of new players a version these are counts, not rates: read them over weeks.
**Dyes and the iOS question**: the dye rows (by installs, not buys) are what the iOS dye purchase
waits on (docs/design.md "In-app purchases now that dyes exist").

## Performance

A device that stutters loses players before any design lever matters, so the dash also shows how
battles run (builds from 2026-10-15 on; contract in `server/src/perfWire.ts` `PerfProps`,
`SessionDeviceProps` and `AnomalyProps`, numbers in `server/src/perf.ts`, findings in
`server/src/diagnose.ts`).

- **`perf`** is a frame-rate snapshot over battle frames only (lobby, pauses and card choices left
  out): seconds measured, median and 5th-percentile fps (`p5`), frames of 50 ms or longer, the
  quality level the run started on, the lowest it fell to and the current one, the most mobs
  alive, which run of the launch it is (`nth`), and what the game holds: GPU textures (`tex`,
  `texMB`), display objects on stage (`nodes`) and, on Chrome, the JS heap, each with its change
  since the run's first battle frame (`...Up`). One is sent per run, when it ends (`why: end`) or
  when the game goes to the background mid-run (`leave`); a `mid` snapshot every 3 battle minutes
  is sent only while something looks wrong (`perfTrouble`: a slow p5, many long frames or memory
  climbing), and a healthy stretch is folded into the next snapshot instead. So the table rows
  are mostly one snapshot per run, and the `mid` column counts trouble.
- The **device** (memory, cores, a coarse GPU class) comes once per launch on the `session` event,
  not on every snapshot; the server joins it to the snapshots by session id.
- **`anomaly`** is one thing gone wrong, sent as it happens, at most 3 of each kind per session:
  `webgl_lost` (the GPU context dropped: the game goes black), `error` (an uncaught error, with
  its message and the file:line:col it was thrown at), `memory` (the host's memory warning; WeChat
  on Android gives level 5, 10 or 15) and `stall` (one frame of a second or more; a hidden tab's
  gap does not count). `memory` and `webgl_lost` carry what the game held at that moment.

**Read the Diagnosis first.** It sits near the top of the dash and lists what the rules found,
problems (fix) before warnings (watch), each with where (a build, a device class, a device + GPU,
an error's source), the numbers and where in the client to look. Every rule waits for enough
runs (usually 5 per group, 10 per build for a regression), so one odd device does not alarm.
The rules and their thresholds are constants at the top of `diagnose.ts`:

- **leak_in_run**: in a build's runs of 2+ battle minutes, the heap grows 3+ MB per battle minute
  or textures grow by 10+. The hint names the suspect: textures climbing (never destroyed), else
  display objects well past what the horde explains (sprites never removed), else plain JS
  objects (take a heap snapshot).
- **leak_across_runs**: the third and later runs of a launch start holding more than the first
  (heap +30 MB, textures +20 or display objects +500): something survives the run teardown.
- **heap_high**: snapshots holding 800+ MB of heap or 400+ MB of textures, per device class.
- **memory_warning** and **webgl_lost**: 3+ in a build. WeChat kills the game soon after a
  level 15 warning; both point at texture memory first.
- **stalls**: 6+ frames of a second or more per battle hour of a build.
- **errors**: the same message from the same place 2+ times (5+ is a problem).
- **slow_device**: a device + GPU whose median p5 is under 30, with how many runs fell below the
  phone quality level. Under `saver` are `slow` (battles capped at an even 30) and `crawl` (30
  and 0.75 resolution): a `lvMin` of either means the device could not hold saver, and the run
  kept going on less (`client/src/game/quality.ts`).
- **slow_stage**: a stage ("3-2") whose median p5 is under 30 on a device class that holds 30 in its
  other battles, 5+ runs on each side: the stage is heavy, not the device.
- **fps_regression**: on a device class, the newest build's median p5 is 5+ fps below the build
  before it.

Under it, the Performance tables split snapshots by the install's device and system and by build
(newest first, so a regression shows right after a deploy), then list the 10 worst snapshots of
at least 30 battle seconds with their device details. Worrying numbers:

- **p5 under 30 on phones** (red in the tables): fights stutter whenever the horde is big. Under 45
  is amber. Look at the worst list for the GPU class, memory and mob count they share.
- **long/min** above a few, or many `stall` anomalies: hitches big enough to feel (loading art
  mid-battle, garbage collection, shader compiles). Garbage collection is rarely it: in-run
  pauses measured at most 12 ms (minor) and 31 ms (major), and since bc6878e a run allocates
  about 6 MB/s. A run's first frame used to upload every texture (about 200 ms on a Galaxy A16);
  art is now sent to the GPU behind the loading screen (`client/src/gpuWarm.ts`, about 50 ms).
- **hitches/min** (pacing columns, the `hitches` rule): frames that missed a refresh of the
  display the game runs at (`hz`). A long frame is judged with the one after it, so iOS's late
  then early callbacks, which add up to whole refreshes, are not counted. Builds before 5d8db2f
  over-counted them hugely on iOS (a smooth run read 230–440/min with `hz` 63–115 on a 60 Hz
  phone); for those, read long/min and p5 instead.
- **below phone** high on a device class: the automatic quality drop is doing a lot of work
  there; the effects budget on that class may be too high.
- **texture MB** and **nodes** climbing between builds, any `webgl_lost`, memory warnings and a
  rising heap: the game runs out of memory on those devices, and the next step after a warning
  is often the host killing it.
- **errors**: the top messages are bugs to fix; a new message right after a deploy is that build.
  The anomalies' by-build table shows which build brought it. Its `src` is a place in the
  minified chunk (`index-B6PZQGUz.js:928:212062`); `node build/symbolicate.mjs --live` (with
  `HK_ADMIN_KEY`) prints each top error at its source line, from the hidden source maps every
  release build archives in `release/sourcemaps/<sha>-e<engine>/<target>/` of the main checkout
  (`build/sourceMaps.mjs`; the newest 40 builds stay). A build this machine never made is fetched
  from CI, whose smoke uploads its builds' maps as the artifact `sourcemaps-<sha>` (90 days; the
  iOS workflows upload theirs too). A chunk's name is the hash of its contents, so the file name
  alone finds the map; WeChat's one `game.js` needs `--build=0.0.1+<sha>`. A pasted stack works
  too: `node build/symbolicate.mjs < stack.txt`.

A run that crashes or is killed never sends its `end` snapshot. If `leave` snapshots outnumber
`end` on a device class far more than elsewhere, runs there are dying silently; compare with the
anomalies on the same days.

**Retention of the raw data.** `perf` and `anomaly` events are kept 28 days (`PERF_KEEP_DAYS`),
then deleted by a weekly prune (`Store.prune`, run by the server and remembered in the
database's `meta` collection, so restarts on deploy do not reset it); every other event keeps the
90-day TTL. A dash window longer than 28 days shows perf numbers for the last 28 only.

## Rough bars for a casual web game

D1 30%+ good, 20–30% average, under 20% weak; D7 10%+ good, 5–10% average. Portal consoles
(CrazyGames, Poki) show their own medians for comparison; trust those over these.
