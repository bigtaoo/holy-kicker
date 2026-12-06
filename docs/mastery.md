# Meta that changes how a run plays

Status: **approved (2026-12-06)**, Parts 1–3 being built on separate branches (see Decisions).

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
run, 3 finished one, 1 finished 3+ runs, 0 came back the next day. Web: 67 opened, 25 started, 1
finished a run (to be checked: this looks like dev traffic or a missing `run_end`). On CrazyGames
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

**Built** (2026-12-06, engine 58): engine `inscriptions.ts`, client `meta/inscriptions.ts`, the
seals on the gear tab's paper doll and the picker (`ui/inscriptionPanel.ts`), the chapter card's
teaser and the results card; numbers below as built.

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
| 1 Temple | Cymbals: +1 ricochet | Incense Ring: 15 % wider |
| 2 Marsh | Vajra Bolt: +1 jump | Karma: each level-up pulls the gems within 600 |
| 3 Snow Ridge | Golden Bell: recharges 15 % sooner | Buddha Palm: slams again 0.5 s later at 30 % |
| 4 Ghost Market | Talisman: +1 per cast | Knives: +1 blade |
| 5 Demon Peak | Bomb: blasts leave fire for 1 s (20 % a tick) | Wrath: crits push mobs back 10 |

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
| Palm, Knives, Wrath, Bomb, Cymbals | casual | 13 → 15 | 16 → 23 | 17 → 20 | 17 → 21 |
| | skilled | 20 → 22 | 25 → 30 | 25 → 20 | 23 → 28 |
| Incense, Bolt, Karma, Bell, Talisman | casual | 13 → 14 | 16 → 17 | 17 → 20 | 17 → 19 |
| | skilled | 20 → 21 | 25 → 25 | 25 → 26 | 23 → 26 |

What moved it: with the draft's numbers and a want of 15 the first set gained 14–21 wins, and
still 12–15 with these numbers at want 15 and push 30. The modifiers alone (want 0) give +3 to +5 and steering alone (no
modifiers, want 8) +0 to +5, but the two compound. Wrath alone gained more from steering into the
Wrath passive than from its push (casual: push 0 +3 to +4, the same as steering alone; push 30
+5 to +8). Spread is about ±3 wins at 40 seeds (chapter 4 skilled's −5 is noise).

**Engine.** `RunConfig.inscriptions?: InscriptionId[]` (at most 5), applied at run start as
modifiers on the spell and passive rows (the data-driven modifier stack). One engine version.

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
- Merging two saves: the larger mastery per relic, the device's own picks. Sockets as built
  (Part 3) follow the save that played more instead, like the relic and the monk
  (`client/src/meta/saveMerge.ts`): a fresh device then takes the played one's sockets, not five empty ones.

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
