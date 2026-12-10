# Meta that changes how a run plays

Status: **approved (2026-12-06)**. Parts 1–3 were built on separate branches and merged into
`main` as engine 58 (see Decisions); Part 4 is built on top (see "Part 4 as built"). Live since 2026-12-07 on the web, in the
Playgama sandbox (e552959) and in the monk's iOS app (hot update 1.0.43.2).

## The problem

What a player earns outside a run reaches it only as bigger numbers:

- **Gear** wears the best tier owned by itself, with affixes fixed per slot and tier; a merge is
  5 → 1. There is nothing to decide.
- **Training** is one fixed line of 100 stat nodes; "Power up & play again" buys them in one tap.
- **Grit** stacks by itself after a loss.
- The only lobby choices that change how a run plays are the **relic** (5) and the **monk** (3),
  and after chapter 15 nothing new of that kind comes.

So a replay of a cleared chapter has one reason: copper. Gear drops in a random slot, and there
is no "play chapter N to get X". The retention layers (patrol, daily tasks, weekly goals, the
merit path, chests, achievements, the welcome week, the challenge streak) all pay the same two
currencies, which feed the same stat line. They ask players to come back; they do not give them
something they want to try.

**What the numbers say first** (`/v1/stats`, 30 days to 2026-12-06): iOS 27 opened, 7 started a
run, 3 finished one, 1 finished 3+ runs, 0 came back the next day. Web: of 67 opened, 57 were a
headless scanner and the other 10 our own devices (docs/experiments.md "Bots"): the web build has
no players of its own. On CrazyGames
D1 was 3.1 %, and about 29 % of players leave at each results screen. Most players are lost
before the meta can matter. So the first part below is aimed at the **first results screen**,
and the deeper parts are for players who reach chapter 3 and beyond, few today.

## The rule

Every new out-of-run reward does one of two things:

1. it adds a **choice before the run** that changes how the run plays (not just how strong the
   hero is), or
2. it gives a **named reason to play a particular run** ("3 stars on chapter 4 opens X").

The stat line (gear tiers, training, blessings, grit) stays as it is: it is the floor that
carries the difficulty curve, and the bot's 20-chapter journey is tuned against it. No new
currency, no random rolls, no paid power.

## Part 1 — Techniques: the first run's lesson becomes the next run's opening

**What it is.** A *technique* is a spell the hero starts the run with, at level 1, in the first of
his four spell slots (as built the hero starts at level 2: see "Part 1 as built"). The player picks one technique in the lobby, free to change at any time (as
built, a talisman slip beside the monk, apart from the relic row: see "Part 1 as built").

**Where techniques come from.**

- **After the first run** (the 20-wave trial, won or lost), the results show "Choose a
  technique to start with" in a part of their own above the unlocks: two cards, the two
  spells the player raised highest in that run (a tie goes to the spell in the earlier slot;
  gaps are filled from incense, then cymbals).
  The pick is kept and the second button ("Clear chapter 1" / "Play again") starts the run with
  it: the spell is already firing within a second of the next run, so the first thing the meta
  ever asked of the player shows at once.
- **Every spell's first evolution** (its Codex entry, already stored) opens that spell as a
  technique. The Codex turns from a record into a loadout: the entry's detail gains "Start with
  it". Sutra spells count once their sutra is earned and evolved.

**Why.** It is the cheapest change that puts a real decision at the moment players leave, it
teaches the Codex and evolutions without text, and it makes "I want to try the bolt build"
something a player can set up.

**Power.** About one level-up early, once per run. The balance bot must show chapters 1–5 win
rates unchanged within noise (40 runs, casual and skilled); if they rise, the first level-up
skips the technique's own card rather than any number moving.

**Engine.** `RunConfig.technique?: SpellId` (missing = none). The hero starts with that spell
at level 1. `OPENING_DEAL` and `FIRST_RUN_DEALS` are untouched (the first run has no technique).
One engine version.

