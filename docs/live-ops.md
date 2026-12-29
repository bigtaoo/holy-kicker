# Holy Kicker — retention, live ops and challenges

What brings a player back outside the run: the patrol, daily tasks, weekly goals, the merit path,
achievements, the welcome week, the return gift, events, gift codes, the share card, and the daily
and weekly challenges. Split out of [design.md](design.md) on 2026-12-10 with the section names
kept. How to read the numbers these move: [retention.md](retention.md). Daily tasks turn at the
device's local midnight, decided 2026-12-10: design.md "Open questions".

## Retention

- **Patrol:** idle income, 12 h cap, scaled by the highest cleared chapter. Ad doubles it or
  grants 2 h instantly.
- **Daily tasks** (`meta/daily.ts`, `meta/taskPool.ts`, `balance.json` `daily`): five a day,
  drawn from a pool by the device's local date, so a reload or a second device shows the same
  five. "Finish 3 runs" is on every day; the rest are a seeded pick of waves, kills, chests, the
  patrol, elites and a boss defeated (counted from the engine's `eliteDown`/`bossDown`), a spell
  evolved, a star earned, a wave reached in one run, a run with a named relic, as a named monk or
  in hard mode, and three that point at the meta tracks (docs/mastery.md Part 4): waves towards a
  named relic's mastery (chapter runs and dailies count, as for the mastery itself), a run with the
  technique evolved, and a normal run on a named chapter that still holds an inscription. Only what
  the save has opened is offered: a relic or monk task names one the player owns other than the one
  in use, a mastery task the worn relic while it is not mastered (else another not mastered), an
  inscription task a cleared chapter whose stars still hold one, the technique task waits for a
  technique, hard mode waits for its first three-star chapter, and elites and up (the three
  meta-track kinds too) wait for the first clear. A new player's first day keeps the easy fixed five; a
  day stored by a version 7 save keeps its old fixed five. Each pays 100 copper and 10 jade, all
  five 20 jade more.
- **Weekly goals** (`meta/goals.ts`, `balance.json` `goals`): the tasks panel's Weekly page, six
  bigger goals drawn from their own pool per local week (Monday 00:00 on the device), the same
  draw as the daily tasks (`taskPool.ts`). "Finish N runs" and "claim the daily bonus on N days"
  are on every week; the rest are the daily pool's kinds at about a week's worth. Each pays 400
  copper and 20 jade; claiming all six opens a chest of 3 items rolled one chapter past the
  highest cleared, as the shop's jade chest. Runs count on both boards at once.
- **Merit path** (`meta/merit.ts`, `ui/economy/meritPanel.ts`, `balance.json` `merit`): the monk's Merit
  Book, the corgi's Medal Path, the tasks panel's third page. A free season track, no paid tier:
  claiming a daily task earns 10 points, the daily bonus 20, a weekly goal 40 and the week's chest
  100, about 800 a week for a player who claims everything. Twenty steps from 50 to 2600 points
  pay 3800 copper (times the highest cleared chapter's copper multiplier, like the patrol), 190
  jade and 16 gear items, all reached steps in one Claim. A season is 28 UTC days from the epoch
  (2026-10-26), the same on every device; points and unclaimed steps do not carry over. Merging
  two saves keeps the more points of one season and every claim, so nothing pays twice.
- One free chest per day, and three copper chests (economy.md "Economy").
- Achievements (the sutras have goals of their own, design.md "Content line"). Implemented as the last page of the tasks panel
  (`client/src/meta/achievements.ts`, goals in `balance.json` `achievements`): 39 long-term
  goals (runs, lifetime kills, chapter and hard-mode clears, Codex entries, level, training,
  gear tier, monks, daily-challenge streaks, and since docs/mastery.md Part 4 relics mastered,
  inscriptions opened and techniques learnt, 1 and 5 / 5 and 10 / 5 and 11), each paying jade once,
  about 1500 in all. New goals go at the end of the list: claims are stored by index. Progress is read from the save,
  so goals reached earlier wait to be claimed; ready ones list first, with a Claim all.
- Daily and weekly challenges (both built, with mutators): see "Challenges" below.
- **Welcome week** (`meta/welcome.ts`, `ui/economy/giftPanel.ts`, `balance.json` `welcome`): seven gifts,
  one per calendar day the game is opened (a missed day only moves the next gift to the next
  visit), shown as a calendar from the lobby's gift badge. Days 1–3 are the old starter gifts
  (robe t1, pendant t2 + 30 jade, bracers t2 + 300 copper); days 4–7 carry the player past the
  point where about 29 % leave at a results screen: sash t2 + 300 copper, sandals t2 + 30 jade,
  the chosen relic at t2 + 300 copper, and on day 7 the novice monk (worth 300 jade, about four
  days of tasks; a player who owns him already gets the 300 jade, and the day's cell shows his portrait tagged
  Owned over it). The bigger gifts sit late so
  coming back is what pays, not the first session.
- **Daily-challenge streak** (`challenge.streak`): consecutive UTC days with a counted daily run.
  Each counted run pays 2 jade per streak day, at most 14 (day 7 and on), on top of the
  milestones, and streaks of 3 / 7 / 14 days are achievements (15 / 30 / 60 jade). Small on
  purpose: the reason to come back is the run, the jade only marks the habit. A missed day
  starts again at 1.
- **iOS reminders** (`meta/reminders.ts`, `ui/shell/reminders.ts`, docs/ios.md "Reminders"): the patrol
  full and today's daily ready, as local notifications, only after the player said yes.

### Live ops (docs/roadmap.md M3)

Four hooks on top of the ones above, all outside the run: they pay copper, jade and gear drops
(the chests' pool) and nothing a run reads, so the boards' stat caps (S1) stay as they are, and the
engine never sees them. What a build can do alone it ships in `balance.json`; the server only moves
dates and makes codes, so offline hosts (GameDistribution, the Playgama sandbox, WeChat) keep the
return gift and the shipped events.

- **Return gift** (`meta/back.ts`, `balance.json` `back`; the monk's "Welcome back"): a player who
  has not opened the lobby for 4 local days or more, past the first run and every welcome gift,
  gets a three-gift ladder, one on each local day they open the game (missed days cost nothing, as
  the welcome week): after 4–13 days 400 copper + 20 jade, 300 copper + a drop, 30 jade + a drop;
  after 14 days or more 800 copper + 40 jade + a drop, 500 copper + a drop, 60 jade + 2 drops,
  about one to two days of tasks, so staying never looks like the worse deal. Another return
  starts no sooner than 14 days after the last began. Its panel (`ui/economy/backPanel.ts`) lays the
  welcome week's cells in one row (a day that pays gear shows the jade chest and how many, as the
  gear is rolled only when claimed) and it shares the welcome gift's rail button and badge (the two
  never overlap: an unfinished welcome week starts no return). The first day back shows no
  interstitials (`platform/adPacing.ts` `quiet`), and no gift is doubled by an ad. A save from before returns were kept
  (`lastDay` 0) starts none on its first open, so an update pays nobody by accident. iOS adds a
  `back` reminder on the fourth day away at the daily hour, only after the player said yes; it is
  booked again whenever the lobby opens or the app goes to the background, so it rings only for
  someone who stays away, and never inside a return's cooldown (`meta/reminders.ts` `backAt`).
- **Events** (`meta/events.ts`, `net/live.ts`, server `src/live.ts`, `balance.json` `events`): a
  template the game knows times a schedule of UTC days, the same moment everywhere as the merit
  path. The schedule ships in `events.schedule`; the server's (`GET /v1/live`, kept on the device as
  `hk.live` for offline starts) is laid over it by id, so the operator can move or end a shipped
  event or run a template again without a release (`node build/live.mjs`). Two templates:
  - `lanterns`, a collection track: a chapter run's results earn lanterns (challenges and the
    arena have rewards and boards of their own),
    one per wave cleared, ×1.5 in hard mode, 10 more for a clear, at most 120 a UTC day, so coming
    back daily beats one long night. Ten steps to 1000 lanterns pay 1200 copper, 45 jade and
    4 drops, then the Lantern robe dye for every monk on the last (`dye` on the step; its 60 jade
    instead on the corgi build, which has no dyes, or once every monk owns it from an earlier fair); at most 120 a day it takes nine days, about two weeks at two or three
    runs a day. Steps reached can be claimed for 3 days after the event ends, when no more lanterns
    are earned. The first is the Lantern Fair (`lantern2026`, 2026-12-21 to 2027-01-04).
  - `bounty`, a multiplier: while it runs, one lobby income (the results' copper or the patrol)
    pays a percentage, at most 200.
  The Play tab shows the running event in a card under the chapter card (`ui/economy/eventCard.ts`,
  `lobbyLayout.ts` `event`): a lantern track's count and days left, lit with a badge while steps
  wait, opening its panel (`eventPanel.ts`: the steps, the day's lanterns, Claim); a bounty's
  percentage, its days in a toast on a tap. The results add a chip for the lanterns earned and
  one for a bounty's copper (`resultsNews.ts`). A save keeps one track: while an ended event's steps
  wait in its grace days, its card and panel come before a new event's (`lanternTrack`), and should
  a run earn the new event's first lanterns before they are claimed, they are paid into the save
  then (`eventRun` `carried`) rather than lost, shown as a results chip and tracked as a claim.
  A claimed dye step's tile keeps the dye (the claim made every monk own it).
  A claim pays every dye of the steps it pays (`Haul.dyes`), none of their jade; a step
  repeating a dye another step of the claim gives pays its jade instead. A save that moves to a new
  track keeps which steps of the old one it paid (`EventProgress.past`), so a cloud merge with a
  device still on the ended track pays that device's steps waiting in grace once (`mergeEvents`) and
  never twice. The haul's dye lines carry each dye's disc.
  Events are not the merit path's season (short, tied to holidays, about taking part rather than
  waves); the two run side by side with a lobby card each, and lanterns earn no merit points.
- **Gift codes** (server `src/codes.ts`, wire `src/codeWire.ts`, `node build/codes.mjs`): typed in
  Settings → Account & data (a "Gift code" row, `ui/panels/giftCode.ts`, the host's text box, one line that Enter sends; a
  refusal is a toast, a payment closes Settings and shows the haul), 6–16 letters and digits, case, spaces and dashes ignored. A public code
  is shared by many players up to a count and a last day; a batch makes one-use codes (for
  streamers or one player's amends), printed once. Each pays copper, jade and drops, capped by
  `balance.json` `codes.max` (5000, 300, 3), so a slip of the operator's cannot pay more. An install
  redeems a code once; asking again answers `again`, which never pays (the server's count decides:
  the save keeps only its newest `codes.kept` ids, so an old code typed again would otherwise pay
  twice), except within `codes.retryMinutes` (10) of the claim, when it is also `recent`: a retry
  after a reply lost on the way, paid if the save lacks the id. The save's list of redeemed ids is a
  second guard. The server keeps codes as HMACs, limits tries per address and claims to 3 a day per address and group (one public code, or one batch; a 429 the client shows as a refusal, so a shared address cannot drain a batch), and keeps at most 500
  live codes and batches and 250,000 codes in all (`CODE_LIMITS`). A batch's group is its first code's id, and ids clashing with a call that landed in between are drawn again. Only hosts that reach the server offer it: the web and Playgama's catalog
  build; not GameDistribution, the sandbox or WeChat, and not iOS (App Store rule 3.1.1).
- **Share card** (`ui/share/`, `ui/shell/run/runShare.ts`, `platform/web/cardShare.ts`): every results
  screen (chapter, challenge, arena; won or lost) has a Share button (a round badge in the card's top right
  corner; on the landscape chapter results, which have tabs, it sits on the panel's top edge like the tabs,
  so it never covers the build page's Kills head) that opens the run's card,
  1080×1350: the map, the monk, the verdict, wave, time, kills, the top spells by damage, the day
  and the site. Each host offers what it can: the share sheet on phones, a download on desktops,
  the game's link (`?from=card`, counted as the session's `via: card`) or a weekly's dare link;
  Playgama copies the link, GameDistribution saves the picture without a site, WeChat offers none.
  Sharing pays nothing: the counts (`share`, `from: card`) should show only what players wanted.

All four are read on /dash's Live ops section (src/liveStats.ts; docs/retention.md "Live ops").

## Challenges (daily and weekly built)

Two shared runs on top of the chapters, built on what the deterministic engine already gives:
the same config and commands replay tick for tick, so a run can be checked by the server and
watched by other players. Why: most new installs start only one run (75 % on CrazyGames,
docs/retention.md), and the meta systems above do not reach them; the daily challenge is the
one long-term feature that is also a day-0 reason to come back tomorrow. The weekly one gives
veterans something past hard mode that costs no new art.

### Daily and weekly: two different jobs

| | Daily | Weekly |
|---|---|---|
| Job | A habit and a reward: "come back tomorrow" | A competition and a lesson: "see how the best play it" |
| Run | 20 waves of the player's furthest unlocked chapter, ending on the mid-boss (about 5 min of game time) | One full chapter run, 50 waves (about 13 min of game time, more from chapter 3) |
| Same for everyone | Seed and the day's mutator | Seed, chapter, mutator and the whole loadout (below) |
| Player's own | Monk, relic and its form, sutras, technique, gear and its inscriptions, training, blessings (`meta/challenge.ts`) | Nothing |
| Attempts | The first finished run of the UTC day counts; later runs are practice and pay nothing | Unlimited; the best run counts |
| Ranked by | Reward milestones by wave reached; a board per chapter, shown as "top N %" (`runScore`, a win on its wave 20) | `runScore` on one board: every finished run enters, clears first by time, then the furthest wave, then the run's time (to its end) |
| Pays | Milestones (below) | Participation and a rank tier, settled after the week |
| Replays | Kept for verification only | Top 3 published, with their pick timeline |

- **UTC days and weeks** (Monday 00:00 UTC), unlike daily tasks, which follow the device's
  local date: a shared board needs one clock. The server's time decides; the client shows the
  time left from the server's answer.
- **No revives** in either: a rewarded-ad revive would buy rank, and the ad-free card pays it
  out free. Training's free revives are off too.
- **Mutators** are one per challenge, from a small list the engine knows (`RunConfig.mutator`,
  `engine/mutators.ts`, numbers in `MUTATORS`): `elites` (one more of the first elite on every
  elite wave, in a stage's yards as well), `swift` (the horde walks at 125 %; elites and bosses as before) and `glass` (half
  the base health, double XP). Sutra cards only is still an idea. The daily's rotates by the UTC
  day (`dailyMutator` in `server/src/challenge.ts`), so no two days in a row share one; a weekly
  has one when its entry in `server/src/weeklies.ts` names it (the rotations' fallback weeks
  have none). The panel shows it in saffron above the rules ("Swift horde: the horde moves
  faster"); a client that does not know a newer server's mutator id is on an older engine and
  sees "update" anyway. The server refuses a run whose config's mutator is not the record's.

### As stages (built, off)

When the run becomes 100 short stages (docs/yard-design.md section 9), both challenges become one: 17
waves, four yards and a hall. Server and client are built and switched off by one constant both read,
`STAGE_CHALLENGES_FROM` in `server/src/challengeWire.ts` (server/README.md "Stage challenges"). A development
build plays them with `?challenge&stages`, made up on the device. The form follows the engine alone, not the
lobby's: a player the operator sent back to the open field (docs/platforms.md "Kill switch") still gets the
stage daily and weekly once the switch names their engine, with the same boards, pay and milestones as everyone,
since a board holds one form only. If the yards themselves are broken, that way back is not enough: stop the
build or ship a fix (docs/release.md "Release day of the yard stages"). What changes against the table above,
everything else stays:

- **Daily**: the second stage of the player's furthest chapter with the day's seed, doors and mutator.
  It is that chapter's stage 2 even for a player who has not reached it there. The first finished run of
  the UTC day still counts and is ranked by `runScore` on a board per chapter: a clear before any loss,
  the faster clear first, then the furthest wave.
- **Weekly**: a chapter's fifth stage, its boss, with the fixed loadout, ranked by clear time, unlimited
  tries, one row per install with its best run. A lost run still enters, below every clear (the furthest
  wave first, then the shorter run): participation and the rank tiers count finished runs, and a
  board of clears only would show most players nothing.
- **The same doors for everyone**: the signs offered follow from seed, chapter and stage alone, not from
  what the player does or owns. Which door a player takes is their own choice.
- **The daily's milestones** stand at the ends of yards 1, 2 and 3 and at the hall (waves 4, 8, 12 and 17,
  `challenge.stageMilestones` in `client/src/meta/balance.json`) instead of waves 5, 10, 15 and 20, which a
  stage never reaches. Each pays what its open-field twin pays, so the day's total is unchanged: 500 copper, 7 jade.
- **What the player sees**: the rules line names the stage ("Stage 2-5: 4 yards and a boss hall, 17 waves"), a board's head the
  stage and its map, the results the yard he fell in, or the clear time. A friend's weekly link dares with
  the clear time once there is one, with the wave before that. The replay viewer names the yard beside the
  wave; a jump to the next wave goes over the walk between two yards (`replayWatch.ts`).
- **The weekly's loadouts**: ten of its own (`STAGE_WEEKLIES` in `server/src/challengeWire.ts`), one a week in
  this order and then from the top; the open field keeps its rotation (`rotationLoadout`), and a week picked by
  hand in `weeklies.ts` overrides both. The open field's loadouts do not carry over: of the ten weeks its
  rotation had next, the skilled bot without gear won none of 8 runs in six. The ten were picked from bot
  runs on stage 5 of each chapter on 2026-12-27, before the set waves of [yard-map-waves.md](yard-map-waves.md)
  came to maps 1, 2 and 4, which eight of them play on. Measured again with those on 2026-12-29: no gear, no
  mutator, the same 24 seeds (50000 to 50023) for every loadout, wins of 24 in portrait / landscape. `human` is
  the skilled bot with a person's limits; the last column names seeds both bots won on both screens:

  | | Chapter | Relic, monk | Sutra left out | Skilled | Human | Seeds that can be won |
  | --- | --- | --- | --- | --- | --- | --- |
  | 1 | 1 | fish, fat | halo | 18 / 18 | 13 / 13 | 50000, 50001, 50002 and seven more |
  | 2 | 2 | fish, kicker | lotus | 12 / 7 | 8 / 3 | 50007, 50012, 50018 |
  | 3 | 1 | beads, novice | halo | 13 / 13 | 9 / 10 | 50000, 50010, 50011 and three more |
  | 4 | 3 | staff, kicker | lotus | 9 / 6 | 6 / 8 | 50007, 50011, 50017, 50018 |
  | 5 | 1 | ball, fat | lotus | 7 / 11 | 4 / 12 | none on both screens |
  | 6 | 2 | bowl, kicker | lotus | 10 / 8 | 5 / 4 | 50018 |
  | 7 | 2 | staff, kicker | lotus | 10 / 8 | 6 / 4 | 50005, 50007, 50018 |
  | 8 | 1 | staff, novice | halo | 16 / 14 | 14 / 12 | 50000, 50001, 50005 and four more |
  | 9 | 3 | bowl, kicker | lotus | 9 / 7 | 3 / 6 | 50017, 50018 |
  | 10 | 4 | staff, kicker | lotus | 10 / 7 | 4 / 2 | 50007, 50018 |

  Chapter 5 is not in it (2 wins in 140 runs), nor the novice with the ball, who dies in the first waves.
- **The rule** the ten were picked by: the skilled bot wins at least a quarter of its runs on each screen. The seventh was
  chapter 4, staff, fat monk, without the lotus, and won 1 and 2 of 24; it was replaced on 2026-12-29. On 96 seeds (50000 to
  50095), wins in portrait / landscape, where a quarter is 24:

  | Instead of it | Skilled | Human | Seeds both bots won on both screens |
  | --- | --- | --- | --- |
  | chapter 2, beads, kicker, without the lotus | 38 / **15** | 9 / 7 | 50007, 50018, 50060 |
  | **chapter 2, staff, kicker, without the lotus** (taken) | 38 / 24 | 15 / 9 | 50005, 50007, 50018, 50045, 50064 |

  The staff stands exactly on the line, and is now in three rows with that monk (chapters 2, 3 and 4). The other nine rows
  were measured on the 24 seeds alone; 2, 4, 9 and 10 won 6 or 7 of 24 in landscape, so 96 seeds could put one under it. The
  fat monk wins 0 to 3 of 48 in chapters 2 and 4 with any relic he was tried with, the novice 0 or 1. The best of
  chapter 4 is the fish with the kicker, 8 / 4 of 24.
- **The weekly's seeds**: everyone plays the week's one seed, so it must be one that can be won: the skilled or the human
  bot wins it on both screens. Of the 20 weeks from 2026-12-28 (2026-53 to 2027-19) eight do on their own seed. The other
  twelve have a seed in `STAGE_SEEDS`, beside `STAGE_WEEKLIES`: 2027-01, -02, -04, -05, -06, -10, -12, -14, -15, -17, -18 and -19
  (on their own seeds neither bot won seven of them at all, and -02, -06, -10, -18 and -19 on one screen only). Both bots win the
  new seeds on both screens, but for 2027-15, which the human bot wins in portrait only. The open field and the weeks
  picked by hand in `weeklies.ts` never read the list.
- **To check further weeks**, from the first one not covered: `node build/stageWeeks.mjs weeks=20 from=2027-05-17 find`. It plays
  each week's own record and prints the line to add for a week that needs a seed. Run it for all weeks from the
  release day again when a loadout or anything the stages play by has changed (`from=` that Monday): a seed holds for one
  loadout and one set of rules. The bots play without gear, as the weekly does.
- **To settle before it is turned on**: how hard the daily is with little gear,
  above all with `glass`: a bot in almost no gear died in the first wave of stage 2-2 on 3 of 6 seeds (2 of 6
  without a mutator).

### The weekly loadout

Fairness and learning both need every player to have the same options, so the weekly
challenge fixes the whole run config, not just the gear:

- `bonus` all zero: no gear, no training (`?bare` already plays this way).
- Relic and monk set by the challenge ("this week: alms bowl, fat monk"), whether the player
  has unlocked them or not; trying a locked relic here is also a preview of what is coming.
- Sutras: a fixed set from the challenge, so the card pool is the same for everyone and a pick
  in a replay is a pick the viewer could make.
- Chapter: any of 1–5, whatever the player has cleared (it opens after chapter 1). Hard mode
  only as a later variant.

### Challenge a friend (weekly links)

Because the weekly is the same fair loadout for everyone, a player's week best is a target a
friend can take on with no gear or progress of their own. A weekly run's results offer
"Challenge a friend" beside Continue: it copies a line with a link that carries a short code,
`<week id>.<waves>[.<tenths>]` (`meta/invite.ts`), and the copy is counted as `share` with
`to: 'link'`. Only hosts that can name their own page make links (`Platform.inviteLink`):
the web build as `?w=<code>` (h.gamestao.com and /new/; a release reads it on purpose, so it is
not a dev switch) and the corgi's Playgama catalog page as `?payload=<code>` (the sandbox is
offline and has no weekly). CrazyGames, GameDistribution, iOS and WeChat have no button.

A friend opened by such a link is tagged `invite` on `session`. The link for this week opens
the weekly before chapter 1 is cleared, as soon as the first run (the tutorial) is over, and the
lobby opens the weekly tab once by itself, its best line naming the friend's waves to beat (and
both once the player has a run). A link for another week is ignored.

