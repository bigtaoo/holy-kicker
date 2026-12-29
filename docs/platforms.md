# Holy Kicker — platforms, saves and server

Where the game ships, what each host allows, saves, the clock, our server, the kill switch.
Split out of [design.md](design.md) on 2026-12-10 with the section names kept. Per-host build
and upload steps: CLAUDE.md "Layout" and [store.md](store.md); iOS: [ios.md](ios.md).

## Platforms, saves and server

**Where the game ships** (2026-12; one entry per host in `client/src/main.*.ts`, all through
`boot.ts`; how to build and upload each: CLAUDE.md "Layout", docs/store.md):

| Host | State |
|---|---|
| Web, h.gamestao.com (Cloudflare) | Live; CI deploys it on every green push to `main` |
| Playgama (Bridge v2) | Live: the monk in the sandbox, the corgi in the catalog (frozen since 2026-12-03) |
| iOS (Capacitor, AdMob, the ad-free card; docs/ios.md) | Live: the monk's app on the App Store, its web layer updated by hot updates; the corgi's app (Corgi Commando) built, not submitted |
| CrazyGames (SDK v3) | Kept, not in use: neither game is on CrazyGames. The monk was turned down after its Basic Launch numbers missed the benchmarks, the corgi twice (2026-10-27, 2026-11-03) |
| GameDistribution (GD's SDK, offline) | Kept, not in use: the corgi's draft was turned down (2026-11-03) |
| WeChat mini-game | Not released: the account (蹴鞠僧, renamed 2026-12-17) waits on its 小游戏备案; the build is kept and checked (the account and its ads: docs/wechat-ads.md) |

The game first targeted CrazyGames, from the plumbing in `D:\daydayup`
(`client/src/platform/crazygames/`, `design/20-game-portals.md`, which lists the platform
rules and four live SDK findings). Its rules still shape the design, since they suit every web
portal:

| Rule | Consequence here |
|---|---|
| New users land in gameplay within 1 click; ≤20 s to gameplay | First launch goes straight into chapter 1's first run, no click before it (from 2026-12-08 to 12-15 a title screen stood in front of it; a new player belongs in the game at once); afterwards PLAY is the default lobby tab |
| ≤50 MB initial download (≤20 MB for the mobile homepage) | Boot loads lobby + chapter 1 only; other chapters load in the background |
| Ads only through the SDK, never interrupting gameplay | Interstitials only after a run's results (to the lobby or the next chapter, economy.md "Ads and monetization"); game muted and frozen during any ad |
| Adblocked players play normally | Rewarded offers are hidden, not shown disabled |
| Banners only on menus open 5 s or more | At most one banner, on the lobby, in its own band so it covers no UI |
| English mandatory, detect the user's language | See Localization |
| Signed-in users are signed in automatically and see their username; guest progress carries over on sign-in | Use the SDK account + data module; no login screen |
| IAP only for invited games, through the platform | No IAP anyway |

**Saves, clock, data and our server:**

- **Our server** (`server/`, server/README.md, hk.gamestao.com): analytics, leaderboards and the
  challenges with submitted runs re-simulated on the deterministic engine, problem reports with a
  replay, collected run replays, and the cloud save. WeChat (for now) and GameDistribution play
  offline without it.
- **Saves** sit behind one `SaveStore` interface: the browser's `localStorage` on the web,
  Bridge storage on Playgama, the shell's mirror on iOS (`platform/ios/mirrorStore.ts`), and on
  the kept CrazyGames build the SDK data module (cloud for signed-in players, local for guests,
  carried over on sign-in), which also covers browsers that block third-party `localStorage`. A
  portal's SDK initialises asynchronously, so boot waits for it (bounded at 3 s, as in
  daydayup) **before** reading the save. The save carries a
  format version for migrations; settings (quality, volume, language) are local only.
  No build writes over a save it cannot fully read, and a player without a portal account (the
  web build, iOS) keeps a silent cloud save on our server, with no code or button (docs/cloud-save.md).
- **Clock:** patrol and daily resets use the device clock. Cheating only affects the player
  themselves; a clock that moved backwards simply pays nothing. Challenges, the merit path's
  season and events use UTC days instead (live-ops.md); whether the daily tasks should too is
  open (design.md "Open questions").
