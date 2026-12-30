# Run variety (G3, engine 67)

Every chapter run past the first is a little different from the last: wayside sites to walk into
(a merchant, a blood altar, a trial bell), a curse stele that trades a harder run for copper, and
elites that may carry an affix from chapter 3 on, with three new affixes. Status: **built** (engine
67, 2026-12-12), tuned by the bot proof below.

## Where it plays

`RunConfig.variety?: boolean`, set by the client (`game/runSetup.ts`) for a chapter run, normal or
hard, that is not:

- a first run (`firstRun`): a new player's first run plays exactly as engine 66;
- a challenge (daily, weekly) or the season trial: everybody plays the same seed for a board, and
  their rewards are milestones, not wave copper;
- the arena or the sandbox (`waves === 0`).

The engine also refuses it with `firstRun`, `arena` or `waves === 0` (`varietyOn(config)`), so a hand-made
config cannot sneak it in. With the flag absent, a run plays and hashes exactly as engine 66: the state's
new `variety?` field is left out, affixes roll from the old four, and nothing draws from a stream.
The flag rides in the replay's config like `firstRun`, so a replay plays its run again as it was.

| | chapter 1 (not the first run) | chapters 2–5 | act 2 (6–10) | acts 3–4 (11–20) |
| --- | --- | --- | --- | --- |
| wayside sites | yes | yes | yes | yes |
| curse stele | no | yes | yes | yes |
| elite affixes | none | 60 % one | one | the act's one as now, 50 % a second |

## Wayside sites

On waves 23 and 38 (none of them a shrine, elite or boss wave; a wave past the chapter's last is
skipped, and a site never rises on an elite, mid-boss or boss wave) a site appears
`VARIETY.site.near` (650) from the hero, on a random side, drawn from a bag of the three kinds so a
run meets two different ones (drawn from `s.ai`). Two sites, and none early: a third on wave 8 lifted
the bot's wins 3.3 % over engine 66, its pick compounding longest (see Proof). It stays `VARIETY.site.life` (35 s) or until
used; standing in its ring (`radius` 170) for `VARIETY.site.need` (0.8 s) opens it. A site keeps near
the hero like the map props: left more than `MAP_RULES.far` behind it comes back ahead.

