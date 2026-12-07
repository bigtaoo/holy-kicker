# Content roadmap

What content is planned next, how far each piece has got, and what it waits on. This page links
the detailed plans; it does not repeat them. When an item ships, move it to
[changelog.md](changelog.md) and fix its status here.

Status words: **built** (in `main`), **proposed** (written down, not built), **open** (named as a
goal, with no plan in the repo yet). "Not recorded" means the repo has no plan for that part. Read
it as a gap to fill, not as a decision.

State on 2026-12-07: `ENGINE_VERSION` 58 (`engine/Engine.ts`). Five maps play in turn over twenty
chapters (docs/content.md "Maps"). The corgi theme is frozen (docs/reskin.md "Frozen"), so new
art is drawn for the monk only. New world words still go into both themes' string tables.

## The decision that blocks the most: the Holy Kick

The kick is built as a dev-only prototype (`?kick`, docs/kick-prototype.md). It has not been
played by hand yet (step 3 there). Its bot numbers are recorded: about 14 % of the damage and
about 6 more arena waves. Whether it stays decides:

| What | If the kick stays | If it goes | Where |
| --- | --- | --- | --- |
| Logo and title screen | the ball in mid-kick; PLAY carries the ball | the name needs a look of its own | docs/art-direction.md §12 |
| The HUD's one action | the kick's charge as a ring of beads with a lantern | no action button | art-direction §12, §13 "HUD" |
| Monk-exclusive mechanics | built on the kick (one kick for all, or one per monk) | something else, not recorded | kick-prototype "Open questions" |
| Cover and store video | open on a kick chain | unchanged | art-direction §12; docs/store.md |
| Locking the theme bible | step 1 of its order of work | the same | art-direction §15 |

Next step: play ten arena runs with `?direct&arena&kick`, then keep, rework or drop it
(kick-prototype "Steps" 3–4). Dropping it costs nothing, because only `?kick` runs have it. Keeping
it for chapters means an `ENGINE_VERSION` bump (on a Monday, [release.md](release.md)), a bot check
on chapters 1, 3 and 5, and the arena curve giving back the waves the kick adds.

## The items

| # | Item | Status | Depends on | Plan |
| --- | --- | --- | --- | --- |
| 1 | Late-game mobs against kiting | proposed | an engine bump on a Monday; monk art only while the corgi is frozen | docs/content.md "Proposal: three late-chapter kinds" |
| 2 | Map mechanics | open (props: proposed) | the art direction's world section; nothing in the engine yet | art-direction §11; not recorded beyond props |
| 3 | Four new bosses | open | boss rigs (cutout skeletal); the chapter→boss table | not recorded |
| 4 | Monk-exclusive mechanics | open | **the Holy Kick decision** | kick-prototype "Open questions"; docs/content.md monk table |
| 5 | Icons and motifs | proposed | the palette tokens through `COLORS` (art-direction §15 step 4) | art-direction §6, §7 |
| 6 | Screen-by-screen redo | partly built | the kick decision (title, HUD); the screen studies | art-direction §13, §15 |
| 7 | In-run visuals | partly built | the icons for the HUD; the rule of no full-screen effects | art-direction §11, §13 "HUD" |
| 8 | Economy and long-term goals | partly built | jade sinks before jade packs | docs/mastery.md; docs/design.md "Ads and purchases" |
| 9 | Live-ops features | partly built | the server (challenges, boards, kill switch, experiments) | not recorded beyond what is built |

### 1. Late-game mobs against kiting — proposed

From chapter 6 the chapters replay the five maps with the same mobs, only tougher. Circling the
horde still clears everything. The proposal adds three kinds, one at a time from chapters 11, 13
and 16:

- the trail serpent, against circling;
- the fuse ghost, against standing in a crowd (the first zone that also hurts mobs);
- the mask dancer, against running one way.

- Depends on: new `MobKind`s and `CHAPTER_MOBS` entries plus an `ENGINE_VERSION` bump, shipped on
  a Monday. Baked frame loops (`tools/bake_mob.py`) for the monk. The proposal also asks for corgi
  versions, which wait while the corgi is frozen.
- Done when: `npm run balance` on chapters 11–20 shows the moving bots losing no more than a few
  runs while the circling and `straight` bots lose more, and `npm run journey` still clears around
  day 60.
- Lesson already learned: on 10-21, a horde that spread out to flank cost the moving bot 20–30 %
  of its kills, and was dropped.
- Open: codex entries for the three (likely yes); whether hard mode brings them earlier.

### 2. Map mechanics — open

What the repo has is about looks. Each map should tell its place by its props: broken roof tiles
and a fallen bell in the Ruined Temple, a stilt shrine in the marsh, a mountain gate on the snow
pass, effigy stalls in the ghost market, a broken pagoda in purple fire on Demon Peak
(art-direction §11). Today the maps differ in ground, props, mist and their mobs. No map has a
rule of its own, such as terrain that slows, hazards or shrines that act. The walled arena is
the only mode with a different space (docs/design.md "Arena").

- Depends on: the props are step 8 of art-direction §15. A mechanic that changes play needs an
  engine bump and a bot check.
- Not recorded: which mechanic goes on which map, and whether it applies to chapters 1–5 or only
  to the replays from chapter 6.

### 3. Four new bosses — open

All five bosses are built: Fallen Abbot, Black Carp King, Bone Witch, Underworld Judge and Inner
Demon (`BossKind` in `engine/config.ts`). Chapters 6–20 replay them on the map's turn
(`CHAPTER_BOSSES`, `mapOf`). The "4 new boss rigs" in content.md's launch art budget are four of
these five; the Inner Demon reuses the hero rig.