- **Balance data**: the lobby's numbers (merge costs, copper rates, drop tables, ad caps, rewards)
  live in `client/src/meta/balance.json`, so they can move to remote config later without a
  rewrite. The run's rule numbers live in the engine's own named tables (`engine/config.ts` and
  its neighbours: `content.ts` `MONK_STATS`, `kick.ts` `KICK` and `MONK_KICK`, `chapters.ts`
  `LADDER`, `mutators.ts` `MUTATORS`), since the engine
  imports nothing from outside itself and every change to them is an `ENGINE_VERSION` bump.
  Neither puts bare numbers in logic.
- **Analytics:** our own events (death wave per chapter, runs per day, time between merges, ad
  view rate) go to our server (server/; the dashboard and how to read it: docs/retention.md), and
  the lobby's settings panel says so in a short data notice whenever the game is online.
  Playgama's console has its own telemetry beside it.
- **Deleting the player's data** (the privacy policy's "Your rights"): wherever the game talks to
  our server, *Settings › Account & data › Delete my data* asks twice (the delete button swaps
  sides between the two, so a double tap keeps the data), then `POST /v1/forget` deletes what the
  server holds under the install (events, board runs and names, reports, collected replays, gift
  code claims, the install's summary) and the cloud slot, at most once a minute per address
  (server/src/forget.ts; `events` has an index on `install` for it). The cloud sync halts first,
  nothing leaves the device from the request on, and once the server answers the device blanks
  the save, its copies, the run in progress, the install id, the cloud code and the reports and
  board runs waiting, then reloads as a new install (`client/src/net/forgetMe.ts`). Settings
  (language, sound, the privacy answer) and an ad-free purchase stay. Without a connection nothing
  is deleted anywhere and the panel says so. An emailed request still goes through the admin route.
- **Stage boards** (docs/yard-design.md; no release sends to them yet) are apart from the open field's:
  `s<N>` for chapter N, `s<N>h` in hard mode, by its fifth stage's clear time (server/README.md "Stage runs").
- **Leaderboard loadouts** are held against the player's own cloud save: a ranked run names its slot
  (a pass written just before, `CloudSync.prove`), and the server refuses a run whose relic, monk,
  sutras, technique, relic form, inscriptions or stats (gear, training, blessings) that save does not
  account for; a run it cannot check (no slot: Playgama, the
  slot not written in time) shows, flagged when its score is near the board's cap
  (server/src/owned.ts, runRoutes.ts). One in ten unchecked challenge runs outside the top 100 is
  re-simulated anyway.

**WeChat share:** the capsule menu forwards to a chat (a 5:4 card cut from the store cover,
`client/wechat/share/<lang>.jpg`, and a one-line pitch) and to Moments (the pitch over the icon).
No share rewards: WeChat bans incentivised sharing.

**WeChat updates:** WeChat checks for a newer release at each cold start and downloads it by
itself, but takes it only at the next cold start. The lobby's update panel (the one the iOS app's
hot updates use, `ui/panels/updatePrompt.ts`) offers it as soon as it is downloaded, with no
version number (WeChat names none); Update restarts into it (`platform/wechat/weChatUpdates.ts`).
A preview or trial build never hears of one: testing one, delete the old mini-game from 最近使用 or
use the capsule's 重新进入小程序, since a game left in the background comes back on its old code.

**GameDistribution** (`platform/gamedistribution/`, the corgi first): GD's own HTML5 SDK, not
Bridge. GD forbids every ad, analytics or request but its own and any outgoing link, so this host
is offline like WeChat (`apiBase` null, the backend's address left out of the bundle and the
build failing if it shows up): no boards, cloud save, problem reports or privacy page; the save
is the iframe's localStorage. The SDK's pause brackets every ad (sound off, a run paused as on a
hidden tab); a rewarded ad pays only after `SDK_REWARDED_WATCH_COMPLETE`, and an offer shows only
when `preloadAd('rewarded')` finds one. Interstitials keep the shared placement and pacing. The
game id of each theme's GD draft is `GD_GAME_IDS` in `sdk.ts`; without one the SDK is not loaded
(the corgi has one, the monk none yet). Listing and upload: docs/store.md "GameDistribution".