### Challenge records and engine versions

The server owns the challenge list (`GET /v1/challenge`): id (`d20261019`, `w2026-43`), kind,
start and end, seed, chapter or "furthest", mutator, the weekly loadout, and the engine version
it runs on. The client builds its `RunConfig` from that record alone.

A replay only plays back on the `ENGINE_VERSION` it was recorded with (engine/replay.ts), and
that number moves often. So:

- **Boards are keyed by challenge and engine version.** A client asks for, and sends to, the
  board of its own version.
- **Engine changes ship on Mondays** by convention, with the new weekly challenge, so a week
  normally has one board. An urgent mid-week engine fix starts a second board for the rest of
  the week; both pay out, each by its own ranks.
- Hosts that lag (Playgama uploads and iOS hot updates go out by hand; WeChat review, once it
  ships) play on the board of the version they have. A client whose version has no board this week shows the challenge as "update to
  play" rather than a broken run.
- Published replays are listed only to clients of the same version. Last week's top 3 stay
  watchable while the engine is unchanged.

### Submitting and verifying a run

A challenge run sends its `RunEntry` together with its replay (`ReplayWire`, the same format
as problem reports). The server today checks runs for plausibility only (`server/src/rules.ts`
`checkRun`); challenge runs are re-simulated:

- The server takes `@hk/engine` as a dependency (it is pure TypeScript with no imports outside
  itself) and steps the replay to its end in a worker, off the request path. The run's final
  `hashState` and outcome must match what the client sent; then it enters the board. A
  mismatch is refused (no ban: it may be a determinism bug) and logged for the operator, as a
  problem report with the replay.
