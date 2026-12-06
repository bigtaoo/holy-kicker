# Meta that changes how a run plays

Status: **approved (2026-12-06)**, Parts 1–3 being built on separate branches (see Decisions).
Part 1 (techniques) is built on `claude/meta-techniques-b934c2` (engine 58; see "Part 1 as built").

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

**What it is.** A *technique* is a spell the hero starts the run with, at level 1, in one of his
four spell slots. The player picks one technique in the lobby, next to the relic (one row:
relic | technique), free to change at any time.

**Where techniques come from.**

- **After the first run** (the 20-wave trial, won or lost), the results' unlock slot (empty on
  that run today, `Reward.intro`) shows "Choose a technique to start with": two cards, the two
  spells the player raised highest in that run (ties and gaps filled from incense and cymbals).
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
  the first run's results card (`ui/resultsTechnique.ts`, in the empty unlock slot; the spell
  raised highest is taken until the other is tapped); the lobby's technique as its talisman slip
  beside the monk (named over and under it in landscape; the slip alone in portrait, where the
  words would meet the rails) with a picker (`ui/techniqueRow.ts`, apart from the relic row so Part 2's form chips do not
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

**What it is.** Each relic earns **mastery** from the waves cleared with it (chapter runs and
the daily; not the weekly, whose relic is fixed). Two ranks per relic each open a **form**: a
sidegrade that changes how the relic attacks. The player picks the form in the relic picker
(chips: Base / A / B; a locked one says "Rank 2: 150 waves with the staff"). The awakening
applies on top of any form.

| Rank | Waves with the relic *(tune)* | Opens |
|---|---|---|
| 1 | 50 (about one full clear) | Form A |
| 2 | 150 | Form B |
| 3 | 400 | Mastered: a gold rim on the relic's icon in the lobby, results and boards (the Sacred tier's shine, no new art) and 50 jade |

| Relic | Form A | Form B |
|---|---|---|
| Cuju ball | **Skimming Kick**: bounces between 6 targets at 60 % (crowds) | **Heavy Kick**: no bounce, 250 %, knocks the target back 120 (elites and bosses) |
| Staff | **Whirl**: the full circle from level 1 at 80 % reach | **Thrust**: a 60° jab at 1.7 × the reach that pierces the whole line |
| Wooden fish | **Quick Taps**: rings 0.6 × as far apart in time, at 70 % reach | **Great Bell**: rings 0.6 × as often, 130 % reach, push mobs back 120 |
| Prayer beads | **Wide Ring**: the ring at 230 (reaching 315), one bead fewer | **Flung Bead**: every 1.5 s the lead bead flies at the nearest foe within 600 and returns, hitting on the way |
| Alms bowl | **Twin Bowls**: two bowls at 60 %, thrown at different targets | **Spinning Bowl**: stops at the far end and spins 0.8 s, hitting everything within 120 every 0.2 s; drags none |

All numbers *(tune)*. Each form is the relic's level table with a few numbers changed plus at most
one behaviour flag, so most need no new art; the staff's Thrust (a jab arc) and the bowl's spin
may need an effect drawn, shown for approval first.