**Kill switch** (`client/src/net/gate.ts`): a web or Playgama build that turns out broken can be
stopped without a new deploy. Before the first screen (asked behind the art, at most 3 s) the
game asks `GET /v1/gate?h=<host>&g=<game>&b=<build>&e=<engine>` and gets `play`, `reload` or
`stop`. `stop` covers the loading screen with a plain page (the problem, come back later) and no
run starts; `reload` (web only: a portal serves the build it was given) offers a button that loads
the current deploy, and a reload that brings the same build back turns into a stop instead of a
loop. The gate fails open: offline, slow, failing or unknown answers play, except that a stop
this build once got is remembered on the device (`hk.gate`) and holds offline until the server
answers otherwise, so a build that ruins saves stays stopped. iOS has its hot update's stop and
revoke instead, GameDistribution is offline, WeChat and CrazyGames are not asked. The server
(`server/src/gate.ts`, wire `gateWire.ts`) keeps the operator's rules in Mongo: each names a build,
every engine below a version, or says `all`, narrowed by host and game; a stop beats a reload and
no rule that fits means play. A launch is answered from the rules read last (at most 15 s old, a
fresh read behind a stale answer; a failed read keeps the last known and leaves Mongo alone 5 s),
and a read that began before an operator's change never puts the old rules back. `node build/gate.mjs`
lists the rules with their ids and makes one change at a time: adds one (`stop`, `reload`), removes
one by id, or clears them, so two operators never undo each other; a server that cannot reach Mongo
answers 503 and the tool changes nothing. The game asks again on its way back to the lobby, at most
every 10 minutes and never in a run, so a page left open for hours still hears a stop. A stopped
build never starts the cloud save's pass either. Dev: `?gate=stop` (or `reload`) shows the page.

*No build before the fix of 2026-12-28 ever asked it*, though the client half dates from 2026-12-07: it called
the page's `fetch` as its own method, which a browser refuses ("Illegal invocation"), and failing open hid
it. The tests' fake `fetch` did not mind, and the drill of 2026-12-10 asked the server with `curl` only. The
fakes now refuse as a browser does. A stop or a reload reaches only builds that hold the fix; for an
older one see docs/rollback.md "Kill switch".

**The way back from the yard stages** is a third kind of rule, `field` (docs/yard-design.md section 14):
the builds it fits play the open-field chapters instead of the stages. The answer carries it beside
the action, `{ action, field: true }`, so it holds together with a stop or a reload and an older client
ignores it. Like them it names a build, an engine below, or `all`, narrowed by host and game. It
only takes stages away: a build that ships none (`STAGES_SHIPPED` in `client/src/meta/stagesLive.ts`)
plays the open field whatever the server says. It fails open: with no answer the device's last word
for this build holds (`hk.gate`), and with none the build plays what it ships. It is heard before the first
screen and on the way back to the lobby, never in a run; a player who goes from stage to stage without
the lobby hears it at the next lobby or launch, as a stop. Nothing is lost either way: both forms'
progress stands in one save, and a run kept halfway is offered in its own form at the next launch,
whichever form the lobby is in (tests: `client/src/meta/stageSwitch.test.ts`,
`client/src/ui/shell/specs/run/stageSwitch.test.ts`). `node build/gate.mjs field --all` sets it, `remove <id>`
takes it back; dev: `?stages&gate=field`. A server from before it answers an action no client knows when it finds
such a rule, which plays: remove the `field` rules before rolling the server back past it. The hosts that
never ask go back their own way (docs/rollback.md "The yard stages: back to the open field").

WeChat reaches our server once the backend has an ICP-filed domain (docs/cloud-save.md); then
`code2session` login (the app secret must not ship) and its cloud save are planned.

**Poki:** not built. Poki wants exclusivity; the `SaveStore` and ad interfaces assume no one
portal, so a host can be added without touching the game.

**Save contents** (well under 50 KB; the full list is `SaveData` in `client/src/meta/save.ts`,
version 11): player level and XP, copper, jade, gear counts per item and tier (the best is worn),
training nodes bought, per-chapter best wave, stars, times, claimed chests and last fall (the
wave of the latest lost run, cleared by a win), the same for hard mode, unlocked relics / sutras /
codex entries, monks, relic mastery and forms, inscriptions, the technique, the enemy codex
(`foes`), daily tasks and ad counts, the week's goals, the merit path's season, the challenge
weeks and streak, the arena's best, the yard stages' stars, times and chests, patrol start time, lifetime kills and claimed achievements,
experiment arms, accessibility and control prefs, dyes, the season trial, the return gift
(`lastDay`, `back`), redeemed gift codes, the event track, the offering lamps, save version.
Fields added without a version bump (M3's and M4's) take their defaults on load.
