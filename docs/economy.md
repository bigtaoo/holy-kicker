# Holy Kicker — economy

The two currencies, what earns and spends them, the robe dyes, the season trial, the offering
lamps, and ads and monetization. Split out of [design.md](design.md) on 2026-12-10 with the section
names kept, so `economy.md "Robe dyes"` finds its heading. Numbers marked *(tune)* are starting
values. In-app purchases now that dyes exist: not on iOS for now, decided by the dyes' use (2026-12-10,
design.md "Open questions").

## Economy

Two currencies only:

| Currency | Sources | Sinks |
|---|---|---|
| **Copper** | Run results (main), progress chests, daily tasks, weekly goals, the merit path, the season trial, patrol (small), events, gift codes, the return gift | Gear merges, training, copper chests, cloth dyes, the offering lamps |
| **Jade** (premium) | Achievements, progress chests, daily tasks, weekly goals, the merit path, the season trial, ads, events, gift codes, the return gift | Chests, patrol speed-up, monks (novice 300, fat monk 500), mineral and gold dyes |

The three live-ops sources (live-ops.md "Live ops") pay once or for a few days, never per run, and
none of them reaches the run:

- **Events** (`balance.json` `events`): a lantern track's ten steps pay 1200 copper, 45 jade and
  4 gear drops, then the event's robe dye (the Lantern Fair's Lantern dye); a bounty multiplies one
  lobby income (the results' copper or the patrol) by at most 200 %.
- **Gift codes** (`balance.json` `codes.max`): at most 5000 copper, 300 jade and 3 drops a code,
  whatever the operator typed; web and Playgama's catalog build only.
- **Return gift** (`balance.json` `back`): after 4–13 days away 400 copper + 20 jade, 300 copper +
  a drop, 30 jade + a drop; after 14 days or more 800 copper + 40 jade + a drop, 500 copper + a
  drop, 60 jade + 2 drops; at most one return per 14 days.

Smaller one-off sources sit with their features: the welcome week (live-ops.md "Retention"), the
daily-challenge milestones and streak and the weekly tiers (live-ops.md "Rewards"), the incense
altar's copper on map 1 (content.md "Map mechanics") and a relic's mastery, 50 jade once
(docs/mastery.md).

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
- **Yard stages** (in no release yet, `?stages`): a cleared yard pays as `stages.yardWaves` open-field waves in copper, xp and
  drops, a lost stage the yards it cleared; its doors add to the copper or take from it as a chapter run's sites do ("Run variety"),
  the Coin and a won Bell a yard's (4 waves), the Stele half a yard's for every yard cleared under it, the altar's mark half a yard's,
  the Merchant's wares −2 or −3 waves each; a stage's chest is paid by the tap on the lobby's path, grit
  belongs to the first uncleared stage alone (docs/yard-design.md section 9, `client/src/meta/stageSettle.ts`).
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

### Run variety (engine 67)

A chapter run past the first (docs/run-variety.md) moves the run's copper three ways, all in waves of
copper (`copperPerWave`, with training's copper bonus):

- **The merchant** takes 2 (tea) or 3 (kick wine, a spare reroll) waves a ware; a run's two sites are two
  different kinds, so it meets at most one merchant of two wares: at most 6 waves, and the run's copper never goes below 0.
- **A won trial bell** pays 3 waves.
- **A curse** pays `curseWavePercent` (50 %) of a wave for every wave cleared after it was taken; all the
  curses together at most `curseCapPercent` (60 %) of the run's own wave copper. A chapter run has two
  steles (waves 12 and 32), so a full clear with both curses earns 29 waves, under the cap's 30: the cap
  does not bind with today's numbers and is there so a later stele or a longer hold cannot double a run.

A full clear (50 waves), before training and the ad's doubling, progress chests not counted; the
typical wayside is a merchant's two wares bought (−5 or −6 waves) and a bell won (+3), about −2 waves:

| run | chapter 5 (30 a wave) | chapter 12 (65 a wave) |
| --- | --- | --- |
| engine 66 | 1500 | 3250 |
| engine 67, curses walked past | 1440 (−4 %) | 3120 (−4 %) |
| engine 67, one curse from wave 12 | 2025 (+35 %) | 4388 (+35 %) |
| engine 67, both curses (12 and 32) | 2310 (+54 %) | 5005 (+54 %) |
| the cap (60 % of the waves' copper) | 900 at most from curses | 1950 at most from curses |

A run that takes no curse earns a little less than before (the merchant's goods are bought with the
run's copper); a player who takes both curses and still clears earns half as much again, which pays for
a run that is clearly harder (the bot proof in docs/changelog.md "Engine 67"). A lost run's curse pay
stops at its last wave.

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

#### As stages (built, off)

When the run becomes 100 short stages ([yard-design.md](yard-design.md) section 9), the trial is that hard chapter's five
stages, behind the same switch as the lobby's path (`client/src/meta/stagesLive.ts`; `?stages` in a development build).
With the switch off nothing above changes. With it on:

- **Stage by stage.** Each run is one stage, opened by winning the one before; a lost one is simply tried again. Start
  names the stage it plays (`H1-3`); once all five are won it plays the fifth again, for nothing. The mutator,
  no revives, the player's own loadout and the season stay.
- **Milestones** move from waves 20, 35 and 50 to stages 2, 4 and 5 (`stage` in `balance.json` `trial.steps`): the end of
  the first mid-boss, the second and the boss. Each pays what its wave paid, once: the season's total is the same.
- **What the open field reached counts**, for a season that is half over when the stages ship: wave 20 as stage 2, wave 35
  as stage 4, the clear as stage 5 (`trialStagesWon`). Nothing paid is paid again.
- **The save** keeps the season's stages won in `trial.stages` (version 11, left out while none is); the old best wave
  stays beside it. Merging takes the more stages of one season. A stage counts only as the next one of the season it
  ends in, so one begun before the season turned cannot skip any.
- **Which chapter** is read afresh for each run, as before: a hard chapter cleared on the path in mid-season moves the
  trial's later stages a chapter on, and the stages won stay won.
- **What the player sees**: the page says how many of the five stages are won, the HUD Trial and the yard, the lobby's hard
  path the trial's line at its foot. A trial stage touches neither the path nor its stars and still ends back on the
  Trial page. One closed halfway is offered at the next launch like a path stage, by its yard, and goes on or is given
  up as the trial's.
- **On the server** its `run_end` carries `trial` and `stage`: a row of its own among the stages (`H1-2 trial`), out of the
  boards and the first clears.

Bot win rates, the elites mutator's in every stage among them: [yard.md](yard.md) "The season trial's stages".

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

## Ads and monetization

| Placement | Where | Note |
|---|---|---|
| Revive | Run | Once per run |
| Double results | Results, and beside the copper on a won yard stage's strip (docs/yard-design.md section 9; in no release yet) | Main revenue |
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
  (`docs/ios.md`; the free merit path is built: live-ops.md "Retention"); IAP on WeChat needs a licence check first.
- The kept CrazyGames build still knows Basic Launch, which serves no ads: there the rewarded
  offers pay out without one, like the ad-free card, until Full Launch turns the ads on
  (`docs/store.md`).