- Only runs that would rank in a board's top 100 are re-simulated (about 23 000 ticks for a
  weekly run); the rest keep the plausibility check and show no replay.
- Re-simulation also produces the **pick timeline** that the board shows: for each level-up and
  shrine, the tick, the wave, the three cards offered and the one taken, and each evolution.
- Before launch: check the golden hash in Safari (JavaScriptCore) and WeChat on iOS
  (engine/README.md lists that as untested). A runtime that diverges would see every good run
  refused.

### Watching a replay and the pick timeline

- The weekly board's top 3 rows have a Watch button. The replay downloads on demand
  (measure the size of a full 50-wave run; gzip on the wire; `LIMITS.replayNumbers` is the cap).
- The replay screen reuses the run view, fed by `ReplayInputSource` instead of the player:
  play, pause, 1x / 2x / 4x, and jump to a wave (stepping the engine without drawing). No HUD
  buttons that do nothing; the hero's stick is drawn so the viewer sees how they moved.
- Under the board (and under the replay), the **pick timeline**: one row of card icons in
  order, tapping one jumps the replay there. This is often what a player wants to learn, and it
  needs no replay download.

### Rewards

Numbers are *tune* values and live in `balance.json` under `challenge`, like everything else.

- **Daily milestones** on the counted run: waves 5, 10, 15 and 20 (the mid-boss down) each pay
  copper and a little jade; together about one normal full-clear's copper of that chapter, so
  the challenge sits beside farming instead of replacing it. A rewarded ad doubles the copper,
  as on a normal results screen.