**Size.** Small: one config field, the lobby row, the results card, the Codex button, bot and
tests. No new art (spell icons exist).

### Part 1 as built (2026-12-06, engine 58)

- **Engine**: `RunConfig.technique` puts the spell in the first slot at level 1 and the hero at
  level 2 (`startTechnique` in `engine/systems/build.ts`): the technique *is* the first level-up's
  card, so that level-up (the cheap 5-experience one) is skipped. Never on a first run, nor a
  sutra's spell without its sutra. A run without one hashes exactly as before.
- **Client**: `client/src/meta/techniques.ts` (which are open, the lesson cards, picking);
  the first run's results card (`ui/results/resultsTechnique.ts`, its own part before the unlocks; the spell
  raised highest is taken until the other is tapped); the lobby's technique as its talisman slip
  beside the monk (named over and under it in landscape; the slip alone in portrait, where the
  words would meet the rails) with a picker (`ui/lobby/techniqueRow.ts`, apart from the relic row so Part 2's form chips do not
  collide; portrait 3 columns, landscape 4); "Start with it" in a found spell's Codex detail. The
  save keeps `lesson` and `technique` (defaults null, no version bump). The weekly never has one;
  the daily and the arena use the player's; `run_start` carries `technique`; the server accepts
  and replays it.
- **Bots** (`npm run balance -- 40 <style> ch=N tech=fav`: each seed played bare, then with the
  spell the bare run raised highest; chapters 2–5 with attack +100 and health +120, as bare bots
  win none there). Wins of 40, without → with a technique:

  | Chapter | Casual, free pick | Skilled, free pick | Casual, as built | Skilled, as built |
  |---|---|---|---|---|
  | 1 | 9 → 12 | 22 → 24 | 9 → 12 | 22 → 26 |
  | 2 | 22 → 26 | 32 → 35 | 22 → 18 | 32 → 34 |
  | 3 | 11 → 14 | 20 → 23 | 11 → 12 | 20 → 23 |
  | 4 | 6 → 6 | 13 → 17 | 6 → 4 | 13 → 7 |
  | 5 | 2 → 7 | 6 → 14 | 2 → 3 | 6 → 5 |

  As first built (the technique on top of every level-up) the bots won clearly more: 142 against
  112 in chapters 2–5, chapter 5 more than double. The rule's fallback, read literally (the first
  level-up does not deal the technique's card), was already true, since the opening deals only
  spells not owned; so the first level-up itself became the technique's, moving no number. As
  built, 144 wins against 143 over all 400 runs, each line within the noise of 40 seeds (about ±3).

## Part 2 — Relic forms: mastery that unlocks a way to play

**Built** (engine 58). Each relic earns **mastery** from the waves cleared with it (chapter runs
and the daily; not the weekly, whose relic is fixed, nor the arena). Two ranks per relic each
open a **form**: a sidegrade that changes how the relic attacks. Tapping the chosen relic in the
lobby opens its form panel (Base / A / B; a locked one names its goal, "Rank 2: 150 waves"); the
pick is kept per relic and played while it is open (the daily and the arena play it too, the
weekly plays its fixed loadout without one). The awakening applies on top of any form, and where
the two clash the form wins: an awakened Thrust still jabs a narrow line, an awakened Whirl is the
awakened sweep at 85 % reach.

| Rank | Waves with the relic (`balance.json` `mastery`) | Opens |
|---|---|---|
| 1 | 50 (about one full clear) | Form A |
| 2 | 150 | Form B |
| 3 | 400 | Mastered: a gold rim on the relic's icon (the lobby's relic row, the form panel, the rank card) and 50 jade once |

A rank reached shows as a card among the results' unlocks ("Staff rank 2", what it opened).
Merged saves keep the larger count per relic.

