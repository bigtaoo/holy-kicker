# Holy Kicker — game design

The game as it is designed and built now. Numbers marked *(tune)* are starting values for
balancing, not commitments. Bot runs, playtests and data readings are in
[playtests.md](playtests.md); how things got this way, in [history.md](history.md).
The economy, retention and live ops, and platforms have their own documents since 2026-12-10
([economy.md](economy.md), [live-ops.md](live-ops.md), [platforms.md](platforms.md); "Moved to
their own documents" below).

## Pillars

- **Every session pays, however short.** A 3-minute death still yields copper and a chance at
  gear; a long session yields visibly more. Merge costs stay as below until feedback says
  progress feels too slow, then they come down.
- One run is one chapter: 50 waves of at least 15 s, so about 13 minutes of game time with the
  boss (from chapter 3 a wave may wait for kills, up to 22.5 s); one thumb, portrait on phones.
- Meta progression is a **mix**: a shallow stat line decides *how far* you get, a content line
  decides *how you play*. A skilled player can beat a chapter or two above their gear.
- **Ships on the web** (h.gamestao.com), **Playgama** and **iOS** (platforms.md "Platforms, saves and
  server"). **No IAP** on the web: ads only. iOS has AdMob ads plus one purchase, the ad-free
  card (`docs/ios.md`). **No stamina** anywhere. No gacha.
- **Localized from day one** (see Localization).
- First version is single-player only.

## Flow

```
launch → load → silent sign-in → [first launch] chapter 1 → results → lobby
                                  [afterwards]  lobby → play → run → results → lobby
```

- **Sign-in has no screen.** The web build and iOS keep a silent cloud save on our server
  (docs/cloud-save.md); Playgama saves through Bridge storage. The kept CrazyGames build uses the
  SDK account and data module (guests save locally and carry over on sign-in). WeChat (shelved):
  a local save, offline (no server and no `wx.login` id until the backend has an ICP-filed
  domain, docs/cloud-save.md); `wx.login` openid and its cloud save are planned.
- **First launch skips the lobby.** The tutorial lives in chapter 1's first waves (only the
  move joystick is prompted; everything else is automatic). The lobby appears after the first
  run ends. In any run, a hero who stands still four seconds with a whole level's gems lying
  near him gets the same line low on the screen telling him to walk over them, with the way to
  the most of them shown as the move hint shows moving (that way's arrow key or two pressed
  again and again on a desktop, a finger dragging that way on a touch screen), until he moves
  at all; then it keeps quiet 25 seconds, at most three times a run
  (`client/src/ui/hud/gatherNudge.ts`). A player who leaves the level-up cards untouched five
  seconds sees a hand tapping the card the bot would pick (its scores without the dice, the
  lower level on a tie), and on a desktop the focus moves there; any tap, pointer move or key
  hides it for that offer. It never picks for them and has no text (`client/src/ui/cards/cardNudge.ts`,
  `engine/bot/bot.ts` `suggestCard`).
- **Moving needs no discovery on a desktop.** Touch screens drag anywhere (a floating stick).
  On a desktop the hero also follows a hovering mouse, no button held: he walks toward the
  pointer, slowly near him and at full speed about two hero heights out, and stops when it rests
  on him (a 50-unit dead zone), leaves the canvas or the window loses the focus. WASD/arrows and
  the mouse drag win; after them hover waits for the mouse to move again, so a keyboard player
  who lets go stands still. Mouse pointers only, off in the iOS app; it only feeds the move
  command, the engine never knows (`client/src/game/hoverSteer.ts`). Desktop players who never
  moved the hero were most of the first-minute leavers (playtests.md "Data readings"). The
  desktop move hint shows the arrow keys with "or just move the mouse" under them. A desktop first
  run (or one back from a revive's ad) stands still while a portal's iframe keeps the keys, under
  "Move the mouse to walk" with "Click the game to use the keys" under it: the hint leads with what
  works already; a click or a mouse moving over the game lets it go
  (the iframe sees the mouse before it has the focus), and the hint turns to the arrow keys once they
  reach the game. The kick's hint does the same: a click kicks, so it asks for one while Space
  cannot reach the game. Until 2026-12-21 only the focus let it go, so the mouse the hint offered did
  nothing: 7 of 28 Playgama players who loaded on 12-15..16 never had the focus and left there.
- **Lobby features unlock gradually:**

| Unlocks at | Feature |
|---|---|
| End of first run | Play, Gear (first run always drops one item), Shop, Training (talents), Patrol (idle income) |
| Player level 2 | Daily challenge |
| Chapter 1 cleared | Staff (second relic), weekly challenge, Arena |
| Chapter 2 cleared | Codex, Lion's Roar sutra |
| Chapter 3 / 7 / 15 cleared | Wooden fish / prayer beads / alms bowl |
| Chapter 5 / 10 cleared | The novice / the fat monk can be bought (300 / 500 jade) |
| Chapter 11 cleared; wave 25 in a chapter; 10 runs | The other sutras (Halo Beam, Lotus Steps, Focus) |

  The whole schedule, star blessings and gear tiers included: `docs/unlocks.md`.

  All five tabs are in the bar from the first lobby; a locked one is a grey silhouette with a
  padlock, and a tap says when it opens ("Unlocks after chapter 2", `tabLock`). While the Codex is
  locked nothing announces "New in the Codex" (`settleRun` leaves `newCodex` empty); the entries
  are kept and the tab opens with its new-dot.
- **The results stay short until a chapter is cleared** (`Reward.newcomer`: the save had no chapter
  cleared before the run, so the first clear of chapter 1 is the last such card). The card shows
  the title, the waves, the stars, the copper and the drops row (the welcome gift's gear joins it),
  at most one unlock (a new relic, else a monk, gear tier or blessing; a new sutra's spell gets no
  card, its level-up card says New) and the chapter opened, over the two buttons. Left out: the
  next-star hint, the time and the best and leaderboard badges, the Codex, grit, hard-mode, chest
  and gift lines (the chests wait on the lobby's chapter card; tomorrow's gift is on the Play tab's
  gift button, its calendar, and the hint arrow when it is ready). Afterwards the results tell all.
- **The way back in** (2026-11-18, `ui/results/ResultsScreen.ts`, `ui/results/resultsNext.ts`). A chapter run
  that was not a first clear, with copper for a training node or a merge (`meta/waiting.ts`
  `lossStep`), leads with "Power up & play again": one tap trains every node it can afford (or
  merges all), sends the `buy` events with `from: 'results'` and starts the same chapter
  (`takeStep`). Beside the ad offer under it, the lobby button reads Lobby, not "Collect N
  rewards in the lobby", so the pair keeps its font size. After a loss, while today's daily
  challenge is open, a jade line offers it as a shorter run ("Want a shorter run? Today's challenge:
  about N min", Play it) that starts it from the results. Once today's daily is played, the results (a chapter's
  and the daily's own) close with one line on tomorrow: the streak day it makes, the welcome
  gift waiting then, the patrol full (`meta/tomorrow.ts`). A run left mid-way is offered on the
  next launch (`meta/resume.ts`, `ui/results/ResumeScreen.ts`); that predates this. In landscape
  (U4, 2026-12-07) the chapter opened, the next boss in its moon gate, stands at the foot of the
  run's column under the stars, so the two columns weigh about the same; it still comes in last.
  A landscape chapter result (A2, 2026-12-11) gives its left half to a stage: the monk in a temple
  courtyard under the moon, framed by lacquer posts, idle with a kick every few seconds after a win
  and held in his hurt pose after a loss, with the header over him; the rewards, or on Build the
  build list, fill the right column (`ui/results/resultsPose.ts`). Where they would overflow a
  16:9 frame (a lost run's goal card, training tip, rewards and grit), the last of them stand under
  the courtyard instead, revealed after the right column, so the panel keeps its full size and no
  label shrinks under the minimum (`poseSplit` in `ui/results/resultsLayout.ts`).

## Chapters (the run)

A chapter is one map with 50 waves of about 15 s each (from chapter 3 a normal-mode wave also
waits for kills, "Pace from chapter 3" below). Dying restarts the chapter; the best wave reached
is recorded.

| Wave | Content |
|---|---|
| 1–9 | Regular hordes, ramping up |
| 5, then every 10th (15, 25, …) | **Shrine**: pick one — heal, an extra skill, or an Offering (more copper if he lives to the next shrine or the end) |
| Every 5th but the boss waves (5 / 10 / 15 / 25 / 30 / 40 / 45) | **Elite wave**: 1–3 elites that force movement |
| 20 and 35 | Mid-boss (from chapter 2 the previous map's boss, empowered; from chapter 6 mostly a night boss, docs/enemies.md "Night bosses") |
| 50 | **Chapter boss** (chapter 1: the fallen abbot) |

- In-run levelling: XP orbs, pick 1 of 3 on level-up (relic upgrade / spell / passive).
  Specific spell + passive pairs **evolve**. A hand can be rerolled, a card banned for the run or
  the hand skipped for a little health, a few times a run (engine 59, docs/content.md "Card
  actions"; not on a first run or a shrine). The pause panel's Build tab and the results show
  each spell's share of the damage and its kills (docs/content.md "Build tally"), so a player
  sees which picks carried the run; the Holy Kick's row draws the ball in its ring of charge beads, as on the HUD.
- Winning: the sim stops on the tick the chapter boss goes down, but the view keeps its clock
  for the monk's closing line before the results. The boss shudders, sinks and fades
  (`game/bossFall.ts`, 1.3 s, on the view clock; mid-bosses fall the same way), and whatever
  is still standing drops as corpses with it, so the win never looks like a frozen screen.
- Death: one rewarded-ad revive per run; otherwise results are paid by the wave reached.
  The death panel asks the host for an ad at most 2 s (`DOWN_AD_WAIT_MS`, `ui/shell/run/runWatch.ts`),
  showing a spinner on the revive button meanwhile; no answer in time goes straight to the results.
- **Progress chests** at waves 10/20/30/40/50 of each chapter, claimable once each, so a
  failed push still pays. The short first run (20 waves, `firstRun.waves`) pays the first one on
  wave 5 instead (`firstRun.chestWave`, progress.ts `chestWaves`) and the second on wave 20. A run only unlocks them; the player opens them on the lobby's chapter
  card (a lit chest with a dot), which keeps the results short and gives the lobby a first tap.
  A daily or weekly challenge run is not the chapter: it shows no chest goal or chest banner,
  no last-fall mark and no record cheer (`runFlow.ts` gives its `RunWatch` no `past`).
- Clearing a chapter unlocks the next. Three stars on a chapter open its hard mode ("Stars").
- **Twenty chapters over the five maps** (engine `chapters.ts`): chapter c plays map
  ((c−1) % 5) + 1, five chapters to an act, so a new act costs no new art. The climb from one
  chapter to the next is flatter than the old five-chapter one (`LADDER`; the journey bot's
  numbers: playtests.md "Twenty chapters").

### Acts

Every round of the five maps is an act (engine `acts.ts`, `ACTS`); each act from the second
keeps the earlier acts' rules and adds one, so the same art plays differently. Hard mode plays
the same rules.

- **Act 2 (chapters 6–10), night**: the view darkens and cools the ground (client only,
  `game/actLook.ts`), a little more each act. On a map whose ground is darker than the theme's
  night target (map 1's light when the nights were tuned) the night is weakened so that ground
  comes out as light as the target's in the same act (each theme's ground light:
  `python tools/ground_light.py`). Without that the street under the act 4 night was near black.
  The corgi's map 1 was lightened later (81 → 133) for a brighter first look; its target stays 81. The next map's newcomers join the horde `ACTS.mixDelay` waves after their own start, and the
  map's elite comes as a pair, each at full health (the ladder carries the cost). Each map
  also gets a mechanic of its own (content.md "Map mechanics"): the incense altar, marsh gas,
  ice pillars, the ghost soldiers' march, ghost-fire vents.
- **Act 3 (11–15), affixes** (`AFFIX`, `systems/affixes.ts`): elites carry one, bosses and
  mid-bosses two, drawn as they arrive: **shield** (blocks whole hits, 3, one back every 2 s),
  **haste** (cooldowns 1.5× and a wolf-leader howl every 5 s), **split** (bone crawlers at every
  quarter of health lost) and **explode** (a bullet ring and a marked circle at every quarter).
  Each shows a code-drawn sticker badge: over an elite's head, beside the boss bar for a boss.
  With the run variety (engine 67, below) elites roll affixes earlier and from three more.
- **Act 4 (16–20), boss rush**: the last wave brings the next map's boss at half health (the
  abbot instead of the Inner Demon), then the map's own, each 1.5 s after the one before falls;
  chapter 20 brings all five, the Inner Demon last.
- **Night bosses** (engine 61, docs/enemies.md "Night bosses"): four bosses of their own (the bell,
  the softshell, the snow ogre, the puppeteer) take most of acts 2–4's mid-boss waves, so every act
  from 2 meets new faces. Each has one attack to read and an opening after it.
- **The story moves with them**: an opening line per act and the act's own mid-boss and boss
  lines (`story.a{act}.*`, docs/content.md "Story").
- **Run variety** (engine 67, docs/run-variety.md): a chapter run past the first, not a challenge, the
  trial or the arena, meets wayside sites on waves 23 and 38 (a merchant selling for the run's
  copper, a blood altar trading health for a pick, a trial bell), from chapter 2 a curse stele on waves
  12 and 32 (a harder run for more copper), and elites with an affix from chapter 3, three more of them
  (frost, mending, blink). The boss comes first: no site on an elite or boss wave, the bell's trial held
  while a boss stands.

### Stars

A cleared chapter shows up to three stars on the lobby's card (the best run's), the results
show the run's own and what the next one asks:

| Stars | The run |
|---|---|
| 1 | cleared the chapter |
| 2 | cleared it without a revive |
| 3 | and the hero's health never under `BALANCE.stars.lowest` (50%) of the maximum |

The engine keeps the lowest health (`Player.lowest`, percent); the client counts the stars
(progress.ts `runStars`) and keeps the best per chapter and mode (`stars`, `hardStars`).
Three stars on normal chapter n open hard chapter n. On a normal chapter run a thin gold rim
frames the hero's health bar while the third star is still in reach; it fades out once the lowest
health went under the threshold and stays gone for the run, even when he heals back
(game/starMark.ts; hard mode and challenges have none). The bar itself has no marks: its fill
steps through four colour bands by share of the max health, green from 75 %, yellow-green from
50 %, amber from 25 % and a gently pulsing red below (game/healthBand.ts).

### Clear time

Chapter boards rank clears by simulated time to a tenth (pauses, ads and level-up cards do not
count; fast-forward does not change it: the HUD's toggle plays the run at 1.5x and every run,
resumed ones too, starts at normal speed), and from chapter 3 a wave waits for its kills, so the
time measures the build. A won run's results show it as m:ss.t against the chapter's best in
that mode: a gold "new best, X s faster" or the best that stands (`ui/hud/clearTime.ts`). The save
keeps the best per chapter and mode (`times`, `hardTimes`, `meta/clearTimes.ts`; a merge keeps
the faster), recorded only by a run that counts for the board (all waves, no dev switches).
In the run, a dim clock ("1:49 / best 3:58") sits under the wave counter (`ui/hud/hudColumn.ts`),
only on a chapter already cleared in this mode and in challenges (time alone): a first attempt
is about surviving, and a running clock there would read as an exam.

### Difficulty

Chapter 1's targets, checked with the balance bots (`npm run balance`, engine/README.md),
without revives and without meta upgrades (the runs: playtests.md "Difficulty"):

| Player | Target |
|---|---|
| Skilled (dodges at once) | wins almost always, real danger only at the boss |
| Casual (reacts in 0.4 s) | about half win; deaths spread over waves 25–50 |
| Standing still | falls at the mid-boss |
| Elites / mid-boss / boss | 15–40 s / 30–60 s / 40–80 s |
| Level at the end | about 30 |

- If a run is too easy, raise the late mob health or contact damage rather than weaken the
  evolutions, which are the run's power spike.
- Mob health grows with the wave, faster late (a chaser's: 10 on wave 1, 66 on wave 25, 228 on
  wave 50, times the chapter's `LADDER` percent; `HORDE` in engine/mobs.ts), so a
  finished build still meets a threat; contact damage grows 3 per 10 waves (`HURT.mobPerTenWaves`).
- The relic aims at the boss, then the elite, before any mob: the elite is the relic's job.
- The first ~10 waves rarely hurt: they are the tutorial. Later chapters scale from here, and
  meta upgrades and revives make the target easier, so a first clear of chapter 1 is a few
  tries for a new player.
- Relics, spells, passives, shrines, enemies and chapter themes: see [content.md](content.md).

### Pace from chapter 3

A hero who circles the horde keeps his path clear, and once mob health outgrows his damage
his kills, levels and spells stall while the waves run on by the clock (history.md "Pace from
chapter 3"). Two rules, from chapter 3 on only (chapters 1 and 2 are the tutorial and keep the
plain clock):

- **Kill-gated waves** (normal mode only; hard mode keeps the fixed 15 s): a wave lasts until
  half its horde has been felled (`PACE.gatePercent`; the swarm kinds and the summoned do not
  count), at least 15 s and at most 22.5 s (`gateTicks`). A strong build sees no change; one
  that falls behind gets up to half a wave more of the same mobs, so its XP catches up.
- **Outrun mobs come back ahead** (`PACE.lag*`, also in hard mode): a mob kept off every
  hero's screen for 3 s that got no nearer in that time comes back on the ring ahead of the
  hero, like one left too far behind, at most one a second. Circling the pile no longer keeps
  the path clear. One at a time on purpose: moving them all at once walled every play style in
  (playtests.md "Pace from chapter 3").
- **Hurt by chapter** (`LADDER.hurt`) is set so the mobs coming back ahead do not make the
  chapters harder for a player who fights.

The bots' before and after, and the time it costs: playtests.md "Pace from chapter 3".

### Running is not a plan

From act 3 the late mobs (enemies.md "Late mobs") answer the long circle: the mask dancer
strikes where a running hero will be, the trail serpent crosses his way and leaves a trail, the
fuse ghost lights behind him and dashes after him. They watch only a hero who keeps running
(60 % of his top speed, eased over about a second, for 2–3 s), so a hero who fights where he
stands, steps aside and stops meets them as plain mobs, and the fuse ghost next to him is a bomb
for the horde. The longer the run goes on, the more of them come (one more of each kind every
20 s, up to three) and the harder they hit (a quarter more every 20 s, without end), so a run
that never stops ends. Every warning is long enough to step out of; the cost of running is that
you have to stop running.

- What it must not do: change the chapters for a player who fights (the casual and skilled
  bots' wins), or chapters 1–5 at all.
- The bots' before and after: playtests.md "Late mobs and map mechanics".
### Hard mode

Advanced play beside the climb: each chapter has a hard mode of its own, open once the normal
chapter is cleared with three stars.

- **Opens per chapter**: the results of the three-star run say so. From the first clear a
  Normal / Hard switch sits above the chapter card; it follows the chapter the card shows, and
  a hard mode still locked shows a lock and says how to open it.
- **The same chapters, tougher** (engine `HARD`, `RunConfig.hard`): mob health and every
  hurt take hard mode's own percents by chapter (ramped in over the run like the normal ones),
  elites and bosses have 1.3× their chapter's health; in all, the chapter's `LADDER` percents times `HARD` (mob health 250 %, hurt 122 %, elites and bosses 130 %), and every elite wave brings one elite more.
- **Its own progress**: best waves, stars and progress chests are kept apart from the normal
  chapters (`hardBest`, `hardStars`, `hardChests` in the save; a best of 50 waves is a clear).
- **Better pay**: hard chapter n counts as stage n + `BALANCE.hardStage` (6, progress.ts
  `stage`), so its copper, chests and gear drops are those of the normal chapter six on (the
  `dropTiers` rows stop at 20), and so do patrol and the shop once a hard chapter is cleared.
- **Grit** gathers on the first uncleared normal chapter only; hard mode is never the frontier.
- Relics and sutras come from the normal chapters only.

### Combat feedback (view only)

The opening should feel lively and every blow should read; the late game, with hundreds of
mobs, must stay clear. So the screen's total effect noise is held roughly level: the fewer
blows land, the bigger each one is drawn. None of this touches the engine.

- **Heat** (`client/src/game/fxHeat.ts`): 0 in a quiet opening, 1 in a crowded late chapter,
  measured from hits per second (8 → 60) and mobs on screen (50 → 110); it rises in about a
  second and cools over about four. `hitFeedback.ts` measures it and hands it to every effect.
- **Cold**: big hit sparks sprayed along the blow, a short hit-stop on the struck mob, a small
  camera punch, the ball's gold trail and kick crescent, wider staff and fish swings, bead and
  bowl streaks, dust at the hero's feet, damage numbers 1.15× their size.
- **Hot**: all of that shrinks or goes. Plain damage numbers fade out from heat 0.3 and are not
  shown at all from 0.6; **crits and elite and boss numbers always show in full.** Kills close
  together in place and time share one pop, and kills far from the hero pop smaller.
- **Tiers** (`fx.ts` `FX_TIER`): must (hurt, elite, boss, warnings) ignores the fill budget;
  the hero's own blow may use all of it, hit and kill garnish 75 %, ambient dust 35 %, so on a
  full screen the dust goes first and the hero's blow last.
- **Threats** (`threat.ts`): a mob touching the hero when he is hurt, or a water ghost rising
  beside him, skips the white hit flash and wears a red rim for 1.2 s, and the ghost's mark is
  drawn above the spell fields. For 0.5 s after each blow the effects and damage numbers within
  about 200 units of the hero fade by half, so the biters show through the densest spot on screen.
- Colours keep the art rule: hero effects warm (gold, saffron), enemy effects cold (teal, grey).
  Every new colour has a corgi variant (`CORGI_FX`). The particle atlas keeps a gutter between
  its cells, so a scaled-up glow never samples its neighbour's edge as a thin line.

### The first three minutes

A new player's first run aims its opening at a goal and two high points (docs/retention.md "The
first three minutes"): the opening horde in packs under a closer camera; a goal line counting
down to the wave-5 elite and the chest it pays, then to each next elite and the boss (a later run's line names its next chest,
"Chest after this wave" on the wave that pays it); the first hand-picked card (level 7, 2 cards)
setting off a blast in slow motion; the first elite's fall as a hit-stop. Later runs have none of it.

### Arena

A lobby mode of its own, the ground for co-op later. It opens with the first clear
(`balance.json` `arena.unlockCleared`): the switch over the Play tab's card gains a third
button, Arena, beside Normal and Hard, and while it is lit the card shows the arena (its best
wave and time, its Ranks, what it is, the copper a minute pays) and PLAY starts an arena run
(`client/src/meta/arena.ts`, `ui/lobby/arenaCard.ts`).

- **The field.** A walled square 3200 units across (about two phone screens either way),
  hero in the middle; nobody walks out (`engine/arena.ts` pulls every body back inside each
  step). The horde comes in only through eight gates, two on each wall, never on a ring around
  the hero, so two heroes far apart share one field. The walls and gate posts are drawn by
  `client/src/game/arenaWalls.ts` and `arenaView.ts`.
- **The run.** Chapter 1's horde, elites and mid-bosses, waves without end (`ARENA.waves` 999:
  the HUD reads "Arena · wave N"), the player's monk, relic and its form, sutras, technique, worn
  gear and its inscriptions, training and blessings (`meta/arena.ts`), normal
  mode, no grit or first-run bonus and no revive. It ends when the hero falls. It is never kept
  to resume.
- **Pay.** Copper only: `copperPerMinute` per minute survived (simulated time), up to
  `copperCap`, which the results' rewarded ad doubles. No chests, stars, chapter progress,
  grit or best waves; it counts as a run (tasks, ad pacing).
- **Best and board.** The best is further waves, then longer survived (`save.arenaBest`).
  The run goes on the board `arena` (`arena-corgi` for the corgi), scored wave·10⁶ + tenths
  (`server/src/boardWire.ts` `runScore`), re-simulated like chapter runs (`resim.ts`
  `arenaConfig`). Server stats keep arena runs off chapter 1's numbers (`waves` over
  `LIMITS.waves`).
- **Results.** `ui/results/ArenaResultsScreen.ts`: the wave reached, the time survived, a new best or
  the best that stands, the board's place, the copper with the double offer, Play again (the
  arena again) and Continue (the lobby).
- **With the yard stages live** (`stagesLive`, `client/src/meta/stagesLive.ts`) the same button, card, HUD and results
  play the **endless yard** instead: one yard with the yards' rules and waves without end
  (`engine/endless.ts`; rules and bot numbers in [yard.md](yard.md#the-endless-yard)). Pay, loadout and unlock stay the arena's.
  Its best is a field of its own (`save.endlessBest`) and so is its board (`endless`): a wave there is not a wave of the
  3200 field, so the old best and board stay as they are and are only no longer shown.

## Meta progression

### A. Stat line (kept shallow)

**Gear — 6 slots:**

| Slot | Role |
|---|---|
| **Relic** (main hand) | Decides the starting weapon and its evolution path — the key slot |
| Jade Pendant / 玉佩 | Attack |
| Bracers | Attack / crit |
| Robe | Health |
| Sash | Health / regen |
| Sandals | Move speed / pickup radius |

**Tiers** (8, `TIERS` in `meta/gear.ts`): Common, Fine, Refined, Treasured, Sacred, Celestial,
Divine, Supreme. Each tier raises the item's stats and adds a passive affix. Gear has no levels.

**As built** (`client/src/meta/gear.ts`, numbers in `balance.json` "gear"): one item per slot,
and every relic is an item of the relic slot. The relic chosen in the lobby is the one worn; a
relic unlocked by a chapter clear comes as one Common copy, and relic copies drop like any other
item, so a main relic can be merged up. Items stack as counts per tier and the best tier owned is
worn: there is nothing to equip by hand. Affixes are fixed per slot and tier (no random rolls).
A run drops one item per 10 waves cleared and a chance at one for the rest (the first run always
one); the slot is even, the tier comes from the chapter's weights (`dropTiers`, a row per chapter:
chapter 1 69 % Common and 31 % Fine, chapter 5 mostly Fine; Treasured first drops in chapter 6,
Sacred in 9, Celestial in 13, Divine in 16, Supreme in 19; chapter 20 47 % Divine, 13 % Supreme). Gear's and training's stats reach the engine only as `RunConfig.bonus`
(engine stats, including the gear-only `attack`) summed in `meta/loadout.ts`; gear's inscription
sockets (below) reach it apart, as `RunConfig.inscriptions`.

**Inscriptions** (docs/mastery.md Part 3, `client/src/meta/inscriptions.ts`, engine
`inscriptions.ts`): each non-relic slot worn at Fine or better opens a socket (save
`inscriptions`, five entries in slot order pendant, bracers, robe, sash, sandals). An inscription
changes one spell or passive in a run that takes it and reaches the engine as
`RunConfig.inscriptions`. The ten are unlocks, not items: each act-1 chapter opens one on its first
clear and one on 3 stars (`balance.json` "inscriptions"). Seals sit on the paper doll's badges and
open the picker; the daily and the arena carry them, the weekly never.

**One upgrade operation — gear and copper only, no other materials:**

**Merge:** 5 items of the same name and tier + copper → 1 item of the next tier.

| Merge | Copper *(tune)* | Commons per item |
|---|---|---|
| Common → Fine | 200 | 5 |
| Fine → Refined | 1 000 | 25 |
| Refined → Treasured | 4 000 | 125 |
| Treasured → Sacred | 8 000 | 625 |
| Sacred → Celestial | 12 000 | 3 125 |
| Celestial → Divine | 16 000 | 15 625 |
| Divine → Supreme | 20 000 | 78 125 |

Drops are the supply, copper is the brake. Higher chapters drop higher tiers directly, so
nobody actually merges 78 125 commons; the column only shows how steep the curve is.

*Risk:* each of the 7 steps per slot is a big jump and the gaps between them are long.
If playtests feel flat, add star sub-steps inside a tier rather than going back to levels.

**Merge screen and effect:**

1. The merge panel shows 5 sockets around a centre; "Auto fill" picks matching items, players
   can also tap them in. The merge button shows the copper cost and greys out when short.
2. On merge the 5 items fly into the centre in turn, each landing with a small pop and a short
   camera shake.
3. The centre charges: a glow ring in the **target tier's colour** spins up, then a white flash.
4. Burst of tier-coloured sparks and rays; the new item drops in with a squash-and-stretch
   bounce inside a new tier frame.
5. A stat card slides up with old → new values counting up, and the new affix shown.
6. Tap skips to the result. "Merge all" runs every possible merge with a short version of the
   effect (steps 2–3 sped up), then shows one summary card.

Tier colours (UI only, `TIER_COLORS` in `ui/gear/gearText.ts`): Common grey, Fine green, Refined blue,
Treasured purple, Sacred gold, Celestial orange, Divine rose, Supreme cyan.
On the results and in a chest haul a Refined or finer tile stands on a halo of its colour,
with rays from Sacred on (`tileHalo` in `ui/motion/rewardFx.ts`). The effect reuses the
in-game particle pool (`fx.ts`) and shares no drawing with the world.

**Training (talents):** each player level unlocks one node on a single fixed line, bought with
copper. Plain stats only: health, attack, XP gain, copper gain, pickup radius, extra revive.
No random rolls.

**As built** (`client/src/meta/training.ts`, `balance.json` "training"): 100 nodes (from node 51,
`valueStep`, every node gives twice as much); node n opens at
player level n (`unlocks.trainLevel` 1) and costs 100 + 40 (n − 1) copper, except the first three
(`introCosts`: 50, 70, 90), so a first run that dies around wave 9 (90 copper) still buys one. The line repeats attack +2 %, health +3 %,
XP +2 %, copper +3 %, pickup range +5 %; nodes 12 and 30 give a free revive instead, offered on
the death panel before the rewarded-ad one.

Farming a chapter is meant to carry the next one; the 20 chapters' `LADDER` (engine
`chapters.ts`) is tuned against that gear with the journey bot (a casual player clears chapter 20
around day 60; the bots' gear check: playtests.md "Gear and training").

### B. Content line (the replay motivation)

- **Relics**, each a different way to play, unlocked by clearing chapters (staff 1, wooden fish 3,
  beads 7, bowl 15; `balance.json` `unlocks.relics`, the whole schedule in `docs/unlocks.md`):

| Relic | Play style |
|---|---|
| Cuju ball | Bounces between enemies (implemented) |
| Staff | Close sweep with knockback |
| Wooden fish | Sound pulse around the hero |
| Prayer beads | Beads orbiting the hero |
| Alms bowl | Thrown, returns, drags small mobs along |

- **Sutras:** each opens with its own sutra goal (`balance.json` `sutras`, `meta/unlocks.ts`
  `earnedSutras`; not the achievements) and adds a spell or passive to the in-run pick pool.
  New players see a small, readable pool; veterans get more combinations.
- **Codex** records discovered evolutions. Portrait shows a 3-column grid with the picked entry's
  detail under it; a landscape lobby shows a 4-column grid with the detail beside it, so every row fits.
- **Monks (characters)**: the kicker, the fat monk (tanky, slow, bounces the crowd off when hit)
  and the novice (fast, fragile, dodges on the run), the last two bought with jade
  (docs/content.md "Monks").

### C. Meta that changes how a run plays

Techniques, relic forms and inscriptions, so out-of-run rewards add choices and named reasons to
replay rather than only numbers: `docs/mastery.md` (approved 2026-12-06; Parts 1–4 built as
engine 58, live on the web, the Playgama sandbox and the monk's iOS app since 2026-12-07).
Techniques (Part 1) are built: the first run's results offer the two spells it raised highest as
the next run's opening spell, every evolved spell in the Codex opens as one (a sutra's spell once
its sutra is earned), and the lobby's badge
beside the monk picks it (docs/content.md "Build in a run").

### Engine boundary

All meta effects are packed once at run start into the engine's initial state:
`RunConfig` (`runSetupFor` in `client/src/ui/shell/run/runStart.ts`): the stat bonus, the relic and its form, the sutras, the technique and the inscriptions, with the chapter, the mode and the seed. The run never reads meta data, so determinism is
untouched.

## Moved to their own documents

- [economy.md](economy.md): "Economy" (with "Robe dyes", "Season trial", "Offering lamps") and
  "Ads and monetization".
- [live-ops.md](live-ops.md): "Retention" (with "Live ops") and "Challenges".
- [platforms.md](platforms.md): "Platforms, saves and server" (with "Kill switch", "Save contents").
- Enemies, late mobs and night bosses: [enemies.md](enemies.md); the Holy Kick: [kick.md](kick.md).
- Undecided stances: "Open questions" at the end of this document.

## Localization

- Every player-facing string comes from a string table keyed by id; no literal text in game
  code. Numbers and plurals go through one formatter.
- Languages: **English** (default), **Simplified Chinese**, and since 2026-10-06 German,
  French, Spanish, Italian, Portuguese (BR), Polish, Russian, Japanese and Korean; since
  2026-10-12 Vietnamese, Turkish, Thai and Indonesian, the untranslated countries that brought
  a quarter of the first installs on CrazyGames (`client/src/i18n/more.ts`; the WeChat build ships en and zh only, for its 4 MB main
  package). Only English rides in the first screen's script: every other language (its shared and its
  theme's tables) is a chunk of its own, in the package on every host (iOS plays offline), fetched at boot
  while the renderer comes up and awaited before the first text is drawn, or when the player picks it;
  a failed fetch keeps English (`loadLocale` in `i18n/index.ts`). WeChat, with no chunks in its main
  package, bundles zh instead (`vite.wechat.config.js`). Picked in the lobby's settings or on the pause panel (`ui/panels/languagePanel.ts`); the
  tables and layouts must not assume a language count.
- Language order: saved setting → platform / browser language → English.
- The tables in `client/src/i18n/<lang>.ts` are shared by both games; the strings that name a
  game's world (heroes, relics, chapters, currencies, the story) sit in its theme's own tables,
  `i18n/monk/` and `i18n/corgi/`, and a build carries only its own (docs/reskin.md "Words").
  Each language's table is split by domain, one file per language in each part: the core
  (menus, HUD, panels) in `i18n/<lang>.ts`, the run's (spells, cards, results) in `i18n/run/`,
  the lobby's pages (shop, gear, tasks, events) in `i18n/meta/`, the options pages and the events'
  and gift codes' words in `i18n/options/`, the Codex's enemies in `i18n/monk/foes/` (the corgi's
  in `i18n/corgi/foes.ts`); `<lang>.ts` spreads its parts. A new string goes into the part whose
  screen shows it, in all 15 languages.
- **No string missing, no English stand-in**: every language names every key (`Table<typeof en>`
  fails the typecheck on a missing or extra one), and `i18n/missing.test.ts` fails on a string
  that still reads as English in another language unless its `EXEMPT` list says why (wordless
  strings, the game's name, the frozen corgi's Codex past en/zh). `i18n/literals.test.ts` scans
  the client for text drawn without `t()`: a literal with letters handed to `label()`, `fit()` or
  a `.text =`.
- **One word per concept, in plain words**, the same in every table: enemies (敌人; not
  monsters, foes or 怪物; a crowd of them is the horde / 敌群), spells (法术) for the skill
  cards, including the ones a sutra unlocks (a sutra is the goal that opens one, not a word
  players see), relic (法器), "Lv." for levels. No design jargon on screen: a challenge is "everyone
  plays the same run", never a seed. Start buttons say Play (出战); the replay's play is
  only for watching runs.
- Layouts leave room for about 30 % longer text (German, Russian). Damage numbers are digits
  only and need no localization. Text that does not fit wraps and its box grows (the squad
  panel's rows do); `fit()` shrinking is for short labels, and a label it would squeeze far
  below its size gets a shorter word in that language (the bottom tabs' "Equip.", "Entraîn.").
- Names put together from parts never assume English order: a gear item of a tier is
  `gear.drop` ('{tier} {item}' in English, '{item} {tier}' in the Romance languages), and the
  tier picks the form that agrees with the item from its '|' forms by `gear.form` (gender and
  number in es/fr/it/pt, gender in de/ru/pl; the first form is the tier standing alone).
- Glyphs: body text in system fonts (Japanese, Korean and Thai put their own fonts first, `ui/widgets/fonts.ts`). Titles, buttons, labels from 52 up and the damage digits use the display font, Lilita One (`client/public/art/fonts/`, OFL, `art/fonts/README.md`), loaded at boot through `Platform.loadFont` (`FontFace` on the web, `wx.loadFont` on WeChat); only in en, de, fr, es, it, pt and id, since it lacks letters of the other languages and a word mixing two fonts looks worse. If it fails to load within 4 s everything stays on the system fonts. Check CJK coverage and size on the WeChat build.
- Wrapping breaks only at spaces (else between characters), so the Thai table leaves a space
  between phrases where Thai writing allows one.

## Lobby layout (portrait on phones, 5 bottom tabs)

```
┌──────────────────────────────────┐
│ avatar Lv.12   copper 12.3k  jade 340  ⚙ │
│    ( Normal | Hard | Arena )     │
│   ‹ [Chapter 3: XX Mountain] ›   │
│      best: wave 37               │
│      ▢ ▢ ▢ ▢ ▢  progress chests   │
│ (Patrol)                (Daily)  │
│  3h 0m      (the monk)   16h left│
│ (Tasks)                 (Gift)   │
│      Relic: …   ◯ ◯ ◯ ◯ ◯        │
│ [            PLAY             ]  │
├──────┬──────┬──────┬──────┬──────┤
│ Shop │ Gear │ Play │ Train│ Codex│
└──────┴──────┴──────┴──────┴──────┘
```

One loud thing per screen: PLAY is the only full-width button, at the thumb, and the active tab
the only other saffron surface. The hero wears flat saffron, so PLAY is glossy instead (gold
running to deep orange, its word outlined, a glint sweeping across it every few seconds,
`ui/lobby/lobbyPlay.ts`). Everything else on the Play tab is quiet:

- The side things (Patrol and Tasks left, the daily or weekly challenge and the welcome gift
  right) are one family of round dark badges, `ui/lobby/lobbyRail.ts`: the picture, its name under it
  and a short line under that (hours stored, time left). A saffron ring means "this wants you
  now" (a challenge open, a gift ready); greyed means locked or done for today.
- A red dot means something can be claimed; the open tab never shows one, since its own screen
  shows what is waiting. While a new player's arrow points at a tab (`ui/lobby/lobbyHint.ts`), the other
  tabs' dots wait, so a fresh save has one next step instead of four. A patrol that has only just
  set out says so instead of "0h 0m".
- The chapter arrows come in a pair, the one that cannot move faded, so the card stays centred.
- The hero takes the height between the card and the relic row, so he stays the picture's subject,
  on a faint pool of light (`ui/lobby/lobbyStage.ts`).
- Three value layers, each with one job: the dark bars frame the screen, the backdrop is a stage
  set (drawn 40% greyer and flatter than painted, `STAGE_TONE` in `ui/lobby/lobbyBars.ts`), and the
  light things on it (the chapter card, the relic and rail badges, `BADGE` in `ui/lobby/playCard.ts`)
  are what the player reads. No dark disc on the bright courtyard: it was the strongest contrast
  on screen and pulled the eye off the hero. Inside the card, only the title wears an outline.
- Icons are all painted objects in the sticker style, one per meaning: no spell or stat icon is
  borrowed for a lobby button (the daily is a trophy, Train a wooden post, the corgi's a kettlebell).
  The top bar's die and cog are painted too, not drawn in code or a font glyph; the cog stays steel
  grey, the one thing that must read as "settings" at a glance.
- Icons share one optical size: the sheet packer shrinks a solid picture (a book, a chest) inside
  its cell until it weighs about what a thin one does (`FILL` in `tools/pack_icons.py`), so
  every caller can size icons by their cell alone.
- Out of reach is a grey silhouette, not a faded picture (`lockedLook` in `ui/hud/buildBar.ts`):
  locked relics, tabs and rails, gear not owned, codex entries not found. A collected chest
  stays faded, since "already taken" is another meaning.
- Red dots wear a white ring inside their outline, so they still read on a red picture.
- A progress chest not reached yet is a muted red, so five of them do not compete with PLAY; the
  one waiting is full colour on a saffron halo.
- Lobby text keeps the 48 floor (the rails' second line 44): the tab names, the rails' names, the
  player's name and level.
- The menu tabs (Shop, Train, Codex) are a menu layer over the courtyard: the picture goes
  out of focus and dusk-dark behind them (`MENU_TONE`, baked once into a texture by
  `menuBackdrop`, since a blur every frame costs a low-end phone its frame rate), so their dark
  panels sit on it as the bars do. Their content hangs from a fixed line under the top bar
  instead of being centred, so a title stays put when the tabs switch. Gear keeps the daylight
  courtyard: the monk stands on it among his gear, a stage like Play, with no dark panels.
- The Shop tab's cards share the room down to the tab bar: how many there are depends on the
  host (no ad chest without an ad, the ad-free card only on iOS), so with fewer cards each one
  grows (290 up to 420 tall, a bigger chest) instead of leaving a bare floor; iOS's five on a
  short 9:16 phone close the gaps and shrink to 260, dropping the refill line below. Under them a line
  counts down to the local midnight when the daily chests refill (`untilNextDay`), the thing a
  player who has used them up wants to know.
- A lobby toast (a locked tab's reason, a copied id) is a dark pill over the tab bar, so it reads
  as a passing message and not as a loose line of the tab under it.
- The Train tab's board (`ui/train/trainTab.ts`, `ui/train/trainBoard.ts`) is a night mountain in a frame of
  its own (U4, 2026-12-07, docs/art-direction.md section 13): a stone stairway of ten flights
  (`trainStair.ts`) zig-zags up an indigo mountain with pines on its flanks under a paper moon
  (`trainMountain.ts`), each node a step, narrowing towards the top as the flights recede, and a
  small temple with the Train tab's emblem beside it stands on the crown where the stair ends; its title sits on a
  lacquer plaque (on the one-page board it starts right of the temple's emblem when the two share a band, and a long
  title such as "Entrenamiento 100/100" shrinks or wraps rather than cover them). A screen tall enough (a phone from about 390x844, banner ad included, or a 4:3
  frame beside the card) shows all 100 nodes on one board of ten flights, squeezed as far as 90 units
  apart, the summit band giving way first (down to 20 units, the temple a little smaller); the room it
  keeps for the totals is a fully trained line's, so the board does not change as the player trains.
  A shorter one shows pages of 50 (`valueStep`), picked by tabs on the title band; the page shown is
  the next node's; the foot page's mountain runs on up past its top, the summit page carries the
  temple. The steps are lit gold as far as the training has come. The landing where the doubled half
  begins (the second page's first node) holds a lacquer shrine gate with a gold ×2 over it, and the second page's
  tab and each of its nodes' cards wear one too, so the doubled values read before anything is bought. Gates and
  badges follow `valueTimes` (`meta/training.ts`): one gate at the foot of every `valueStep` stretch, ×3 after the
  second and so on, should the line grow. The lit halo and the train burst under a node shrink with the node
  towards the summit. Three states, told apart at a glance: trained is
  the stat's icon in full colour on a lit badge ringed in its stat's colour; the next one is a
  bigger lit badge in a saffron ring that slowly breathes; the rest are grey silhouettes
  (`lockedLook`) on dark discs. A picked node wears a white ring, and its card with the Train
  button sits just above the tab bar (beside the board in landscape), "Stats from training" between
  them; the totals only appear once something is trained.

The backdrop is the temple courtyard at dusk (U4, 2026-12-07: `art/monk/ui/u4/bg_lobby_dusk_a2.png`,
sticker style, an indigo sky with the lanterns lit; the corgi: a sunset desert base), drawn without a
dark veil on the Play tab and only a little stepped back behind the menu tabs, so the warm lantern
light stays. On the Play tab the chosen monk stands centre stage
between the chapter card and the relic row, breathing in his idle clip; a tap makes him kick
(the corgi fires, left and right in turn) with a little hop. Specks drift over every tab, one
kind per act of the next chapter to play (`actDrift`): maple leaves, fireflies, snow, gold petals
(the corgi: motes of light, spores, ice, sparks). The maths is `ui/lobby/lobbyAmbient.ts`, the views
`ui/lobby/lobbyStage.ts` and `ui/lobby/playCard.ts`.

The Gear tab is a paper doll (`ui/gear/gearDoll.ts`, `ui/gear/gearTab.ts`): the same figure stands in the
middle, his six slots three a side as light round badges of the rail family (weapon, wrists and
waist left; neck, body and feet right), the tier's colour as the badge's rim, a jade dot when five
alike wait to merge. Under each badge the item's name, one size (48) for all, wrapping to a second
line rather than shrinking (only a single word wider than the column shrinks), and its tier (40).
"Merge all" stands at the hero's feet only when something can merge; otherwise a quiet line there
says how merging works. What the gear adds up to is a light card under the doll. The tab's top is
at y = 0 and `gearHeight` is its whole height.

### Chapter path (behind `?stages` until the stages are released)

When chapters become five short stages (docs/yard-design.md section 9), the chapter card shows them
as a path: four paper lanterns on an arch of prayer beads and the chapter's boss in the moon gate
under it (the user's pick of three layouts, 2026-12-25). Its facts and places are in
`ui/lobby/stagePath.ts`, the drawing in `ui/lobby/stagePathView.ts`.

- **Lit means done or ready.** A cleared stage and the next one burn, and the cord to them is red
  with gold beads; a locked stage's lantern is out and its cord dark. The boss is a shape in the
  night behind a lock until its hall opens. The next stage breathes a little.
- **One saffron ring**, round the stage PLAY starts; PLAY names it ("PLAY 3-3", "PLAY H3-3" in hard
  mode). The next stage is picked at first; a tap on any other open stage picks that one. In a
  chapter all cleared it is the first stage still short of three stars, else the boss.
- **A locked stage says why**: it shakes and a line names the stage to clear first.
- Stars stand under each stage, the chapter's total under the title, and one line at the foot says
  how the three are won, in their order.
- **A chest at each stage's corner**: dark until the stage is cleared, on a saffron disc with a red
  dot while it waits, gone once taken. It opens on a tap of its own, apart from its stage, and that tap is
  the only thing that pays it; the run's strip and results just show it.
- The arrows and the title are the wave card's (`ui/lobby/chapterHead.ts`); the leaderboard's button
  stands at the total's right.
- Landscape has less room over PLAY than the card is tall, so there it moves up to stay clear of it.
- **A short portrait frame gets the arch pressed flat** (`FLAT` in `stagePath.ts`, 440 units high like the
  wave card instead of 610; `pathForm` in `lobbyLayout.ts` picks it): on a 16:9 phone, above all over the
  banner ad, the full arch would squeeze the monk and push the rails' labels onto PLAY. The chapter's
  total and the leaderboard's button go to the card's foot and the line about the stars is left out.
- In portrait the taller card pushes the rails down, so the technique's badge gives way to their labels
  (`badgeDy`).

It shows the save's own stages, normal or hard (`pathOf` in `stagePath.ts`), and PLAY starts the picked one. `STAGES_SHIPPED`
in `meta/stagesLive.ts` (off) turns it on in a release, `?stages` in development; without it the lobby shows and plays the wave chapters, whose
progress counts on the path too. The bosses' faces are cut from their own art by
`tools/boss_faces.py`.

## Ambient life

The battlefield should never look frozen, even on an empty screen:

- Grass, reeds, bushes, shrubs and (barely) pines lean in a breeze with gusts rolling across the
  field, and part round the hero's feet, springing back after he passes (`game/sway.ts`, drawn in
  `game/decoView.ts`). Only props near the camera move.
- Nothing drifts over the battlefield: no snow, leaves, fireflies or ash across the whole
  screen, which reads as noise over the horde and the hero. A chapter's feel comes from its
  ground, props and (chapter 2) the low mist under the figures. Decorative motion belongs where
  the player is not fighting: the lobby's drifting specks, one kind per act (`ui/lobby/lobbyAmbient.ts`).
- All of it is view-side and runs on the real clock; the engine never knows.

## UI motion

Every tap answers, every screen and panel comes and goes with a move, and the reward moments
get a small ceremony. The rules:

- **Durations.** A tap answers in 80–120 ms; a panel opens in about 0.3 s (`motion/tokens.ts`) and closes faster (0.14 s); a ceremony (stars stamping, a chest opening, cards dealt) stays under about 1.2 s, a chest with many rows up to about 2 s, and a tap skips to its end. Input is never blocked for more than 250 ms, except the level-up cards' 0.6 s guard against a stray tap (`CARD_LOCK`, below).
- **One loud thing per screen.** A single element at a time pops, flashes or shakes; the rest
  slide or fade. A breathing call to action (Play, Revive) stays soft.
- **In a run, motion stays on the HUD and the edges.** Nothing moves over the middle of the
  battlefield and nothing pauses the engine for show (see "Ambient life" and "Combat feedback").
- **Still when asked.** Under reduced motion (the system's, or On under Settings › Accessibility), the dev switch `?still` and in every
  test, all of it shows its end state at once (`motionInstant()`), so layout checks read final
  geometry.
- **Sound.** UI moments have procedural cues (`uiOpen`, `uiClose`, `uiTab`, `deal`, `pick`,
  `stamp`, `coin`, `chest`, `levelUp`), played through `uiSound(cue)` so a widget needs no
  handle on the Shell.

The parts, in `client/src/ui/motion/`: `ease.ts` (curves, a frame-rate-free spring, stagger),
`policy.ts` (`motionInstant`), `clock.ts` (entrance clocks keyed outside the views, so a lobby
panel rebuilt on relayout does not replay its entrance), `nodeTween.ts` (`tween`, `popIn`,
`fadeIn`, `slideIn`, `rollNumber`, `breathe`, `shake`, run from the node's own `onRender` and
gone with it) and `pressSpring.ts` (the raised button: it sinks when pressed, springs back past
rest and lifts under a mouse). `meter()` in `widgets/meter.ts` springs to its value, leaves a pale
trail behind a drop that catches up after 0.4 s, and with `{ wrap: n }` runs to full once per
level gained, flashes and goes on from empty (the XP bar's level up).

The shell and the lobby: screens change under an ink-brush wipe (`screenWipe.ts`, its sweep in
`inkWipe.ts`); a lobby screen stays up under the covering half, a run's HUD goes at once. The
lobby rebuilds its view on every relayout, so its moves (`lobbyMotion.ts`, times in
`lobbyMotionTiming.ts`) are keyed on the entrance clock and put back on the fresh nodes: a tab
switch springs the highlight across, hops the icon and slides the content 60 px in from the side
of travel while the tab left slides off the other way and is gone in 100 ms, its courtyard
crossfading to the new one over 260 ms; a panel's backdrop fades while its box pops from 0.94 (the shared panel timings below) and it fades out in 0.14 s on closing (`panelMotion.ts`; a panel that is not
rebuilt, the language picker, uses `popIn` and `fadeAway`); when one panel gives way to another
(settings and its account page, each a panel of its own) the lobby stays dimmed and only the box
pops; rows of any node labelled `list` deal 40 ms apart; red dots and Play
breathe on a shared clock and a badge hops when its count changes. The purse (`lobbyPurse.ts`)
rolls to a new amount, floats a spend down from the counter and bumps the coin on a gain; a
reward flight counts its own landing. A chest or gift opens on a stage of its own (`haulPanel.ts`,
`haulCeremony.ts`): the lobby dims far down, the chest drops to the middle and shakes with its lid
seated on it, then the lid flies off behind the "You got" box as the box pops out in front; only
the seam's flash and the sparks draw over the box, gone before its rows land. Toasts (`lobbyToast.ts`) slide up over the tab bar and
back down.

A pop (`bump` in `hud/hudFx.ts`) swells a node from its own size and back. A node keeps one base size while
it pops: a pop started on top of one still running restarts from that base, not from the swollen size, and a
scale set from outside meanwhile (a relayout) becomes the new base. Taking the current scale as the base let
overlapping pops ratchet: in a fast late run (the dev `from=` rush above all) the kick ring popped on every
charge before the last pop ended and grew until its gold beads filled the screen (the landscape "yellow
screen" of chapter 6, `hudFx.test.ts`).

The run's HUD: the XP bar (`hudXp.ts`) runs through full for each level gained, flashes gold and
pops "Lv.N"; only a reading after a reading counts a level, so a resumed run or a relayout
celebrates nothing. A gem picked up throws a spark of its colour off the fill's end. The level-up
cards (`cardGate.ts`) enter as one choreography: the shade darkens over 0.18 s, the heading drops
40 units into place with the hint just after it, then the cards rise 160 units one after another
(0.34 s each, 0.07 s apart, a slight tilt and a light overshoot, no flip), grey under a gold line
running round each rim; each lights up with a small pop as its own rim closes, the first no
sooner than 0.6 s after the panel opened, so a thumb that was steering cannot pick a card it
never saw. On the monk the cards are paper slips (docs/art-direction.md): lit to aged paper in a
red ink border, the kind's ribbon hanging from the top edge, the icon on an aged paper disc in a
gold-leaf bezel, the ribbon, disc and pair badge casting one hard cel shadow; an evolution is lit
paper with a sweeping gold sheen from its own light-up (`cardDress.ts`). The heading is gold leaf
over a lit lacquer-red brush swash that wipes in under it (`brushSwash.ts`), and effect lines wrap to
balanced widths without splitting a word (`balancedWrap.ts`); the one-time line that explains the
evolution badge comes last in a quieter ink. In a row of cards, when one name is too long for its
tag beside it, every tag in the row drops under its name, so the row reads alike. The corgi's cards keep their kind's
lacquer frame and name strip. The pause, down and lobby panels share the same timings
(`motion/tokens.ts`: the shade first, the box 0.06 s later growing from 0.94 over 0.26 s,
leaving in 0.14 s), so every modal moves alike. On the monk the card taken is sealed like a
talisman: a vermilion seal drops on its lower right corner, squashes once and stays while the
others fall away, all within the old exit's 0.32 s (`cardPick.ts`, `sealTimeline.ts`); the corgi's
picked card grows and flashes while the others sink. Either way its icon flies to its slot on
the build strip (`buildBar.ts`), which redraws slot by slot: a new item pops in, new pips light in
turn, an evolution turns the rim gold with a burst. A wave's banner slams down from big; a boss
wave slides a name plate in at the right edge and an elite defeated is stamped with rays
(`hudBanner.ts`). The camera keeps the monk in the middle, so nothing is said on him: the banner and
the stamp stand over his head (in landscape the boss bar steps aside for the banner), a story line
reads as a subtitle under his feet (`hudLayout.ts` `bannerY`, `subtitleY`), and the kick's count
stands at his shoulder. The boss bar fills up as its boss comes in, flashes
white on a hit and drains behind as a trail (`game/bossBar.ts`). The next-chest countdown turns
saffron in its last seconds.

Rewards: the results ceremony (`resultsCeremony.ts`, pure, a function of the screen's age, so a
relayout redraws the same moment and a tap jumps to the end) stamps the stars in one by one with
gold sparks and rays, unfurls a new best's ribbon, flies coins into the copper total as it steps
up, and turns the gear found over from its back, the rarer pieces glowing. The rarer news is a
row of quiet chips (`resultsNews.ts`): an icon and a few white words on a dark pill whose rim
carries the colour, instead of coloured sentences. The Train board is a stone stairway
(`trainPath.ts` and `trainStair.ts`, drawn by `trainRoad.ts`) lit gold as far as the training goes; training a node
bursts it, runs a light to the next one and pops that into its ring.

### UI material: lacquer frames

Panels, cards and buttons wear dark lacquer with gold trim (direction A of the
`art/ui_v2/` studies, 2026-12-03). docs/art-direction.md (2026-12-04) moves this towards red
lacquer frames, paper cards and an indigo night; the level-up cards are already paper (above), the
rest still ships this: one small atlas, `client/public/art/ui/frames.png` with
`client/src/ui/widgets/frames.json`, packed by `art/ui_v2/pack.py` from `art/ui_v2/lacquer/parts` (512×443,
about 45 KB, PNG only: too small to need a WebP twin). `frames.ts` draws a frame as 9-slices into the caller's Graphics
(`drawFrame(g, name, x, y, w, h, { corner, tint })`, the slice maths in `frameSlices.ts`), so a
framed panel is still the plain Graphics its callers draw on. Until the atlas loads, and in the
corgi's build, panels and buttons keep their drawn look.

Inside a panel or card frame lies a quiet wood grain, so a big panel is not one flat colour:
`client/public/art/ui/grain.png`, a 256² seamless greyscale tile (about 33 KB, cut by `pack.py`
from the AI study `art/ui_v2/lacquer/r1/grain_b.jpg`, crossfaded over its own edges and mapped to
0.80–1.00). `frames.json` gives each panel and card frame its flat middle (`inner`: insets and a
corner radius in atlas px) and that middle's painted colour (`fill`); `drawFrame` fills the
middle with the tile, tinted by `fill` (and the caller's tint) and divided by the tile's mean, so
the panel averages its painted colour with about ±10% grain. Each frame shifts the tile by its
own amount so neighbouring cards do not show the same streaks. Buttons have no grain. The tint
goes through a texture fill (`{ texture, matrix, color }`): Pixi 8 forces a `FillPattern` fill to
white. If the tile fails to load, the frames draw without it. Two Pixi traps: a Graphics `texture()`
takes the alpha of the last fill, and texture-only shapes take no taps, so a widget draws its
invisible hit area *after* the frame (`frames.test.ts` keeps the slices opaque).

## Controls

The keyboard and a gamepad feed one input hub (`client/src/game/input/inputHub.ts`), free of
browser APIs so the headless tests drive it the way the hosts do. The web hosts (web, Playgama,
CrazyGames, GameDistribution) send it their key events and poll `navigator.getGamepads()` each
frame (`WebPlatform.ts`); iOS and WeChat have no pad.

- **The run.** WASD and the arrows move the hero; so does a pad's left stick (dead zone 0.2,
  scaled to full beyond it) or its D-pad, added to the keys and capped at unit length. Start
  (or Select) and P pause, B and Escape resume; X and Space throw the Holy Kick (every run, engine 62).
  On the cards, left and right walk the focus and A or Enter takes the card; once a pad or key
  was used, the cards show their key caps even on a touch screen.
- **Focus lost.** A run whose player plays by the keys pauses as the window loses the focus (a click on a portal's
  page beside the game, another window): the monk would stand still in the horde while the fight went on, and Resume
  takes a click, which brings the keys back (`Platform.onKeysLost`). A mouse steering the monk plays on: it needs no
  focus. A hidden tab pauses either way.
- **Menus.** The first D-pad, stick or arrow press shows a gold ring on the screen's first control
  (`ui/shell/focusNav.ts`, the geometry in `ui/layout/focusGeom.ts`): the directions walk it to the
  nearest control that way, A or Enter taps it, B or Escape taps the open panel's Back (or the
  screen's). An open panel keeps the ring inside it; closing it puts the ring back where it stood.
  A touch or a click puts the ring away. Held directions repeat. Every screen, panel and the
  results are reachable this way; the run itself leaves the ring off.
- **Bindings.** Settings › Controls lists the actions (up, down, left, right, confirm, back, pause,
  and the kick) with two keys and two pad buttons each, on a Keyboard and a Gamepad tab
  (the Gamepad tab first once a pad was used; PlayStation pads show their shapes). Tapping a slot
  waits for the next key or button; one already bound elsewhere swaps, Escape or B gives up,
  Reset restores the defaults. The hub turns a bound key into the canonical code the screens
  already read (`bindings.ts`), so no screen knows about bindings. Only the changed actions are
  saved (`prefs.keys`, `prefs.pad`).

Tested with simulated pads only (`testkit/pad.ts`: menus in `shellFocus.test.ts`, a whole run
from the lobby to the results and back in `shellPadRun.test.ts`, bindings in
`shellOptions.test.ts`); no real pad has been tried yet.

## Accessibility

Settings › Accessibility (`ui/panels/accessPanel.ts`) holds the choices that follow the player
to another device, so they live in the save (`prefs`, save v9; `meta/prefs.ts`). Two saves merge
to the later choices (`prefs.at`). The volume, quality, language, shake and haptics stay on the
device as before.

- **Colour vision: Normal | Red–green | Blue–yellow** (`ui/layout/vision.ts`). The colours that
  carry meaning are danger (the enemies' eyes, the damaging-enemy rim, the ground decals, enemy
  bullets) and gear rarity. Both colour-blind palettes add a second outline to the threat rim and
  stripe the ground decals, so shape carries danger too, and move apart the rarity tiers their
  viewers confuse; red–green also turns danger from red to a cold magenta (blue–yellow keeps red). Each palette is checked by a
  simulation of the colour blindness it is for (Machado et al. 2009) in `vision.test.ts`: every
  pair of tiers and danger against the cold enemy colours stay apart. The eyes are painted into the
  mob sheets, so a red–green run bakes a copy of each sheet a mob of that kind first needs, through
  a shader that turns only strongly red pixels (`game/eyeSheet.ts`). The page shows a sample strip
  in the chosen palette. A palette picked mid-run reaches the eyes, bullets and decals from the
  next run; the menus and the gear take it at once.
- **Reduced motion: System | On | Off** (`ui/layout/media.ts`). System follows
  `prefers-reduced-motion` (the page says what the device asks for); On and Off override it.
  On shows every UI motion at its end ("Still when asked" under UI motion).
- **Touch only: joystick Floating | Fixed, hand Right | Left** (`ui/layout/hands.ts`). A fixed stick
  sits in a corner (under the right thumb in portrait, the left in landscape, the other side for a
  left hand) and takes drags that start in its zone; a tap elsewhere is still a tap. A left hand
  also mirrors the fixed stick and moves the HUD's pause and speed buttons to the other side.

## Credits

Settings › Credits (`ui/panels/creditsPanel.ts`) turns pages of who made what and under which
licence: the game, each sound source, the music, fonts and libraries, from `meta/credits.json`.
A theme-tagged entry shows only in its theme's build. `credits.test.ts` checks that every recorded
sound in `art/audio/picks.json` comes from a credited source, so a new pick without a credit fails
`npm run check`.

## Monster codex

The lobby's Codex tab has two views, switched in its title row: Evolutions (as before) and
Enemies n/total (`ui/lobby/foesTab.ts`). Enemies shows only those met: one page per map with a met
enemy, turned with ‹ and › (no scrolling, so a pad reaches every cell), a cell per enemy with its
name (elites in saffron, bosses in gold), and the tapped one's name, rank, one line and map below
the grid (beside it in landscape). The names and lines are world words, in both themes' tables
(`i18n/monk/foes/<lang>.ts`, `i18n/corgi/foes.ts`, which is in English and Chinese only while the corgi is frozen). The late mobs (docs/enemies.md "Late mobs") stand on
the page of the map their first chapter replays: the mask dancer and the fuse ghost on map 1, the
trail serpent on map 3.

A run notes who it meets once a second (`ui/shell/run/runWatch.ts`, `meta/foes.ts noteFoes`): field
mobs above ground, elites and the boss. The list goes into the save's `foes` when the run is
settled, for chapter, arena and challenge runs alike. Save v9's migration fills `foes` from the
progress an old save already shows (`metBefore`: every enemy of a cleared map, a late mob once its first chapter is cleared, and those of the
next map up to the wave reached), so a returning player does not start from an empty codex.

## Pacing targets

- Chapter 1: the first run is 20 waves (since 2026-11-18, docs/retention.md "A shorter first
  run"), usually won in about 8 minutes of play (its 20 waves are at least 5 minutes of game
  time), and sends the player to the lobby; the full chapter is then cleared in 2–5 tries, on the
  first or second day.
- Chapter 2: 5–10 tries.
- Chapter 3 on: requires farming the previous chapter for gear and copper; most chapters take
  2–16 tries.
- All 20 chapters (four acts, "Chapters (the run)"): a casual player clears chapter 20 around day
  60 (`npm run journey -- casual days=70`). Hard mode runs beside the climb, a chapter's opening
  with its three stars.

The levers (the journey bot's days to clear over the engine versions: playtests.md "Journeys"):

- In the run: mob health, every hurt and elite and boss health by chapter (`LADDER.hp`, `hurt`,
  `foe` in engine `chapters.ts`),
  ramped in over the run (`CHAPTER_RAMP`: a later chapter starts near chapter 1 and is at its
  hardest by the last boss), so a try's reach grows with the hero's strength rather than
  falling to a coin toss at one wave.
- Grit (`BALANCE.grit`, loadout.ts): every lost try of at least 5 waves on the first uncleared
  chapter adds +3 % attack and +4 % health there, up to 20 times; clearing it starts over. It
  turns a long run of bad luck into a few more tries and is the main pacing lever for the last
  chapters.
- The lobby's gear: one patrol item per 6 h, 1 item per ad chest, 1 per copper chest (3 a day),
  the jade chest 80 jade for 3.
- Hard mode: elites and bosses take only 130 % (`HARD.foe`) and the walls are in the horde
  (`HARD.hp` 250 %, `HARD.hurt` 122 %, engine `chapters.ts`, times the chapter's `LADDER`) and
  grit; those three are hard mode's levers.

## Open questions (undecided)

Stances weighed with what speaks for and against. The daily clock was settled on 2026-12-10 and
stays here with its reasons; purchases now that dyes exist wait on how the dyes are used.

### Daily tasks: the device clock or UTC

**Decided 2026-12-10: keep the device's local midnight.** A day that turns at the player's own
midnight is what "daily" means to them, and moving the clock pays only the player who moves it
(no board reads a task). The challenges, the merit path's season and events stay on UTC days.

Now: the daily tasks, the daily counters (free chest, copper chests, ad caps), the weekly goals,
the welcome week and the return gift turn at the device's local midnight (`meta/daily.ts`
`dayKey`, `meta/goals.ts`); the daily and weekly challenges, the merit path's season and the
events turn on UTC days (live-ops.md "Retention", "Live ops", "Challenges").

Keep the device clock:

- A day turns at the player's own midnight, which is what "daily" means to them, and the iOS
  daily reminder rings at a local hour.
- It works offline and on every host the same way, with no server time to trust.
- Moving the clock only pays the player who does it: the tasks feed the merit path and jade, never
  a board.

Move to UTC:

- One clock for everything daily: today the tasks and the daily challenge turn at different
  moments (UTC midnight is 08:00 in Beijing and 01:00 in Berlin), so a player can finish "today's"
  tasks after the challenge has already moved on.
- A cloud merge of two devices in different time zones, or a traveller, sees one day key, not two.
- Setting the clock forward no longer re-draws or refills anything that the server's date could
  check later.
- Against it: the day turns in the middle of the day or the evening for most of the world, the
  switch-over day has to neither pay twice nor skip (saves keep local day keys), and the reminder
  hour would need its own rule.

### In-app purchases now that dyes exist

**For now (2026-12-10): no dye purchase on iOS.** Decide it by the dyes' use once the big update
has been out a few weeks: how many installs buy a dye, which ones and when (the dye rows of the
dash's Economy section, docs/retention.md "Economy"). Few buyers would mean a product nobody wants;
many buyers stuck on the gold dyes would be the case for selling them, with the points below.

Now: no purchases on the web or WeChat; iOS sells only the ad-free card. Jade packs were turned
down because jade had few sinks and buys the jade chest's next-chapter gear (economy.md "Ads and
monetization"). The robe dyes (economy.md "Robe dyes") are a large, purely cosmetic jade sink.

For reconsidering:

- A cosmetic sink removes half of the old reason: a dye, or jade spent only on dyes, sells
  something that changes no number in a run or on a board.
- The dyes are built and drawn, so a product costs store work, not content.
- The ad-free card is the only revenue past ads on iOS, and ads earn little with tens of new
  players a version.

Against:

- Jade still buys the jade chest's gear until the chapter 20 clear, so selling jade stays
  pay-to-win for most players; only dyes sold directly (not jade) avoid that.
- Selling the gold dyes undoes their job as the late game's long goals and as the sink that keeps
  late jade from piling up.
- The web has no purchases by design (the pillars); on iOS each product needs restore, the cloud
  save's merge and App Store review, for a very small audience.
- The ad-free card promised that balance never prices in a paying player; paid cosmetics keep that
  promise only if every dye stays earnable.