- **Weekly participation**: one finished run pays jade.
- **Weekly rank tiers**, settled once the week is over and claimed at the next launch: top
  50 %, top 10 %, top 3. Jade, plus a cosmetic mark next to the name on the boards for the
  next week (top 3: gold, with their replay). No stat items: a reward that adds power would
  leak into a competition built on everyone having none.
- Rewards are written to the local save like any other. The server only answers the rank;
  someone who forges it cheats only themselves, as with the clock.
- Achievements for a first daily or a weekly top 10 % can follow later (the daily streak ones,
  3 / 7 / 14 days, are built: "Retention").

### Platforms

The weekly needs the server and is hidden where the game plays offline (Playgama's sandbox,
development without `?api`) and while the backend does not answer. The daily does not: offline
the device makes the day's daily up itself (`ui/challenge/challengeFlow.ts` `localDaily`), with the seed
the server would use (`dailySeed` of the UTC date, `@hk/protocol`), so the run is the same one.
It keeps a personal best instead of a board, pays its milestones and the streak once per day like
the online one, and the results say the board needs a connection. When the server answers, its
record wins.
WeChat stays offline for now (no ICP-filed domain for its request whitelist, docs/cloud-save.md):
it plays the device's daily and has no weekly. Once it reaches the server, its review may lag a
version behind, which the version-keyed boards absorb.
The corgi's Playgama catalog build also posts each ranked weekly run to its own catalog board,
`weekly`. The catalog has no boards of its own, so this one runs on Bridge SaaS: the build's
Bridge config names the board, with the app id as its public token (`client/vite.playgama.config.js`).
Bridge then reports `in_game`. A Playgama board never empties, so the week goes into the score
above the run, then a clear, the waves and fewer seconds (`platform/playgama/bridgeBoards.ts`). A
later week ranks above every earlier one, and only a score better than the session's best is sent. Our own server's boards stay the ones the game shows.