| Relic | Form A | Form B |
|---|---|---|
| Cuju Ball | **Skimming Kick**: three more bounces, each at 65 % | **Heavy Kick**: one hit at 300 %, kicked 15 % sooner, knocks the target back 120 (mobs and elites, but not a charger or wolf leader while it aims or dashes; the boss stands) |
| Staff | **Whirl**: the full circle from level 1 at 85 % reach | **Thrust**: a 90° jab at 170 % reach and 170 % damage |
| Wooden Fish | **Quick Taps**: rings 0.6 × as far apart, at 75 % reach | **Great Bell**: rings half as often at 120 % reach, each pushing mobs back 60 |
| Prayer Beads | **Wide Ring**: the ring at 230 (from 150), one bead fewer, each 120 % | **Flung Bead**: the base ring, and every 1.5 s a bead flies at the nearest foe within 600 and back |
| Alms Bowl | **Twin Bowls**: two bowls at two targets, each 50 % damage, 70 % reach, half the drag, thrown 1.6 × as far apart | **Spinning Bowl**: stops on its target (at least 60 % of its reach out, at most its far end) and spins 0.6 s, every 0.2 s hitting all within 160 at 130 % and drawing the mobs within 320 in by 45; drags none |

Each form is the relic's level table with a few numbers changed plus at most one behaviour flag
(`engine/forms.ts`: the tables live there, not in `engine/content.ts`, which is at 471 of its 500
lines). `RunConfig.form?: 1 | 2`; a run without one is the base relic, bit for bit. In the view,
the Thrust draws a flat gold wedge with an edge arc and a centre streak (`staffView.ts`), the
Spinning Bowl a gold ring while it stands and a pulse ring on each hit (`bowlView.ts`,
`bowlSpin.ts`). `?form=1` (or `2`) plays the dev run's relic in that form.
The lobby's form panel (`formPanel.ts`) keeps each form's description and goal at 48 units,
wrapping rather than shrinking (the name, rank and waves lines shrink to 0.75, then wrap, and
only past that shrink further; a
box taller than the screen scales down whole), and widens up to 1800 on a landscape frame; the layout sweep's save holds the ball
at mastery 60 (rank 1, Heavy Kick still locked), so its won run opens no rank card.