- Not recorded: who the four new bosses are, which chapters they take over, and their attacks.
- Depends on: a cutout skeletal rig each (CLAUDE.md "Fixed decisions"; the animator editor lives in `D:\daydayup\tools\animator`, docs/reskin.md); an
  engine bump; and possibly item 1, since a late boss could use the same mechanics.

### 4. Monk-exclusive mechanics — open, blocked by the kick

Today the three monks differ in stats and one passive each. For example, the Fat Monk's Belly
Bounce hits everything near him whenever he is struck (docs/content.md, the monk table). A move
that only Holy Kicker has is what the kick prototype tests. Its open question asks whether the
fat monk and the novice get the same kick with a different look, or one each: a belly bump that
rolls, a staff sweep that bats.

- Depends on: the Holy Kick decision above. If the kick goes, nothing else is recorded.

### 5. Icons and motifs — proposed

- Motifs (art-direction §6): cloud curls, the eave line, the moon gate, the seal stamp, the ink
  swash, prayer beads, the paper lantern.
- Icon swaps (§7): the shop as a lantern, training as a wooden dummy, plus scrolls, bells, bamboo
  slips, lacquer boxes, a bi disc and a cash coin in place of today's generic icons.
- Depends on: step 4 of §15 (the monk's `SURFACES` in `ui/widgets/colors.ts` and the frames in
  `ui/widgets/frames.json` turned into the palette tokens). This is §15 steps 6 (icons) and 7
  (cloud and eave frame atlas, beads, the Train stair).

### 6. Screen-by-screen redo — partly built

Built so far:

- the motion basics, lacquer 9-slice frames, wood grain and one entrance motion (12-03, 12-04);
- the sample room: palette tokens and paper cards in code (art-direction §15 step 3, 2026-12-04);
- paper cards and seals with kind ribbons, for the level-up cards, the pick timeline and the
  technique slips (step 5).

Still open:

- step 1, locking the page, which waits on the kick;
- step 2, studies of five screens (lobby, level-up, results, HUD, shop), each in portrait and
  landscape;
- step 4, the palette through `COLORS` and the frames;
- the per-screen list in §13: lobby beams and dusk sky, results on a lacquer frame, shop slips,
  the Train stair, settings, pause and revive panels.

- Depends on: the kick (title screen, HUD). Every screen needs both layouts (CLAUDE.md). The
  layout sweep may only shrink (docs/layout-sweep.md). The swap and squint tests (art-direction
  §14) decide when a screen is done.
- In flight elsewhere: session M1 has a plan, not yet approved, for settings pages (controls,
  accessibility, credits) and a foe codex. It touches the settings and codex screens.

### 7. In-run visuals — partly built

Built so far:

- stickers with a single outline for the hero, mobs and bosses, and a death animation for the
  mobs (memory: mob cutout rigs, 11-19);
- the ground-decal telegraphs (engine 57);
- effects scaled by heat, so late waves keep only the big numbers.

Still open:

- the world props per map (item 2);
- the HUD as art-direction §13 draws it: the XP bar as a string of beads, the wave banner on an
  ink swash, a lacquer boss bar.

- Depends on: the kick for the HUD ring. The rule stays: no full-screen effects in a run
  (docs/design.md "Ambient life"). Frame pacing is checked on a low-end phone (docs/devices.md).

### 8. Economy and long-term goals — partly built

Built so far:

- training, gear and the jade chest (docs/unlocks.md);
- daily tasks, weekly goals and the 28-day merit path, a free season track with no paid tier
  (docs/design.md "Retention");
- the mastery tracks Parts 1–4 (techniques, relic forms, inscriptions, task and achievement hooks;
  engine 58, docs/mastery.md);
- the iOS ad-free card.

Not built:

- jade packs and a paid battle pass. Jade has few sinks, so packs would sell poorly, and jade buys
  the jade chest's next-chapter gear, which would be pay-to-win (docs/design.md "Ads and purchases",
  docs/ios.md);
- a preview of a locked relic form on the weekly goal (docs/mastery.md, "proposed, not built").

- In flight elsewhere: session E2 plans rerolls, bans and skips on the level-up cards, plus damage
  stats, at engine 59.
- Depends on: more jade sinks before any jade pack. A store change on iOS needs a new shell
  version. On WeChat, IAP needs a licence check first.
- Not recorded: long-term goals after a player clears chapter 20 (the journey model puts the clear
  at about day 60), beyond hard mode, stars and the arena board.

### 9. Live-ops features — partly built

Built so far:

- a daily and a weekly challenge, with the server's record winning online;
- weekly boards per engine version;
- the merit path's 28-day seasons;
- the kill switch (`build/gate.mjs`);
- experiments with arms (docs/experiments.md);
- iOS reminders and hot updates (docs/ios.md);
- the operator's dashboard (docs/retention.md).

- Not recorded: timed events, themed weeks, an events calendar, or any content that rotates
  without a release.
- Depends on: the Monday cadence for anything that changes the engine ([release.md](release.md)).
  The Playgama sandbox cannot reach the server, so live-ops there need the catalog or a
  re-upload.

## Order

The repo fixes only part of the order:

1. The Holy Kick decision (play it by hand). It unblocks items 4 and 6, and the HUD part of 7.
2. Art-direction §15 in its own order: lock the page, screen studies, the palette through
   `COLORS`, icons, frame atlas, world props (items 5, 6, 7, and the looks of 2).
3. Engine content goes in on Mondays, one bump at a time: E2's cards (engine 59), then item 1. Items
   2 and 3 come after they are specified.

Not recorded: the order between the engine items and the art items, and any dates.
