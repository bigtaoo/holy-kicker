# Holy Kicker — cards and synergies (G1, engine 65)

**Status: built** (engine 65, 2026-12-11); reviewed 2026-12-10. This page is the as-built record
of the six cards, the tags and the synergies; [content.md](content.md)'s "Spells", "Passives" and
"Build in a run" describe the engine-64 cards and link here. Where the build differs from the design
below, "As built" at the end says how.

## Why

Engine 64 has 11 spells and 8 passives. Every evolution is a fixed pair (one spell, one passive),
and nothing else ties two cards together: a level-up is "the best number on the table", and two
runs with different spells feel alike once both are evolved. G1 adds six cards and a **tag** on
every spell and passive; holding enough cards of one tag lights a **synergy**. Picks start to mean
"I am building fire" instead of "highest score".

Goals, in order:

1. A pick can be read as a direction: the card shows its tags and what it would light.
2. Win rates per chapter do not move up as a whole (bot table below); the gain is variety, not
   power.
3. The three monks' leans (`MONK_LEAN`) each point at a tag, so a monk's kick and his build agree.
4. The first run plays as it does on engine 64.

## Tags

Six tags. A card carries one or two. **The count of a tag is the number of different spells and
passives the hero holds that carry it, at any level** (an evolved spell still counts once). Tiers
light at **2** and **4**, and stay lit for the run (nothing is ever lost: cards are never removed).

| Tag | en / zh-CN | Glyph (art) | Theme |
|---|---|---|---|
| `fire` | Fire / 火 | a flame | incense, bombs, lamps |
| `thunder` | Thunder / 雷 | a zigzag bolt | the vajra's thunder, wrath |
| `light` | Light / 佛光 | rays round a disc | the Buddha's light, the lotus, wisdom |
| `arms` | Arms / 法器 | a cymbal over a blade | thrown ritual tools: cymbals, talismans, knives |
| `kungfu` | Kung Fu / 功夫 | a fist | Shaolin's named skills: Golden Bell, Iron Head, Arhat Legs, Lion's Roar |
| `guard` | Guardians / 护法 | a lion's paw | helpers who fight beside the monk (the new summons) |

Light, Arms, Kung Fu and Guardians are world words: they go into both themes' tables
(`i18n/monk/`, `i18n/corgi/`); the corgi gets its own (e.g. Laser, Gear, Paw-fu, Drones). The
glyphs carry no characters (content.md "International players").

## Card table

Spells are 14 (11 + 3), passives 11 (8 + 3). **New** rows are G1's. Sutra cards (*) are only in a
run that has their sutra, as today.

### Spells

| Spell | en / zh-CN | Tags | Pairs with | Evolution |
|---|---|---|---|---|
| `palm` | Buddha Palm / 如来掌 | light | Wisdom Eye | Mountain Palm |
| `bolt` | Vajra Bolt / 金刚雷 | thunder | Wrath | Endless Chain |
| `incense` | Incense Ring / 香火阵 | fire | Alms Rice | Healing Incense |
| `bell` | Golden Bell / 金钟罩 | kungfu | Iron Head | Golden Body |
| `cymbal` | Flying Cymbals / 飞钹 | arms | Arhat Legs | Cymbal Wheel |
| `lotus`* | Lotus Steps / 莲步 | light | Karma | Lotus Path |
| `halo`* | Halo Beam / 佛光 | light | Focus | Boundless Light |
| `roar`* | Lion's Roar / 狮子吼 | kungfu, thunder | Focus | Thunder Roar |
| `talisman` | Binding Talismans / 降魔符 | arms | Calm Mind | Heavenly Seal |
| `bomb` | Thunder Fire / 霹雳火 | fire, thunder | Wisdom Eye | Thunder Rain |
| `knives` | Blade Circle / 戒刀阵 | arms | Wrath | Thousand Blades |
| **`lions`** | **Temple Lions / 护法石狮** | guard | Demon-Quelling | **Golden Lions / 鎏金狮** |
| **`wooden`** | **Wooden Men / 木人桩** | guard, kungfu | Temple Vow | **Wooden Lane / 木人巷** |
| **`lanterns`** | **Sky Lanterns / 天灯** | fire | Lamp Oil | **Lantern Festival / 万盏天灯** |

### Passives