**Why.** A cleared chapter gets a second reason to replay ("40 more waves for the staff's
Thrust"), the four later relics become worth switching to, and the daily task "a run with a named
relic" points at something.

**Power.** Each form is a sidegrade. `npm run balance -- 40 casual skilled <relic> form=N`,
chapters 2–5, wins of 40 per cell (base / A / B):

| Relic | Bot | Ch 2 | Ch 3 | Ch 4 | Ch 5 | Sum of 8 cells |
|---|---|---|---|---|---|---|
| Ball | casual | 12 / 10 / 11 | 13 / 12 / 12 | 10 / 9 / 14 | 5 / 8 / 7 | 106 / 110 / 114 |
| | skilled | 20 / 18 / 26 | 16 / 19 / 16 | 13 / 16 / 14 | 17 / 18 / 14 | |
| Staff | casual | 22 / 26 / 27 | 22 / 17 / 22 | 30 / 25 / 24 | 24 / 21 / 19 | 225 / 220 / 223 |
| | skilled | 31 / 35 / 35 | 32 / 29 / 36 | 34 / 37 / 34 | 30 / 30 / 26 | |
| Fish | casual | 13 / 15 / 13 | 17 / 14 / 15 | 14 / 10 / 15 | 15 / 14 / 14 | 148 / 145 / 156 |
| | skilled | 21 / 24 / 26 | 31 / 28 / 28 | 19 / 22 / 23 | 18 / 18 / 22 | |
| Beads | casual | 8 / 8 / 10 | 13 / 14 / 15 | 11 / 9 / 11 | 7 / 8 / 11 | 110 / 108 / 119 |
| | skilled | 17 / 20 / 22 | 24 / 21 / 23 | 15 / 13 / 13 | 15 / 15 / 14 | |
| Bowl | casual | 6 / 9 / 9 | 11 / 10 / 12 | 9 / 10 / 11 | 7 / 9 / 7 | 102 / 95 / 110 |
| | skilled | 15 / 13 / 18 | 17 / 14 / 18 | 23 / 15 / 17 | 14 / 15 / 18 | |

The goal was every cell within ±3 of 40 of its base. At 40 runs a cell's own noise is about ±3
(one standard deviation near 2.7), so 17 of the 80 form cells land outside it in no pattern
(the bowl's skilled chapter 4 base of 23 is high against its own neighbours); the forms were
tuned on the 8-cell sums instead, all within about one win per cell of the base (the Flung Bead
and the Great Bell a little above, the Twin Bowls a little below). Because the bowl's sums sat
furthest from base, it was checked again on 80 fresh seeds (41–120, 640 runs a form): base 241,
Twin Bowls 244, Spinning Bowl 231, all within noise (one standard deviation of a 640-run
difference is about 17). The bots chase the elite and the boss with the staff, fish and beads
in every form (the chase reads the relic, not the form). Tuning on the way: the Spinning Bowl
first ran past its target and dragged (−38), then stopped on it (−20), then drew mobs in (−8).
Its spin then stood 1 s, and with one bowl in the air a long spin is fewer throws; a close aim
also pulled the crowd onto the hero. Spinning 0.6 s and stopping at least 60 % of the reach out
brought it to +8 here (a stronger pulse, 170 %, had not helped). The Heavy Kick went from 250 %
to 320 % and back to 300 %.

## Part 3 — Inscriptions: gear that names a build, chapters that drop them

**Built** (2026-12-06, engine 58): engine `inscriptions.ts`, client `meta/inscriptions.ts`, the
seals on the gear tab's paper doll and the picker (`ui/gear/inscriptionPanel.ts`), the chapter card's
teaser and the results card; numbers below as built.

**What it is.** From the **Fine** tier on, each of the five non-relic gear slots has an
*inscription* socket. An inscription changes one spell or passive, and does nothing in a run
that does not take it, so it pulls the player's picks toward a build. Any inscription fits any
socket; one of each at most; changed freely in the gear tab. Inscriptions are **unlocks, not
items**: no drops to stack, no currency, no rolls.

**Where they come from: named chapters.** Each act-1 chapter opens two, one on its first clear
and one on its 3 stars; the gear tab lists the locked ones with their chapter ("Chapter 4,
3 stars"), and from the first clear on the chapter card names what it still holds. That gives every star replay a
named prize, beside the blessings.

| Chapter (map) | First clear | 3 stars |
|---|---|---|
| 1 Ruined Temple | Flying Cymbals: +1 ricochet | Incense Ring: 15 % wider |
| 2 Misty Marsh | Vajra Bolt: +1 jump | Karma: each level-up pulls the gems within 600 |
| 3 Snow Pass | Golden Bell: recharges 15 % sooner | Buddha Palm: slams again 0.5 s later at 30 % |
| 4 Ghost Market | Binding Talismans: +1 per cast | Blade Circle: +1 blade |
| 5 Demon Peak | Thunder Fire: the main blast (not the bomblets) leaves fire for 1 s (20 % a tick) | Wrath: crits push mobs back 10 |

Values as built (`engine/inscriptions.ts` `INSCRIPTION`, cut from the first draft's +2 jumps,
30 % wider, 25 % sooner, 50 % echo, +2 blades and push 60 by the bot check below). Acts 2–4 replay the same maps (every 5 chapters), so if this works their chapters
open greater versions (a second step, not in this proposal).

**Why.** Gear finally holds a decision (which five of my spells do I build around), and it is
the "play X to get Y" the game lacks. The socket opening at Fine puts it in the first days.

**Power.** Each inscription about as strong as one spell level. Bot check: a bot that inscribes
the five spells it favours and plays to them gains at most a few wins in 40 on chapters 2–5.

*Bot check as built* (`playChapter` with each chapter's gear bonus, 40 seeds, wins plain →
inscribed). The bot adds `INSCRIBED_WANT` = 3 to an inscribed card's score (`engine/bot/bot.ts`):
a light lean toward the inscribed spell, never above a new spell, and mostly hidden by the
bot's random 0–24 per card: the check measures the inscriptions themselves more than a build steered into them.

| Set | Style | Ch 2 | Ch 3 | Ch 4 | Ch 5 |
|---|---|---|---|---|---|
| Buddha Palm, Blade Circle, Wrath, Thunder Fire, Flying Cymbals | casual | 13 → 15 | 16 → 23 | 17 → 20 | 17 → 21 |
| | skilled | 20 → 22 | 25 → 30 | 25 → 20 | 23 → 28 |
| Incense Ring, Vajra Bolt, Karma, Golden Bell, Binding Talismans | casual | 13 → 14 | 16 → 17 | 17 → 20 | 17 → 19 |
| | skilled | 20 → 21 | 25 → 25 | 25 → 26 | 23 → 26 |

What moved it: with the draft's numbers and a want of 15 the first set gained 14–21 wins, and
still 12–15 with these numbers at want 15 and push 30. The modifiers alone (want 0) give +3 to +5 and steering alone (no
modifiers, want 8) +0 to +5, but the two compound. Wrath alone gained more from steering into the
Wrath passive than from its push (casual: push 0 +3 to +4, the same as steering alone; push 30
+5 to +8). Spread is about ±3 wins at 40 seeds (chapter 4 skilled's −5 is noise).

**Engine.** `RunConfig.inscriptions?: InscriptionId[]` (at most 5: the client keeps five
without repeats, `socketed()` in `client/src/meta/inscriptions.ts`, and the server's
re-simulation checks `validInscriptions`; the engine applies whatever list it gets). As built, a
spell or passive taken in a run whose list names it is marked inscribed in its slot
(`engine/systems/build.ts`, a technique's starting spell too). Five inscriptions rewrite the
spell's row when it is read (`inscribedRow` in `engine/inscriptions.ts`: bolt, incense, talisman,
knives, bell); the other five act where the spell does: cymbals in `systems/cymbals.ts`, palm in
`systems/spells.ts`, bomb in `systems/bombs.ts` (the main blast only), karma in `levelUp`
(`systems/build.ts`) and Wrath's push in `systems/combat.ts`. One engine version.

**Art.** 10 small inscription icons in the seal-and-talisman motif of `docs/art-direction.md`:
shown for approval before the rest is built. Drawn: `art/monk/icons/inscriptions/`, shipped in
the sheet `client/public/art/icons/seals.png`.

**Size.** Medium to large: 10 modifiers with tests, sockets in the gear tab, the chapter-card
and results teasers, the bot's picks.

## Part 4 — Point the existing chores at these goals

No layer is added or removed (removing one cannot be measured at our traffic). Instead:

- The daily task pool gains kinds that name the new goals: waves with the relic being mastered,
  a run with the chosen technique evolved, a run on the chapter whose inscription is missing.
  Only what the save has opened is offered, like today.
- Achievements gain a few for the new tracks (a relic mastered, all ten inscriptions, every
  technique), paying jade as the others do.
- The welcome week and the merit path stay as they are.

**Size.** Small, after Parts 2–3.

### Part 4 as built (2026-12-06)

- Task kinds `mastery`, `technique` and `inscription` (`client/src/meta/taskPool.ts`, pools in
  `balance.json` `daily` and `goals`: 30 / 150 waves, 1 / 3 runs, 1 / 3 runs), all after the first
  clear. A mastery task names the worn relic while it is not mastered, else one of the other
  unlocked relics not mastered; it counts the waves that count towards mastery (a chapter run's or
  a daily's, not the weekly's or the arena's). The technique task counts a run whose technique
  spell evolved. An inscription task names a cleared chapter whose stars still hold an inscription
  and counts any normal (not hard) run on it, won or lost.
- Achievements `mastered` (1, 5: 30 / 80 jade), `inscriptions` (5, 10: 30 / 60) and `techniques`
  (5, 11: 30 / 60), appended after the streaks since claims are stored by index.
- Merging fixed one gap between Parts 1 and 3: a technique's starting spell now carries its
  inscription when the run has it (`engine/systems/build.ts` `takesInscription`).

## Engine, challenges and replays

- All three fields are optional, so every stored config and replay plays as before. Parts 1–3
  share one engine version (58), and a version bump splits the week's challenge boards: ship it
  on a Monday (docs/live-ops.md "Challenge records and engine versions").
- **Daily challenge**: the player's own loadout counts, as gear does today, so technique, form
  and inscriptions apply.
- **Weekly challenge**: fixed for everyone, as `bonus` is, and plain: none of the three (see
  Decisions). The week's loadout has no field for them (`client/src/meta/weekly.ts`) and the
  server refuses a weekly run that carries one (`server/src/challenge.ts`). A week naming a form
  ("this week: staff, Thrust", a preview of a locked form) was proposed, not built.
- **Arena**: the player's own loadout, as with gear.
- The server re-simulates submitted runs from their config: `src/protocol.ts` and the validation
  learn the three fields; a config naming a technique, form or inscription the save cannot have
  is not checked (the server does not hold saves), as with gear today.
- The balance bot learns to choose them (`cardScore` favours inscribed spells). The journey bot
  (`build/journey.mjs`) was not taught them: it plays without technique, form or inscriptions and
  the new daily tasks never advance in it, so chapter 20's day before and after is not measured.

## Save and migration

As built, no save version: every field below is new with a default (`client/src/meta/save.ts`),
so `SAVE_VERSION` stays 8.

- `technique: SpellId | null` and `lesson: SpellId | null`; the techniques open are derived from
  the Codex, so old saves get theirs at once.
- `mastery: { [relic]: waves }` and `forms: { [relic]: 0 | 1 | 2 }`. Old saves start at 0; no
  per-relic history exists to seed them from.
- `inscriptions: (InscriptionId | null)[5]`; which are open is derived from `cleared` and stars,
  so old saves get them at once.
- Merging two saves: the larger mastery per relic. The picks (technique, forms and sockets)
  follow the save that played more, like the relic and the monk (`client/src/meta/saveMerge.ts`):
  a fresh device then takes the played one's picks, not empty ones; `lesson` is kept from
  either save (the lead's, else the other's).

## How we will know

With 10–30 new players a version, no A/B test (docs/experiments.md, the data-check skill). Read:

- **Part 1**: of players who finish the first run, the share who start a second within a minute,
  before and after; which technique they take (`technique` on `run_start`); D1 as a slow read.
- **Parts 2–3**: runs per player past chapter 2; the share of runs on an already-cleared chapter;
  how often players switch relic, form and inscriptions (`run_start` carries them). Expect this
  to take weeks to read; judge by playtests and the bots first.

## Order

1. Parts 1, 2 and 3 in parallel, each on its own branch (they touch different engine systems;
   the shared files are `RunConfig`, the engine and save versions, `protocol.ts`, the relic picker
   and the string tables, settled at the merge).
2. Merged into one engine version, tested together, shipped on a Monday.
3. Part 4 on top of the merge (built, see "Part 4 as built").

## Decisions (2026-12-06)

- **Approved** by the user, built in parallel: Parts 1, 2 and 3 each on its own branch, merged and
  tested together; Part 4 after the merge.
- Technique at **level 1** (it shows within a second of the run starting).
- **All ten forms** at once: they are mostly numbers on existing systems, and a relic with one
  new form says little about whether players switch.
- Inscription sockets from **Fine** (days 1–3), so the decision arrives while players still play.
- The **weekly stays plain** (no technique, form or inscriptions) until the forms are known.
