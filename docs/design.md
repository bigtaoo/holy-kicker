# Holy Kicker — game design

The game as it is designed and built now. Numbers marked *(tune)* are starting values for
balancing, not commitments. Bot runs, playtests and data readings are in
[playtests.md](playtests.md); how things got this way, in [history.md](history.md).

## Pillars

- **Every session pays, however short.** A 3-minute death still yields copper and a chance at
  gear; a long session yields visibly more. Merge costs stay as below until feedback says
  progress feels too slow, then they come down.
- One run is one chapter: 50 waves of at least 15 s, so about 13 minutes of game time with the
  boss (from chapter 3 a wave may wait for kills, up to 22.5 s); one thumb, portrait on phones.
- Meta progression is a **mix**: a shallow stat line decides *how far* you get, a content line
  decides *how you play*. A skilled player can beat a chapter or two above their gear.
- **Ships on the web** (h.gamestao.com), **Playgama** and **iOS** ("Platforms, saves and
  server"). **No IAP** on the web: ads only. iOS has AdMob ads plus one purchase, the ad-free
  card (`docs/ios.md`). **No stamina** anywhere. No gacha.
- **Localized from day one** (see Localization).
- First version is single-player only.

## Flow

```
launch → load → silent sign-in → [first launch] title → PLAY → chapter 1 → results → lobby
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
  desktop move hint shows the arrow keys with "or just move the mouse" under them.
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

## Chapters (the run)

A chapter is one map with 50 waves of about 15 s each (from chapter 3 a normal-mode wave also
waits for kills, "Pace from chapter 3" below). Dying restarts the chapter; the best wave reached
is recorded.

| Wave | Content |
|---|---|
| 1–9 | Regular hordes, ramping up |
| 5, then every 10th (15, 25, …) | **Shrine**: pick one — heal, an extra skill, or an Offering (more copper if he lives to the next shrine or the end) |
| Every 5th but the boss waves (5 / 10 / 15 / 25 / 30 / 40 / 45) | **Elite wave**: 1–3 elites that force movement |
| 20 and 35 | Mid-boss (from chapter 2 the previous map's boss, empowered; from chapter 6 mostly a night boss, docs/content.md "Night bosses") |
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
- **Act 4 (16–20), boss rush**: the last wave brings the next map's boss at half health (the
  abbot instead of the Inner Demon), then the map's own, each 1.5 s after the one before falls;
  chapter 20 brings all five, the Inner Demon last.
- **Night bosses** (engine 61, docs/content.md "Night bosses"): four bosses of their own (the bell,
  the softshell, the snow ogre, the puppeteer) take most of acts 2–4's mid-boss waves, so every act
  from 2 meets new faces. Each has one attack to read and an opening after it.
- **The story moves with them**: an opening line per act and the act's own mid-boss and boss
  lines (`story.a{act}.*`, docs/content.md "Story").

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

From act 3 the late mobs (content.md "Late mobs") answer the long circle: the mask dancer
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
down to the wave-5 elite and the chest it pays, then to each next elite and the boss; the first hand-picked card (level 7, 2 cards)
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
`RunConfig` (`client/src/ui/shell/run/runFlow.ts`): the stat bonus, the relic and its form, the sutras, the technique and the inscriptions, with the chapter, the mode and the seed. The run never reads meta data, so determinism is
untouched.

## Economy

Two currencies only:

| Currency | Sources | Sinks |
|---|---|---|
| **Copper** | Run results (main), progress chests, daily tasks, weekly goals, the merit path, the season trial, patrol (small) | Gear merges, training, copper chests, cloth dyes, the offering lamps |
| **Jade** (premium) | Achievements, progress chests, daily tasks, weekly goals, the merit path, the season trial, ads | Chests, patrol speed-up, monks (novice 300, fat monk 500), mineral and gold dyes |

**Copper is deliberately scarce, so players replay cleared chapters.**

- Copper per run scales with chapter and wave reached (*tune*: 10 × (1 + 0.5 × (chapter − 1))
  per wave, i.e. a full clear pays 500 in chapter 1, 1000 in chapter 3, 1500 in chapter 5).
- Pushing an uncleared chapter usually ends early and pays little; a clean run of the highest
  cleared chapter pays the most per minute. **Farming the latest cleared map is the intended
  loop** until gear catches up.
- Replays pay full copper and drop gear (the merge supply). Higher chapters drop higher tiers.
- No sweep/auto-clear: copper is earned by playing.
- Patrol gives mostly gear and only a little copper (*tune*: 5 % of a full clear of the highest
  cleared chapter per hour, one item per 6 h, 12 h cap).
- Rewarded ad on results doubles copper; this is the main ad placement.
- **Copper chests** (shop, `balance.json` `shop.copperChest`): 3 a day, each one piece of gear
  from the highest cleared chapter for 500 × the chapter multiplier, what a full clear of that
  chapter pays. Training is gated by level (node n needs level n), not by copper, so in the
  first ~10 days copper piled up with nothing to buy (5–14k idle at the end of each journey
  day); the chests turn it into merge stock. Later, merges want all the copper and the chests
  compete with them, the player's call (the journey bot with and without them: playtests.md
  "Copper chests").
- **Targeted jade chest and full gear** (`meta/shop.ts`, `ui/economy/chestPick.ts`): the jade
  chest's chapter row stops rising at the chapter 20 clear, and so would its worth. From then
  tapping it opens a picker of the gear still below the top tier (droppable items only, so relics
  not yet earned stay out), each tile showing the tier owned now; all its pieces come as the
  one picked, paid on the pick, never before. An item at the top tier no longer merges (its
  copies were copper sunk for nothing), and once every droppable item is there the jade and copper
  chests read "All gear maxed" and refuse a tap; the free and ad chests stay open (their copper
  still counts). Jade then goes to monks and the robe dyes.
- **Where the late game's currency goes**: past chapter 20 the bot's income is about 80 jade a
  day with ads (55 without), about 110 with the challenges it does not play, and copper well past
  100 000 a day once training is full. Before the dyes, both piled up with nothing to buy once
  gear was full (the journey bot burnt about 90 000 copper a day merging copies of top-tier items).
  The dye shop takes it: a cloth dye is about a day's late copper, a mineral one about five days'
  jade, a gold one about two weeks', so a player who buys everything always has the next one in
  sight, and every season adds a gold dye (and, 13 seasons on, a trial dye) to the shop.
  Checked by the journey bot (`npm run journey -- casual ads days=60 seed=N`, its last lines): over
  60 days the jade held never exceeds the dearest dye (1200) plus the last seven days' income,
  and the shop opens no jade chest once gear is full (`chestBlock`; docs/playtests.md "Dyes and the trial").
  Copper outran the dyes: once gear is full and the cloth dyes are bought (around day 70) about
  48 000 a day came in with nothing to take it. The offering lamps ("Offering lamps" below) take it
  from chapter 10 on, for the rest of a long player's life.

### Robe dyes

`meta/dyes.ts`, `ui/panels/dyePanel.ts`, `game/robeDye.ts`, `game/robes.json`, `balance.json` `dyes`.
A cosmetic sink: a dye recolours a monk's robe and nothing else (no stats, in the run or the lobby).

- **Owned per monk**: eight dyes for each of the three monks to start. The shop opens from each
  monk's row in the monk panel (a Dye button) once chapter 10 is cleared; before that the button
  says what opens it. The corgi build has no dyes: its monk panel shows no button.
- **Tiers and prices**: cloth 100 000 copper (ochre, tea, apricot), mineral 400 jade (cinnabar,
  crimson, ivory), gold 1 200 jade (gold, brocade). Every 28-day season (the merit path's
  seasons) one new gold dye joins the shop (`season` on its entry) and the season trial's own dye
  is its prize; a trial dye returns to the shop for 1 200 jade 13 seasons later (`returnAfter`), so
  it stays a mark of having been there for a year. An event dye (tier `event`, no price) is never
  sold: a limited-time event gives it to every monk, as the Lantern Fair's last step gives Lantern.
  An offering dye (tier `offering`, no price: butter, flame, radiance) is never sold either: the
  offering lamps 36, 72 and 108 give it to every monk.
- **The shop** shows the monk live in the chosen dye: tapping a swatch tries it on, the price
  button buys and wears it, Wear switches between dyes owned, Original colours takes it off. A
  dye owned and this season's trial prize show too (the prize to try, not to buy). The lobby marks
  the monk portrait while a dye on sale is affordable.
- **Drawing**: the robe is not a second atlas. At run time `robeDye.ts` maps every robe pixel's
  luminance onto the dye's lit and shadow colours (`robes.json`: per monk, which atlas parts are
  cloth and the pixel window that is robe; per dye, its two colours), so the outline and the cel
  shadow stay as drawn, in the run and in the lobby.
- **Save** (v10): `dyes.owned` (a bit set per monk), `dyes.worn` (per monk, 0 for his own
  colours) and `dyes.at`, the time of the last change: merging two saves takes the union of what
  is owned and the worn set of the later `at`.
- **Adding a dye**: a line in `robes.json`'s `dyes` (`"id": [lit, shadow]`), an entry at the end of
  `balance.json`'s `dyes.list` (`tier`, and `season` for a season's new one; never reorder: the save
  stores the list's index), its name under `dye.name` in every monk and corgi table
  (`i18n/monk/*.ts`, `i18n/corgi/*.ts`, en first, the 15 languages key for key), then
  `python tools/robes.py --preview out.png` to look at it on every monk's robe. A new monk needs
  his parts in `robes.json`'s `monks` and `python tools/robes.py` to measure his two levels.

### Season trial

`meta/trial.ts`, `meta/trialRun.ts`, `ui/economy/trialPanel.ts`, `balance.json` `trial`. A run
for the player who has cleared everything: one hard chapter a season with a twist, no revives,
in place of a rebirth.

- **Opens** with the chapter 20 clear. The tasks panel's fourth page, Trial, says so before.
- **The run**: the player's own loadout (gear, training, blessings, inscriptions, relic form and
  technique, as a daily challenge has it; no grit, no head start) on the hard chapter one past the
  furthest hard clear (within the hard chapters open, at least 1), with the season's mutator
  (swift, elites, glass in turn, `trial.mutators`; the challenges' mutators, so the engine has no
  new rules) and no revives. Started from the page's Start trial; the HUD says Trial and the wave.
- **Milestones**, the season's best wave: wave 20 pays 2 000 copper (times the chapter
  multiplier, like the patrol), wave 35 30 jade, the clear (wave 50) 60 jade and the season's dye
  for every monk. All reached ones are paid by one Claim on the page; a season's marks (seasons
  cleared) show under it.
- **Apart from everything else**: a trial run is on no board, in no challenge record and gives no
  hard-mode stars, best or grit; it has no results screen and ends back on the Trial page. It
  counts as a run for the daily tasks and weekly goals. Its `run_end` is tagged `trial`, and the
  dashboard keeps it on a row of its own (`HN trial`), out of the hard chapter's row, its clears,
  the board progress and the first day's "cleared a chapter" (`server/src/players.ts` `cleared`).
- **Season** 28 UTC days from the merit epoch; a new season keeps the marks and starts the best
  and claims again. Merging two saves keeps the better best of one season and every claim.
- The chapter card on the hard track names this season's trial once it is open.

### Offering lamps

`meta/lamps.ts`, `ui/economy/lampPanel.ts`, `balance.json` `lamps`. The late game's copper sink
(docs/playtests.md "Copper in the late game"): copper offered as light in the temple, for status
and nothing a run reads (no stats, no jade, no engine).

- **Opens** with the chapter 10 clear (`lamps.opens`): the tasks panel gains a Lamps page after
  Achievements (the corgi's Beacons); before that it is not shown. Its tab carries the dot, and
  the lobby rail's Tasks button counts one more, only while the copper covers every lamp up to the
  next title (`lampWaiting`; the dye lamps are title lamps): once every 9 lamps, not every day a
  single lamp is affordable.
- **The ladder**: 108 lamps (a mala's count), lit one at a time in order; lamp k costs
  20 000 + 4 000 × (k − 1) copper (`base`, `step`), so lamp 1 is 20 000, lamp 25 116 000 (about
  2.5 days of late copper) and all 108 25.3 million, about 520 days of the 48 000 a day a full
  player earns. Nothing is ever lost or reset.
- **Titles**: every 9 lamps (`titleEvery`) a title, 12 in all, from Lamp Bearer to Master of
  108 Lamps (the corgi: ranks, Recruit to Keeper of 108 Beacons). The page shows the title held, a 12-tile
  track (6 × 2 in landscape, 4 × 3 in portrait; a tile shows the lamp that earns its title and names the title in a toast when tapped),
  a meter to the next title and the Light button with the next lamp's price. A new title is
  toasted. Showing it on the monk's plate in the lobby is for the monk panel (E5).
- **Dyes**: lamps 36, 72 and 108 (`lamps.dyes`) give the offering dyes butter, flame and radiance
  to every monk, shown as the claim haul's dye line; the corgi build, which has no dyes, gives none.
- **Art**: the lamps on the page are a drawn placeholder (`lampGlyph`); the hall's glow in the
  lobby growing with the count is the art line's (U5) to draw.
- **Save**: `lamps`, the count lit (no version bump: an older save reads 0). Merging two saves
  keeps the higher count; the copper follows the leading save's wallet, which pays for the lamps
  (and the training nodes) only the other save had (to 0 at most), so they are not free
  (docs/cloud-save.md "Merging two saves").
- **Analytics**: `buy` with `item: 'lamp'`, `n` (the lamp lit), `spent`, and `title` (the rank,
  1–12) or `dye` when it earned one (docs/events.md "buy").
- **The journey bot** lights lamps once gear is full and training is not waiting on copper,
  after the dyes (`meta/journey.ts` `spend`). Since that waits on the training line,
  `npm run journey` fails (the "lamp check" line) when two weeks with the lamps open and the gear
  full light none.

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
- One free chest per day, and three copper chests (see "Economy").
- Achievements (the sutras have goals of their own, "Content line"). Implemented as the last page of the tasks panel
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
  elite wave), `swift` (the horde walks at 125 %; elites and bosses as before) and `glass` (half
  the base health, double XP). Sutra cards only is still an idea. The daily's rotates by the UTC
  day (`dailyMutator` in `server/src/challenge.ts`), so no two days in a row share one; a weekly
  has one when its entry in `server/src/weeklies.ts` names it (the rotation's fallback weeks
  have none). The panel shows it in saffron above the rules ("Swift horde: the horde moves
  faster"); a client that does not know a newer server's mutator id is on an older engine and
  sees "update" anyway. The server refuses a run whose config's mutator is not the record's.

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
   fallback), boards keyed by challenge, engine version and chapter, run plus replay intake (a
   weekly keeps each install's best: `lower` for a run no better), the re-simulation queue with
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

## Ads and monetization

| Placement | Where | Note |
|---|---|---|
| Revive | Run | Once per run |
| Double results | Results | Main revenue |
| Patrol double / instant | Lobby | Brings players back |
| Ad chest | Shop | 3 per day |
| Reroll | Run, level-up hand | 2 per run, only once the 2 free rerolls are spent (docs/content.md "Card actions"); hidden offline and on an ad-free host or after the ad-free card (`AdHost.adFree`) |
| Interstitial | Results → lobby (a chapter's, a challenge's or the arena's) or the next chapter, never on "again", "Power up & play again" or the daily offer, and not after the first run (`ui/shell/run/runFlow.ts`); at most once per 3 minutes of play (`ads.interstitialMinutes`, `platform/adPacing.ts`, every host) | Per platform rules (Playgama Bridge, AdMob on iOS; the kept CrazyGames build `requestAd('midgame')`) |
| Banner | Lobby, every tab | 320×50 in a band under the tab bar, which moves up to keep it clear; down in runs and on results; at most one request per 30 s (`platform/web/banner.ts`) |

- The reroll ad (engine 59) is opt-in and comes only after the free rerolls, so most hands never
  show it; the earlier rule "no reroll ad on the in-run pick, it breaks the pace" still holds for
  the free pick itself. Where ads are off it is hidden, not paid out: the free rerolls are the
  design's budget, so the ad-free card does not raise it.
- No purchases on the web and WeChat: ads only. iOS has AdMob's rewarded and interstitial ads
  plus one purchase, the **ad-free card** (US$3.99, once): rewarded offers pay out without an ad
  and interstitials stop, but every daily cap stays, so balance never prices in a paying player
  (`docs/ios.md`). Jade packs and a paid battle pass are not built: jade has few sinks, so packs
  would sell poorly, and it buys the jade chest's next-chapter gear, which would be pay-to-win
  (`docs/ios.md`; the free merit path is built: "Retention"); IAP on WeChat needs a licence check first.
- The kept CrazyGames build still knows Basic Launch, which serves no ads: there the rewarded
  offers pay out without one, like the ad-free card, until Full Launch turns the ads on
  (`docs/store.md`).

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
| WeChat mini-game | Shelved: no mainland account to publish it from yet; the build is kept and checked, not released (its ads: docs/wechat-ads.md) |

The game first targeted CrazyGames, from the plumbing in `D:\daydayup`
(`client/src/platform/crazygames/`, `design/20-game-portals.md`, which lists the platform
rules and four live SDK findings). Its rules still shape the design, since they suit every web
portal:

| Rule | Consequence here |
|---|---|
| New users land in gameplay within 1 click; ≤20 s to gameplay | First launch opens on the title screen (the monk's; docs/art-direction.md section 13), whose one button, PLAY, starts chapter 1; afterwards PLAY is the default lobby tab |
| ≤50 MB initial download (≤20 MB for the mobile homepage) | Boot loads lobby + chapter 1 only; other chapters load in the background |
| Ads only through the SDK, never interrupting gameplay | Interstitials only after a run's results (to the lobby or the next chapter, "Ads and monetization"); game muted and frozen during any ad |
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
  themselves; a clock that moved backwards simply pays nothing.
- **Balance data** (merge costs, copper rates, drop tables, ad caps) lives in data files, never
  in code, so it can move to remote config later without a rewrite.
- **Analytics:** our own events (death wave per chapter, runs per day, time between merges, ad
  view rate) go to our server (server/; the dashboard and how to read it: docs/retention.md), and
  the lobby's settings panel says so in a short data notice whenever the game is online.
  Playgama's console has its own telemetry beside it.

**WeChat share:** the capsule menu forwards to a chat (a 5:4 card cut from the store cover,
`client/wechat/share/<lang>.jpg`, and a one-line pitch) and to Moments (the pitch over the icon).
No share rewards: WeChat bans incentivised sharing.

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

WeChat reaches our server once the backend has an ICP-filed domain (docs/cloud-save.md); then
`code2session` login (the app secret must not ship) and its cloud save are planned.

**Poki:** not built. Poki wants exclusivity; the `SaveStore` and ad interfaces assume no one
portal, so a host can be added without touching the game.

**Save contents** (well under 50 KB): player level and XP, copper, jade, gear counts per item
and tier (the best is worn), training nodes bought, per-chapter best wave, claimed chests and last fall (the wave of the latest lost run, cleared by a win), unlocked relics / sutras / codex
entries, daily tasks and ad counts, the week's goals, the merit path's season, patrol start time, lifetime kills and claimed achievements, save version.

## Localization

- Every player-facing string comes from a string table keyed by id; no literal text in game
  code. Numbers and plurals go through one formatter.
- Languages: **English** (default), **Simplified Chinese**, and since 2026-10-06 German,
  French, Spanish, Italian, Portuguese (BR), Polish, Russian, Japanese and Korean; since
  2026-10-12 Vietnamese, Turkish, Thai and Indonesian, the untranslated countries that brought
  a quarter of the first installs on CrazyGames (`client/src/i18n/more.ts`; the WeChat build ships en and zh only, for its 4 MB main
  package). Picked in the lobby's settings or on the pause panel (`ui/panels/languagePanel.ts`); the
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
wave slides a name plate in at the right edge and an elite defeated is stamped with rays, all
off the middle of the field (`hudBanner.ts`). The boss bar fills up as its boss comes in, flashes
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
- **Menus.** The first D-pad, stick or arrow press shows a gold ring on the screen's first control
  (`ui/shell/focusNav.ts`, the geometry in `ui/layout/focusGeom.ts`): the directions walk it to the
  nearest control that way, A or Enter taps it, B or Escape taps the open panel's Back (or the
  screen's). An open panel keeps the ring inside it; closing it puts the ring back where it stood.
  A touch or a click puts the ring away. Held directions repeat. Every screen, panel and the
  results are reachable this way; the run itself leaves the ring off.
- **Bindings.** Settings › Controls lists the actions (up, down, left, right, confirm, back, pause,
  and kick on a kick run) with two keys and two pad buttons each, on a Keyboard and a Gamepad tab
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
(`i18n/monk/foes/<lang>.ts`, `i18n/corgi/foes.ts`, which is in English and Chinese only while the corgi is frozen). The late mobs (docs/content.md "Late mobs") stand on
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