| Passive | en / zh-CN | Tags | Per level *(tune)* | Evolves |
|---|---|---|---|---|
| `calm` | Calm Mind / 禅心 | light | spell cooldown −8 % | talisman, beads |
| `iron` | Iron Head / 铁头功 | kungfu | max health +15 % | bell, staff |
| `legs` | Arhat Legs / 罗汉腿 | kungfu | move speed +8 % | cymbal, ball |
| `eye` | Wisdom Eye / 慧眼 | light | area +10 % | palm, bomb |
| `rice` | Alms Rice / 斋饭 | fire | regen 0.4 % health/s | incense, fish |
| `wrath` | Wrath / 怒目 | thunder, arms | crit chance +7 % | bolt, knives |
| `karma` | Karma / 善缘 | guard | XP +12 %, pickup radius +20 % | lotus, bowl |
| `focus`* | Focus / 定力 | arms | duration +10 %, guard after a hit +20 % | halo, roar |
| **`oil`** | **Lamp Oil / 灯油** | fire | **spell damage +7 %** (new stat `spell`) | lanterns |
| **`quell`** | **Demon-Quelling / 伏魔** | thunder, guard | **spells deal +10 % (of their full damage) more to elites and bosses** (new stat `big`: `SPELL_CAST.bigPercent` 50 → 100 at level 5) | lions |
| **`vow`** | **Temple Vow / 护法愿** | guard | **summons +15 % damage and attack 8 % more often** (new stat `summon`) | wooden |

The old rule "each passive evolves two things" holds for the old eight; each new passive evolves
one new spell, and its tag is its second reason to be taken. Demon-Quelling is also the first card
that answers the boss directly (the R2 note: the novice in chapter 12 loses at the carp and after
the turtle).

### Tag counts

| Tag | Spells | Passives | Total | Without sutras |
|---|---|---|---|---|
| fire | incense, bomb, lanterns | rice, oil | 5 | 5 |
| thunder | bolt, bomb, roar* | wrath, quell | 5 | 4 |
| light | palm, lotus*, halo* | calm, eye | 5 | 3 |
| arms | cymbal, talisman, knives | wrath, focus* | 5 | 4 |
| kungfu | bell, roar*, wooden | iron, legs | 5 | 4 |
| guard | lions, wooden | karma, quell | 4 | 4 |

Every tag reaches tier 2 without a sutra; Light's tier 4 needs Lotus Steps or Halo Beam (a sutra's
reward, on purpose: Light's tier 4 rewards standing still, which Halo Beam is built for).

### The new spells