1. **The wandering merchant** (monk: 云游商人 / Wandering Merchant; corgi: a supply drone). Opens an
   offer of two wares and *Walk on*. Wares, drawn two of three: *Healing tea* (50 % health),
   *Kick wine* (the Holy Kick's charge full), *A spare reroll* (one more card reroll). Each costs
   `VARIETY.merchant.price` waves of copper (3, the tea 2), its card showing the price in copper,
   taken from the run's copper at the results (never below 0). The bot buys the tea when under 60 %
   health, else the kick wine. (A fourth ware, *a sutra page* giving a level's pick, was cut: with
   copper no cost inside the run, the bot bought it every time and the free picks lifted its wins.)
2. **The blood altar** (血祭坛 / Blood Altar). Offers *Give blood* (lose 50 % of the current health,
   never to below 1, then a level's pick) and *Walk on*. The bot gives blood over 70 % health.
3. **The trial bell** (试炼钟 / Trial Bell). Ringing it starts a timed trial at once, one of two
   (`VARIETY.trial`): *Fell 40 foes in 20 s* or *Take no blow for 15 s*. A HUD bar counts it down;
   winning gives 3 waves of copper (only copper: a pick on top lifted the bot's wins), losing gives
   nothing. While a boss or mid-boss stands the bell cannot be rung and a running trial is paused and
   its bar hidden: the boss comes first. The bot rings any bell it passes (calm, seeking styles walk
   to it like to the altar).

Health given, wares bought and trials won are events (`{type:'wayside', kind, result}`) and counted
in the state for the results: `variety.copper` (waves of copper, + won, − spent).

## Curses

On waves 12 and 32 of a chapter from 2, a curse stele rises near the hero like a site (same ring,
same life). Walking in offers two curses drawn from the six (from `s.ai`, not one already taken) and
*Walk on*. A curse holds to the run's end; the results pay `curseWavePercent` (50 %) of a wave's
copper for every wave cleared after it was taken, for each curse held (`variety.curses`: ids and
waves), all of it at most `curseCapPercent` (60 %) of the waves' own copper (`cursePay` in
`meta/progress.ts`; the copper table is in docs/economy.md "Run variety"). Numbers in `VARIETY.curse`
(engine) and `curseWavePercent`, `curseCapPercent` (`balance.json`).

| curse | rule |
| --- | --- |
| Iron flesh | mobs +30 % health |
| Sharp fangs | blows the hero takes +25 % |
| Swarm | the horde +25 % mobs |
| Restless dead | mobs walk 15 % faster |
| Withering | the hero's healing halved |
| Marked | every elite carries one more affix |

The bot: casual walks on; skilled takes the curse it fears least (Marked, then Restless dead, then
Swarm; `engine/bot/siteSense.ts`) when over 70 % health and wave ≤ 32, so the table below prices it in. Curses are never on a first run, a
challenge or the arena (see above).

## Elite affixes

With `variety`, elites roll an affix from chapter 3 (table above; the chances in `VARIETY.affix`).
From act 3 an elite keeps the act's own one of the old four, drawn exactly as without variety, and
may roll one more from all seven (`systems/affixes.ts`); bosses and mid-bosses keep act 3's two. Three new affixes join the four
(appended to `AFFIXES`, so the masks of the old four keep their bits; runs without `variety` roll
from the first four only):

- **Frost** (a cold cyan badge): the hero walks at 75 % within 280 of it.
- **Mending** (a teal-green badge): it regains 1.5 % of its health a second once it has not been
  hit for 2 s.
- **Blink** (a pale violet badge): every 6 s, when the hero is over 500 away, it marks a circle
  beside him and appears there 0.9 s later (the circle fills over that time, so it reads for at least
  0.8 s).

Numbers in `AFFIX` (`engine/acts.ts`), drawn badges in `game/affixBadge.ts` like the four.

## Tables

- `engine/variety.ts` (new): `VARIETY` (site waves, ring, life, kinds; merchant wares and prices;
  blood share; trials; curse waves and rules; affix chances), `varietyOn(config)`.
- `engine/acts.ts`: `AFFIX` gains `frostRadius`, `frostPercent`, `mendPerSecond`, `mendAfter`,
  `blinkEvery`, `blinkFar`, `blinkWarn`.
- `client/src/meta/balance.json`: `curseWavePercent`, `curseCapPercent`. The merchant's prices and the trial's prize
  are waves of copper, paid with `copperPerWave` and training's copper bonus like the altar.
- State: `SimState.variety?: { wave, site: Site | null, bag, curses: {id, wave}[], trial, copper, met,
  opened, affixes }`;
  plain numbers, no stream of its own (draws come from `s.ai`), so snapshots need no change.
- Card kinds `'wayside'` and `'curse'` beside `'shrine'`: no reroll, ban or skip, never auto-picked. Their ribbons:
  a wayside site's rose, a curse's night indigo (docs/art-direction.md).

## How it looks

- **On the field**: each site is a warm sticker (a coin, a blood drop, a bell, a red slip) bobbing
  over a gold ring on the ground, with an arc that fills while the hero stands in it, blinking through
  its last 5 s; code-drawn in `game/varietyView.ts`. A small arrow pinned to the screen's edge points to
  a site off screen (`game/edgePoint.ts`). The sites and the curse seals are warm; the enemies' new
  signs are cool: a frost elite's cyan ring on the ground at its slowing radius, a blink's pale violet
  circle filling where it will land.
- **The offer**: the card panel as for a shrine, with titles *Wandering merchant*, *Blood altar*,
  *Curse stele*; the merchant's says under its title that the wares are paid from this run's copper; a ware
  card shows its price in copper (the tea's also that a hero at full health has nothing to heal), a curse
  card its rule and its pay ("+n copper a wave from now on"). A hand no level dealt (a yard's free pick,
  the altar's, the shrine's insight) is headed *Bonus pick!* instead of *Level up!* (`runWatch.ts`).
- **The HUD** (`ui/hud/hudVariety.ts`): a trial's bar and count in the boss bar's row (portrait: it
  takes the build strip's row under the bead bar; landscape top centre), hidden while a boss stands;
  held curses as vermilion seals stacked up the right side; a word when a site appears ("A merchant
  waits nearby").
- **Results**: lines *Wayside: copper ±n* and *Curses: copper +n* beside the altar's.
- Both layouts checked by screenshot (portrait and landscape) for each site, the stele, a curse
  card, the trial bar and each new affix.

## Analytics

`run_end` carries `sites` (met), `opened`, `curses` (taken) and `affixes` (affixed elites met) on a run
with variety (`net/leaveProps.ts`, docs/events.md).

## Proof

The bot (casual / skilled, kicker · fat · novice, chapters 1, 3, 5, 8, 12, 16, 20) on engine 66 and
engine 67 with `variety` on, **96 seeds** (1–96): summed wins may rise by at most 1.5 % of engine
66's sum, and no cell by more than 5 wins. The sites' power (heals, kick charge, rerolls, the
altar's pick) is paid for by the affixes and the curses the bot takes.

The gate first stood at 48 seeds, summed wins not rising and no cell more than +3. Variants that
gave strictly less (the altar dealing two cards or one instead of a hand) came out above ones that
gave more, so a 48-seed sum carries about ±5 wins of noise and a single cell ±3: that gate failed
or passed on the draw. Doubling the seeds and gating the rise as a share (1.5 %) and a cell at +5
judges the change, not the noise. The first build failed it (485 → 540 wins on 48 seeds: the
merchant's sutra page and the won trial handed out free picks); both were cut. Three sites on waves
8, 23 and 38 then still rose 3.3 % on 96 seeds (963 → 995); dropping the earliest passed (963 → 960,
worst cell +4). The kicker's journey (seeds 1–5, 90 days) clears chapter 20 on the same median day
as engine 66 for a casual player (64) and a day later for a skilled one (42). The table is in
docs/changelog.md "Engine 67". Golden runs: the old ones keep their
hashes (no `variety`), and one more golden with `variety` on.