### As built

- **Server** (all but the cross-runtime check): challenge records (`GET /v1/challenge`,
   the daily from the UTC date, the weekly from `server/src/weeklies.ts` with a rotation as the
   fallback, one for the open field and one for the stages), boards keyed by challenge, engine version
   and chapter, run plus replay intake (a weekly keeps each install's best: `lower` for a run no better), the re-simulation queue with
   the pick timeline, the top 3 verified weekly runs with their replays
   (`GET /v1/challenge/boards/<board>/replays/<tag>`), and last week's tiers as a `mark` on
   every board's rows (`server/src/marks.ts`). There is no settlement job: once a week is closed
   and its runs re-simulated, its board is final and a client asks for its own row. Still to
   do: the golden hash in Safari (JavaScriptCore) and WeChat on iOS (engine/README.md).
- **Daily, client**: the challenge tile beside PLAY from player level 2
   (`ui/challenge/challengePanel.ts`), the run from the record with the player's loadout and no revives
   (`meta/challenge.ts`), the counted run sent with its replay (`ui/challenge/challengeFlow.ts`), milestones
   on its results with "next challenge in Xh" (`ui/results/ChallengeResultsScreen.ts`), the board as
   "top N %". The milestones count the waves cleared (5/10/15/20). A challenge run is never kept for the next
   launch, so closing the game mid-run leaves the day open; `run_start` and `run_end` carry
   `challenge` (the id). `?challenge` shows a daily made up on the device when offline.
- **Engine** (since `ENGINE_VERSION` 39): a run whose last wave is a mid-boss wave (the
   daily's 20) ends as a win once that mid-boss falls (`isMidBoss(wave, last)` in
   `engine/systems/waves.ts`; the story's last line is the mid-boss's), and the mutators above.
   The HUD counts the run's own waves ("Wave 3/20").
- **Weekly, client**: a Weekly tab in the challenge panel (the tile
   shows the weekly when there is no daily) once chapter 1 is cleared (`ui/challenge/weeklyPage.ts`): the
   week's relic, monk and sutras, owned or not, no gear, training or revives
   (`meta/weekly.ts` `weeklySetup`), unlimited attempts with the week's best kept in the save
   (per board: after an update mid-week the new engine's board starts the week over, since the
   old board's best is not seen there). Every run is sent and the server keeps the install's
   best: the save's best is no gate, since it may be one the server never got (history.md
   "Challenges"). Its results show a new best or the best that stands,
   and the rank. The board shows 12 rows; the top 3 have Watch and a tap shows their pick
   timeline under it, a tap on a pick watches from there (`ui/challenge/weeklyBoard.ts`). The replay
   screen (`ui/challenge/replayWatch.ts`) plays the run view in a watch mode: play and pause, 1x/2x/4x,
   a wave back or on, and the pick timeline, where a tap seeks (`ui/challenge/replaySeek.ts`: a bare
   engine stepped a slice a frame). Only clients of the record's engine version play or watch;
   others see "update". A closed week is claimed at the next launch (a card over the lobby):
   participation 10 jade, then +10 / +30 / +80 for the top 50 % / 10 % / 3 (`balance.json`
   `challenge.weekly`), and the tier shows as a medal beside the name on the next week's boards.
   A full 50-wave replay is about 110 KB of JSON, about 30 KB gzipped. `?challenge` also makes
   up a weekly offline; `?challenge=settle` treats the saved weeks as closed (offline: rank 2
   of 10) to see the claim.
- **Measured** (docs/retention.md) by the `challenge_start` / `challenge_end` events, and D1 / D7
   of installs that played a challenge on day 0 against those that did not.
