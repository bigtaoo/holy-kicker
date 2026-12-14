# Monk personality (G4, engine 68)

Before engine 68 the three monks differed in their stats (`MONK_STATS`), their Holy Kick
(`MONK_KICK`, docs/kick.md) and the cards the bot and the hint hand lean to (`MONK_LEAN`). The kick
is 3–14 % of a run's damage, and the lean only tilts choices the others can make too, so a run as the
novice played much like a run as the kicker. Engine 68 gives each monk **one passive only he can
draw**, built to feed the way his own kick fills, so the card, the kick and the stats tell one story.

## The three cards

| Monk | Card (`PassiveId`) | Stat (`STATS`) | What it does | Feeds his kick because |
|---|---|---|---|---|
| Kicker Monk | **One-Inch Strike** 寸劲 (`inch`) | `critHit` | his crits deal more: a crit is `DAMAGE.critMul` (×3) plus `critHit` % of a hit | a crit kill fills 2 (Clean Strike), and harder crits fell more |
| Fat Monk | **Heavy Stomp** 千斤坠 (`stomp`) | `stomp` | every `STOMP.every` he stamps: every mob within `STOMP.radius` takes `stomp` % of a hit and is shoved `STOMP.push` out; elites and the boss in reach take it too | a kill within 320 of him fills 2 (Belly Bump), and the stomp fells next to him |
| Little Novice | **Swift Wind** 疾风 (`wind`) | `stride`, `guard` | while he runs, every hit of his deals `stride` % more (a multiplier of its own, after the attack stat); and a blow leaves him untouchable `guard` % longer, like Focus | running fills his kick (Flying Kick), and now it pays while he runs; the frail runner lives a little longer in the crowd he crosses |

- A hurt-triggered card (an "Iron Belly" that strikes back when hit) was rejected: the 2026-12-08 Belly
  Bounce did the same and hardly fired (4–27 blows a run). The stomp runs on a clock.
- **Only his:** `cardPool` deals a monk card only to its monk (`MONK_CARD` in `engine/monkCards.ts`); the other
  two never see it, in the pool, the opening deal or a wayside site. Never on a first run (it joins
  `NEW_CARDS`), so a first run plays as before. It is in his `MONK_LEAN`, so the bot and the hint hand
  favour it. One stat each, five levels, the numbers in `PASSIVES` (`content.ts`) and `STOMP` (`monkCards.ts`).
- **Takes no slot:** his own card is extra, never one of the four passive slots (`MAX_PASSIVES`;
  `passiveSlots` in `monkCards.ts` counts the others), and it is still dealt once the four are full. The first
  gate had it in a slot: the bot takes it nearly every run, so it pushed out a passive his build needed and
  every monk lost wins (the novice 166 → 133 of 336 on seeds 1–48). The HUD's build strip keeps a tenth badge
  for it, after the four, faint with the card's icon until he has it (`buildSlots.ts`).
- **Tags** (docs/cards.md): One-Inch Strike `arms`, the stomp `kungfu`, Swift Wind `kungfu`. They count
  towards their tags like any passive.
- **Credit:** the strike and the wind raise hits already credited to their sources; the stomp's damage
  books to the build tally's `monk` row (`SRC_MONK`), which shows on the pause panel's build page.
- None of the three evolves anything (no `EVOLVE_PAIR`), so no Codex evolution cell changes.

## Where a player reads it

- **The card:** its name and its effect line ("Crits deal ×3.3 instead of ×3"), and a note under them
  in the quieter ink, "Kicker Monk only" (`monk.cardOnly`). It skips the one-line blurb every other new
  passive carries, so the note fits the card face's three lines; its level steps read like any passive's
  ("Crit damage ×3.3 → ×3.6").
- **The Codex** (Synergies view): the card sits in its tag's cell with the rest; in the tag's detail its
  name carries its monk, "Swift Wind (Little Novice)" (`monk.codexOnly`).
- **Monk select** (the lobby's monk panel): each row gets a line under his kick and stats, with the
  card's icon: "Own card: Heavy Stomp — Every 1.5s: 30% damage around you, shoving enemies away" (`monk.own`), and his lean row of icons
  starts with the card.

## Balance

The numbers that came out of the runs (tables in docs/changelog.md "Engine 68"):

- **The cards:** One-Inch Strike +30 % of a hit on a crit a level (×3.3 at level 1, ×4.5 at 5); the stomp 30 % of
  a hit a level every 1.5 s; Swift Wind +8 % a level while he moves and +10 % longer untouchable a level.
  The first numbers (40, 35, 10 + 25) rose the gate 2 % on top of the stats below; the novice's wind guard
  at 20 % lifted his chapter 16 by 12.
- **The stats:** with his stomp the fat monk cleared the journey first by far, so his health +50 % is now
  +20 %; the kicker, whose crit card is the narrowest, had single-digit chapters 5 and 8 while the fat monk
  won 10 of 96 there, and gets health +15 %.
- **The journeys** (chapter-20 clear, median day, casual / skilled): engine 67 kicker 64/42, fat 39/30,
  novice 47/25, a spread of 25 and 17 days; engine 68 kicker 53/33, fat 42/32, novice 40/23, a spread of
  13 and 10. The bot gate's summed wins fell 4.7 % (960 → 915), within the gate.
- **Not fixed: the novice's chapter 12** (1 and 2 of 96 on engine 67, 0 and 0 on engine 68). More health, a
  longer guard and a boss-heavy kick share all left it at 0–1: the chapter's Bell spirit is one big body his
  dash bounces off, and the bot reaches it on the gear it had at chapter 11. The journeys show no wall: the
  novice spends 0–7 days on chapter 12 (casual 1 4 2 7 4, skilled 3 2 1 3 0), the kicker 1–5, since the
  journey buys gear and training there. Left for the chapter's own tuning rather than the monk's.