**Why.** A cleared chapter gets a second reason to replay ("40 more waves for the staff's
Thrust"), the four later relics become worth switching to, and the daily task "a run with a named
relic" points at something.

**Power.** A form is a sidegrade: on chapters 2–5, each form's win rate within ±3 of 40 of its
relic's base form, casual and skilled (`npm run balance`, a new `form=` argument).

**Engine.** `RunConfig.form?: 1 | 2` (missing = base); each relic system reads its levels from
a form table in `engine/content.ts`. One engine version.

**Size.** Medium: 10 forms in the engine with tests and bot runs, mastery in the save, the relic
picker's chips, the rank-up moment on the results.

## Part 3 — Inscriptions: gear that names a build, chapters that drop them

**What it is.** From the **Fine** tier on, each of the five non-relic gear slots has an
*inscription* socket. An inscription changes one spell or passive, and does nothing in a run
that does not take it, so it pulls the player's picks toward a build. Any inscription fits any
socket; one of each at most; changed freely in the gear tab. Inscriptions are **unlocks, not
items**: no drops to stack, no currency, no rolls.

**Where they come from: named chapters.** Each act-1 chapter opens two, one on its first clear
and one on its 3 stars; the gear tab lists the locked ones with their chapter ("Chapter 4,
3 stars"), and the chapter card names what it still holds. That gives every star replay a
named prize, beside the blessings.

| Chapter (map) | First clear | 3 stars |
|---|---|---|
| 1 Temple | Cymbals: +1 ricochet | Incense Ring: 30 % wider |
| 2 Marsh | Vajra Bolt: +2 jumps | Karma: each level-up pulls the gems within 600 |
| 3 Snow Ridge | Golden Bell: recharges 25 % sooner | Buddha Palm: slams again 0.5 s later at 50 % |
| 4 Ghost Market | Talisman: +1 per cast | Knives: +2 blades |
| 5 Demon Peak | Bomb: blasts leave fire for 1 s | Wrath: crits push mobs back 60 |

All *(tune)*. Acts 2–4 replay the same maps (every 5 chapters), so if this works their chapters
open greater versions (a second step, not in this proposal).

**Why.** Gear finally holds a decision (which five of my spells do I build around), and it is
the "play X to get Y" the game lacks. The socket opening at Fine puts it in the first days.

**Power.** Each inscription about as strong as one spell level. Bot check: a bot that inscribes
the five spells it favours and plays to them gains at most a few wins in 40 on chapters 2–5.

**Engine.** `RunConfig.inscriptions?: InscriptionId[]` (at most 5), applied at run start as
modifiers on the spell and passive rows (the data-driven modifier stack). One engine version.

**Art.** 10 small inscription icons in the seal-and-talisman motif of `docs/art-direction.md`:
shown for approval before the rest is built.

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

## Engine, challenges and replays

- All three fields are optional, so every stored config and replay plays as before. Each part
  bumps the engine version, which splits the week's challenge boards: ship each on a Monday
  (docs/design.md "Challenge records and engine versions").
- **Daily challenge**: the player's own loadout counts, as gear does today, so technique, form
  and inscriptions apply.
- **Weekly challenge**: fixed for everyone, as `bonus` is: none of the three unless the week names
  them ("this week: staff, Thrust"), which doubles as a preview of a locked form.
- **Arena**: the player's own loadout, as with gear.
- The server re-simulates submitted runs from their config: `src/protocol.ts` and the validation
  learn the three fields; a config naming a technique, form or inscription the save cannot have
  is not checked (the server does not hold saves), as with gear today.
- The balance bot learns to choose them (`cardScore` favours inscribed spells), and the journey
  bot reports chapter 20's day before and after each part.

## Save and migration

One save version for all parts that ship together, or one per part:

- `technique: SpellId | null`; the techniques open are derived from the Codex, so old saves
  get theirs at once.
- `mastery: { [relic]: waves }` and `form: { [relic]: 0 | 1 | 2 }`. Old saves start at 0; no
  per-relic history exists to seed them from.
- `inscriptions: (InscriptionId | null)[5]`; which are open is derived from `cleared` and stars,
  so old saves get them at once.
- Merging two saves: the larger mastery per relic, the device's own picks.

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
3. Part 4 on top of the merge.

## Decisions (2026-12-06)

- **Approved** by the user, built in parallel: Parts 1, 2 and 3 each on its own branch, merged and
  tested together; Part 4 after the merge.
- Technique at **level 1** (it shows within a second of the run starting).
- **All ten forms** at once: they are mostly numbers on existing systems, and a relic with one
  new form says little about whether players switch.
- Inscription sockets from **Fine** (days 1–3), so the decision arrives while players still play.
- The **weekly stays plain** (no technique, form or inscriptions) until the forms are known.