All three are the hero's: warm colours (sandstone and gold, warm wood, red-orange paper), never on
the enemies' cold palette (art-direction.md). The summons cannot be hit, block nothing but the
horde, and are not targets for any aim (like the map's props).

**Temple Lions / 护法石狮** — `count` stone lions trot at the hero's side (160 from him). Each
pounces on the nearest enemy within 700 every `cooldown` (a 0.35 s leap), landing a blast of
`radius` at `damage` %; the elite and the boss take the spells' share (`bigPercent`), as with
every spell. Bodies only: no gem, no hit box.

| Level | 1 | 2 | 3 | 4 | 5 | Golden Lions |
|---|---|---|---|---|---|---|
| lions (`count`) | 1 | 1 | 2 | 2 | 3 | 4 |
| pounce every (s) | 1.6 | 1.4 | 1.4 | 1.2 | 1.0 | 1.0 |
| blast radius | 140 | 150 | 160 | 170 | 180 | 200 |
| damage % | 90 | 100 | 100 | 110 | 130 | 150 |

Golden Lions (with Demon-Quelling): four gilded lions; a lion whose pounce fells a mob pounces again
at once, at most twice more in a row.

**Wooden Men / 木人桩** — every `cooldown` the hero plants `count` Shaolin training dummies 220
from him toward the densest crowd within 600 (else ahead of him). Each stands `life` seconds, solid
(mobs and heroes walk round it, as round the snow map's ice pillars), and spins its arms: every
0.5 s each enemy within `radius` takes `damage` %. A dummy rises with a hop and sinks into the
ground when its time runs out.

| Level | 1 | 2 | 3 | 4 | 5 | Wooden Lane |
|---|---|---|---|---|---|---|
| dummies a cast (`count`) | 1 | 1 | 1 | 2 | 2 | 3 (in a row) |
| every (s) | 6 | 6 | 5 | 5 | 4 | 4 |
| stands (s, `life`) | 4 | 4.5 | 4.5 | 5 | 5 | 5 |
| spin radius | 160 | 170 | 180 | 190 | 210 | 230 |
| damage % per spin | 50 | 50 | 60 | 60 | 80 | 90 |

Wooden Lane (with Temple Vow): three dummies in a row across the crowd's way; each draws the mobs
within 300 toward it (40 units/s, not the elite nor the boss) and bursts when it sinks, 200 % within
260.

**Sky Lanterns / 天灯** — every `cooldown` the hero lets `count` paper lanterns rise; each drifts
for 1 s to a different crowd within 800 (the palm's densest-group pick, `SPELL_CAST.palmPicks`)
and drops, leaving fire of `radius` that burns for `life` seconds, every 0.5 s at `damage` %.

| Level | 1 | 2 | 3 | 4 | 5 | Lantern Festival |
|---|---|---|---|---|---|---|
| lanterns (`count`) | 1 | 2 | 2 | 3 | 3 | 5 |
| every (s) | 3 | 3 | 2.6 | 2.6 | 2.2 | 2.2 |
| fire radius | 150 | 150 | 170 | 170 | 200 | 240 |
| burns (s, `life`) | 2 | 2 | 2.5 | 2.5 | 3 | 3 |
| damage % per burn | 40 | 40 | 50 | 50 | 60 | 60 |

Lantern Festival (with Lamp Oil): five lanterns, and each lands with a blast of 150 % before its
fire.

All three use the existing `SpellLevel` row (`cooldown`, `count`, `radius`, `life`, `damage`), so
they need no new row shape; their fixed numbers (follow distance, pounce reach and leap, planting
distance, drift time, the evolutions' extras) go into `LIONS`, `WOODEN`, `LANTERNS` beside `BOMB`
and `KNIVES` in `engine/content.ts`, and the evolutions' extras into `EVOLVE`.

## Synergy table

Tier 2 is the same for every tag: **the tag's spells deal +15 %** (a spell with two lit tags gets
both: Thunder Fire with Fire and Thunder lit deals +30 %). Tier 4 adds a mechanic, as an
evolution does. Passives count toward a tag but deal no damage themselves.

| Tag | Tier 2 (2 cards) | Tier 4 (4 cards) |
|---|---|---|
| Fire | fire spells +15 % | a mob a fire spell fells **bursts into flame**: 60 % within 120 (a burst's own kills do not burst again) |
| Thunder | thunder spells +15 % | thunder spells' hits **stun mobs 0.4 s** (a mob is stunned at most once every 1.5 s; not the elite, not the boss) |
| Light | light spells +15 % | **in Zen, light spells recharge 30 % faster** (Halo Beam turns 30 % faster); ties into Stillness |
| Arms | arms spells +15 % | arms spells hit **the elite and the boss at full damage** (not `bigPercent`'s 50 %) |
| Kung Fu | kung fu spells +15 % | the **Holy Kick fills 25 % sooner** (`KICK.full` 40 → 32 for this hero) **and hits 30 % harder** |
| Guardians | guardian spells +15 % | summons **+30 % damage**, and every mob a summon fells **heals the hero 0.3 %** of his health |

Every number lives in one table, `SYNERGY` in a new `engine/synergy.ts` (tags per card in `TAGS`,
thresholds `[2, 4]`), read where it applies:

- tier 2: in `combat.ts` `damage()`, from `s.credit` (the tally already knows which spell a hit
  comes from), so no spell system changes for it;
- Fire's burst in `downMob` (credit is a fire spell, the burst is credited to the same spell);
- Thunder's stun in `damage()` beside the Stunning Bell's;
- Light's faster recharge where spell cooldowns tick (`systems/spells.ts`), with `inZen`;
- Arms' full share where `bigPercent` is applied;
- Kung Fu in `kick.ts` (`fullOf(p)` in place of `KICK.full`) and the kick's damage;
- Guardians in the two summon systems.

## Monk leans

Each monk's lean gets the new card of its tag, so a monk's kick, his lean and a tag line up
(`MONK_LEAN`, the bot's `MONK_WANT`, the monk panel's list):

| Monk | Lean today | Adds | His tag |
|---|---|---|---|
| Kicker | Wrath, Thunder Fire, Wisdom Eye, relic | Demon-Quelling | Thunder (crits, boss blows) |
| Fat Monk | Golden Bell, Buddha Palm, Iron Head, Halo Beam, Lion's Roar | Wooden Men | Kung Fu (near-field) |
| Little Novice | Arhat Legs, Lotus Steps, Incense Ring, Alms Rice | Sky Lanterns | Fire (sows fire as he runs) |

Temple Lions, Lamp Oil and Temple Vow stay out of every lean.

Engine 68 puts each monk's own card (docs/monk-personality.md) at the head of his lean: One-Inch
Strike (`inch`, arms) for the kicker, Heavy Stomp (`stomp`, kungfu) for the fat monk, Swift Wind
(`wind`, kungfu) for the novice. `cardPool` deals each to its monk only, so the tag counts above stay
those of the shared pool; a monk's own card adds one to his tag's count.

## The pool, the first run, the opening

- All six new cards are in the level-up pool from the start, on every monk, **except on a first
  run** (`RunConfig.firstRun`): there the pool is engine 64's, so the fixed deals
  (`FIRST_RUN_DEALS`) and seed 146 play exactly as they do now. New ids go at the end of
  `SPELL_IDS` and `PASSIVE_IDS`, so the pool's order (and every draw on a run without them) keeps
  its shape.
- The opening deal (`OPENING_DEAL`) gets Temple Lions and Sky Lanterns: they show on screen at
  once. Wooden Men comes in through the fat monk's lean (`openingSpells`).
- No inscriptions or forms for the new cards (the ten inscriptions stay as they are).
- The tally (`SOURCES`) gains the three spells; run_end's `dealt` / `felled` lines name them.

## Showing it

- **Level-up card** (`ui/hud/` cards): one or two tag chips under the icon, each a glyph and the
  count the pick would make with the next threshold (`2/4`); a chip whose pick would light a tier
  glows gold and the card's foot line names the tier ("Fire II"). Chips sit inside the card's
  existing frame: no new card height, both layouts.
- **Build page** (pause Build tab, results Build tab, `buildPage.ts`): a row of the six tag chips
  above the damage rows, each with its count and two pips for the tiers; a tap (hover on desktop,
  focus ring on a pad) shows both tiers' lines with the lit one in gold. Landscape puts the row
  beside the header, as the passives sit now.
- **A tier lighting**: a short toast under the wave banner ("Fire II — fire spells +15 %") with the
  tag's glyph and a temple gong; no full-screen effect (no-fullscreen-fx rule).
- **HUD build strip**: unchanged (the nine-icon limit); the tag chips live on the cards and the
  build page.
- **Codex**: 19 entries (14 spells and 5 relics; the three new evolutions); each detail lists its
  tags. A new Codex page, "Synergies", lists the six tags, their cards and both tiers, never
  hidden.
- **Analytics**: run_end adds `tags` (each lit tag and its count, most first, e.g. `fire4,thunder2`;
  docs/events.md).

## Art, sound, text

- **Art** (thick outline, flat colours, one hard cel shadow; warm, the hero's side): icons for the
  3 spells, their 3 evolutions and the 3 passives in the icons sheet; 6 tag glyphs; world sprites:
  a stone lion (sit, run, leap: baked frames like the mobs), a wooden man (body plus arms turned at
  runtime), a sky lantern and its fire patch (the incense ring's fire as a base). WebP twins where
  the sheets have them.
- **Sound** (`soundCues.ts`, rate-limited like the others): lion pounce (stone thud and a growl),
  wooden man (wood clacks as it spins, a thunk as it rises), lantern (a paper whoosh, fire on
  landing), a tier lighting (a temple gong).
- **Text** (`t()`, en the source, all 15 languages): the 6 card names and their one-line effects
  with numbers, the 3 evolution names and lines, the 6 tag names and 12 tier lines, the toast, the
  Codex page; world words in both themes' tables.

## The bot

- **Habit** (`engine/bot/bot.ts` `cardScore`): `TAG_WANT` 5 for each held card that shares a tag
  with the offered one (at most 3 counted), and `TIER_WANT` 10 more when the pick would light a
  tier; both inside `choose`'s 0–24 noise, as `MONK_WANT` is, so the hint leans without deciding.
  `cardHabit.ts`: a new passive whose pair is missing is no longer banned if it would light a tier.
  Nor is the monk's own card (engine 68, docs/monk-personality.md): it pairs with nothing, and the
  ban threw away the run's perk.
- **Proof** (the changelog gets the table): wins of 24, casual / skilled, kicker · fat · novice, on
  chapters 1, 3, 5, 8, 12, 16 and 20, engine 64 against 65, the same seeds and chapter gear (the R2
  table's shape), plus the journey's median day for chapter 20 per monk. **Pass**: the table's
  summed wins within 5 % of engine 64's and no chapter's cell up by more than 3; journey medians
  within 10 %. Also the share of runs that light any tier 4, and of each tag, so no one tag
  dominates.
- **Result** (2026-12-11): wins within the rule over 48 seeds a cell, after the draw's pair tickets
  ("As built"); the kicker's and the novice's journeys too (day 59.5 and 44 against 61 and 45). The
  fat monk's journey is slower, day 34.5 against 25.5, still the quickest monk; docs/changelog.md
  "Engine 65" has the table and the levers.
- **Levers if wins go up**, in order: tier 2 from +15 % to +10 %; Fire's burst 60 → 40 %;
  Thunder's stun 0.4 → 0.25 s; the summons' damage. If wins go down (a thinner pool: 25 cards for
  the same 8 slots means fewer evolutions; the sutra runs showed this, playtests.md "Spells"): tier 2
  up, or new cards' damage up.

## Engine

- `ENGINE_VERSION` 65; engine 64 frozen for the server's old engines with its recorded replay;
  golden hashes re-recorded; docs/changelog.md "Engine 65".
- New state: per hero the lions (position, leap timer, target), the wooden men (position, life,
  spin timer) and the lanterns in flight and fire patches; per mob a stun cooldown for Thunder
  tier 4. Integers only, as everywhere.
- New stats `spell`, `big`, `summon` in `STATS` (gear never gives them).
- Tests: tag counts and tier thresholds, each tier's effect, each new spell and evolution, the
  first run unchanged (the pool and the first deals on seed 146), the bot's tag want.

## As built

What the build changed from the design above, after review:

- **Guardians tier 4's healing has a ceiling**: a summon's kill heals 0.3 % of the hero's health,
  at most 1 % a second (`SYNERGY.guardHealCap`, per mille), so a late screen full of summons
  cannot make him undying.
- **Thunder's stun never touches the elite or the boss** (tested in `engine/synergy.test.ts`).
- **The numbers G2 tunes are table rows**: Arms tier 4's share of the elite and the boss is
  `BIG_SHARE.armsFull` beside the plain `BIG_SHARE.base`; Demon-Quelling's bonus on them is its
  passive's row.
- **Level-up card**: the chips sit at the foot of the card's text (glyph, tag initial and the count
  the pick makes, `2/4`), gold when the pick lights a tier; no extra foot line. Text at least 48 in
  both layouts. On a card too short for its lines (the narrow screens) the teaching note ("Evolves at
  Lv.5 with …") goes first, before the effect lines shrink; the medallion's small icon still names the
  pair.
- **Build page**: a Synergies section of six chips (glyph and count, gold once a tier is lit) and,
  under it, the line of each lit tier in gold; lines wrap rather than shrink below 48. No tap to
  show the unlit tiers: the Codex's Synergies page lists them all.
- **A tier lighting**: the toast under the wave banner with the temple bell (`bell`) the shrine's
  altar already rings; no new gong sample.
- **Codex**: a Synergies page (a tag picker, the tag's cards, both tiers), reached from the Codex's
  view switch like the enemies.
- **The evolving passive gets two tickets in the draw** (`PAIR_DEAL`, outside a first run): with
  25 cards in place of 19 the passive a held spell evolves with came up less often, the bot evolved
  1.3 times a run in place of 1.7, and engine 65 won 226 of engine 64's 262 on the bot table. Tier 2
  at +25 % and +35 % won no more (222, 226): the loss was evolutions, not synergy strength, so tier 2
  stays +15 %. Two tickets bring the sum back (498 of 501 over 48 seeds a cell); three against two fell
  short (452). The table, the tier shares and the journey: docs/changelog.md "Engine 65".
- **Fire lights tier 4 most** (21 % of runs from chapter 3, the next tag 7 %): five fire cards are in
  every run and Sky Lanterns is in the opening deal. Left as it is; the first lever if it becomes the
  one build is Fire's burst 60 → 40 %.
