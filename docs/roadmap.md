# Content roadmap

What is planned next, how far each piece has got, and what it waits on. The work is split into
**lines** (engine, UI and art, meta and live-ops, server and tools, docs and release). Inside a
line, work runs one session at a time. Each piece is named the way the sessions name it (E3,
U3, M2 …). This page links to the detailed plans and does not repeat them. When a piece ships,
move it to [changelog.md](changelog.md) and fix its status here.

Status words: **built** (in `main`), **proposed** (written down in a doc, not built), **planned**
(a goal and a done-when exist, but no design yet), **running** (a session is on it).
"Not recorded" means no plan in the repo says that part yet; read it as a gap, not a decision.

State on 2026-12-07: `ENGINE_VERSION` 58 (`engine/Engine.ts`). Five maps play in turn over twenty
chapters (docs/content.md "Maps"). The corgi theme is frozen (docs/reskin.md "Frozen"), so new
art is drawn for the monk only, but new world words still go into both themes' string tables.

## Rules for every line

- **Engine versions change only on Mondays** ([release.md](release.md)). Engine sessions run one
  after another, and each one bumps `ENGINE_VERSION`.
- Starting with E2, every engine session leaves a recorded replay for the engine it replaces. The
  server's old-engine tests use it (`server/src/engines.test.ts`, `OLD_ENGINES`;
  server/README.md "Older engines").
- A meta session may raise `SAVE_VERSION` (`client/src/meta/save.ts`; docs/cloud-save.md "Older
  builds").
- An iOS hot update waits until its commit's CI is green.
- E3 and E4 are the biggest pieces and may each split into two sessions: design plus engine, then
  art plus presentation. So each one starts with a design that the owner approves.

## The decision that comes first: the Holy Kick

**Decided 2026-12-07: it stays**, and since engine 62 (E5, ships in the big update aimed at Monday 2026-12-14) every run has
it, each monk with a kick of his own (docs/kick-prototype.md "Engine 62: one kick per monk"). The
table below is what the decision settled.

| What it decides | If the kick stays | If it goes | Where |
| --- | --- | --- | --- |
| U3: logo, title screen, PLAY button | the ball in mid-kick; PLAY carries the ball | the name needs a look of its own | docs/art-direction.md §12 |
| U3: the HUD's one action | the kick's charge as a ring of beads with a lantern | no charge ring | art-direction §12, §13 "HUD" |
| E5: the design space for monk mechanics | built around the kick (one kick for all, or one per monk) | not recorded | kick-prototype "Open questions" |

Nothing else waits on it. If the kick stays in chapters too, that takes an engine bump, a bot
check on chapters 1, 3 and 5, and an arena curve that gives back the waves the kick adds
(kick-prototype "Bot numbers").

## The nine content items

| Item | Session | Status | Waits on | Detail |
| --- | --- | --- | --- | --- |
| Late-game mobs against kiting | E3 | proposed | E2 merged; a Monday | docs/content.md "Proposal: three late-chapter kinds" |
| Map mechanics | E3 | planned; design first | the owner picking one per map | below |
| Four new bosses | E4 | planned | E3 | below |
| Monk-exclusive mechanics | E5 | planned | **the Holy Kick decision**; E4 | kick-prototype "Open questions" |
| Icons and motifs (with title screen and logo) | U3 | proposed | **the Holy Kick decision**; U2 | art-direction §6, §7, §15 steps 6–7 |
| Screen-by-screen redo | U4 | proposed | U3 | art-direction §13 |
| In-run visuals | U5 | proposed | U4 | art-direction §11, §15 step 8 |
| Economy and long-term goals | M2 | planned; table first | M1 | below |
| HUD yellow screen (the kick ring's bump ratchet), the build page's kick icon, the results' Share badge | R1 | built (local `main`, ships 2026-12-14) | — | docs/design.md "UI motion" |
| Live-ops | M3 | in progress: server, share card and dash done; lobby waits for M2's save | M2; a server endpoint for gift codes | below |

### E3 — late mobs and map mechanics

- **Late mobs**: the three kinds of the content.md proposal, joining one at a time from chapters
  11, 13 and 16, against kiting:
  - the trail serpent leaves a hurting trail, against circling;
  - the fuse ghost bursts, hurting mobs too, against standing in a crowd;
  - the mask dancer blinks ahead of the hero, against running one way.

  They need new `MobKind`s and `CHAPTER_MOBS` entries, plus baked frame loops
  (`tools/bake_mob.py`).
- **Map mechanics**: one per map. It can be a trap, destructible objects or a mid-run event. The
  design comes first, and the owner picks. Not recorded: which mechanic goes on which map.
  Today the maps differ only in ground, props, mist and their mobs. The walled arena is the only
  mode with a space of its own (docs/design.md "Arena").
- Scope: `engine/`, `client/src/game`, mob art.
- Done when:
  - bot win rates from chapter 11 on are in the target range (`npm run balance`);
  - each map's mechanic has a screenshot.

  The proposal adds two more checks:
  - moving bots lose no more than a few runs, while circling and `straight` bots lose more;
  - `npm run journey` keeps the clear near day 60.
- Lesson already learned: on 10-21, a horde that spread out to flank cost the moving bot 20–30 %
  of its kills, and was dropped (docs/content.md, same section).

### E4 — new bosses

- Four bosses with distinct mechanics, so acts 2–4 each get new faces and some reuse goes away.
  Today chapters 6–20 replay the five built bosses on their map's turn: Fallen Abbot, Black Carp
  King, Bone Witch, Underworld Judge and Inner Demon (`CHAPTER_BOSSES` in `engine/config.ts`,
  `mapOf` in `engine/chapters.ts`). Content.md's "4 new boss rigs" in its art budget were four of
  those five; they are built.
- Not recorded: who the four are, which chapters they take over, and their attacks.
- Scope: `engine/`, boss rigs and art (cutout skeletal animation, CLAUDE.md "Fixed decisions"),
  the boss lines in `client/src/ui/hud/story.ts`.
- Done when each boss has three things:
  - a warning decal;
  - a health bar;
  - a story line.

  And there is bot data on clear rates.

### E5 — monk mechanics

- Built (engine 62, ships in the big update aimed at Monday 2026-12-14): the kick for every run, and one kick mechanic per
  monk in place of Belly Bounce and Light Feet (docs/content.md "Monks", docs/kick-prototype.md
  "Engine 62"), a lean of cards the bot and the card hint follow, the first-run kick hint.
- Done when the bot's build distributions for the three monks clearly differ (playtests.md "Monks").

### U3 — icons and motifs

- Art-direction §15 steps 6–7:
  - the icon swaps of §7: the trophy, gift box, red bag, blue book, Western chests and the
    water-drop jade give way to a temple bell, a lacquer box, a paper lantern, a scroll, lacquer
    boxes with brass locks and a jade bi disc;
  - the motifs of §6: cloud corners and the eave line;
  - an XP bar made of prayer beads;
  - a title screen and a logo.
- Scope: UI icons in `client/public/art`, `art/`.
- Done when:
  - every row of the §7 table is done;
  - a new save sees the title screen first.
- Waits on: the kick decision (logo, title, PLAY, charge ring).

### U4 — screen-by-screen redo

- The Train page becomes a mountain stone stair.
- Results in landscape: the left half, on grey.
- The lobby background is redrawn in sticker style.
- The account panel gets a blank state for when it is offline.
- Done when screenshots have been compared with art-direction §13, screen by screen, in both
  layouts. The layout sweep may only shrink (docs/layout-sweep.md).

### U5 — in-run visuals

- Art-direction §15 step 8 (§11 "The world"):
  - chapter 1's ground goes colder and lower in contrast, and gets broken tiles, stone lanterns,
    steps and a fallen bell;
  - each of the other four maps gets landmark props.
- Damage numbers stop covering the HUD.
- The water-drop ghost's screen spam is toned down.
- Two checks while there: the hand that shows in the pause panel, and the 404 during loading.
- Scope: ground and prop art, the render layer in `client/src/game`.
- Done when there is one busy screenshot per chapter, with warm colours only on the monk, the
  spells and the drops. No full-screen effects in a run (docs/design.md "Ambient life").

### M2 — economy and long-term goals

- Built today:
  - training, gear and the jade chest (docs/unlocks.md);
  - daily tasks, weekly goals and the free 28-day merit path (docs/design.md "Retention");
  - the mastery tracks (engine 58, docs/mastery.md);
  - the iOS ad-free card;
  - the robe dyes and the season trial (jade and copper), and the offering lamps for the late
    game's copper (docs/design.md "Offering lamps").
- Planned:
  - a late-game sink for jade, cosmetic only (robe colours or skins);
  - a rebirth or season goal after all 20 chapters are cleared.

  A table of jade's sources and sinks goes to the owner first.
- Still not built, on purpose: jade packs and a paid battle pass (docs/design.md "Ads and
  monetization", docs/ios.md). Jade buys next-chapter gear from the jade chest, so packs would be
  pay-to-win.
- Scope: `client/src/meta`, `client/src/meta/balance.json`, the shop.
- Done when jade no longer piles up after the journey bot (`npm run journey`) plays 60 days.

### M3 — live-ops

- Built today:
  - the daily and weekly challenges and their boards per engine version;
  - the merit path's seasons;
  - the kill switch (`build/gate.mjs`);
  - experiments (docs/experiments.md);
  - iOS reminders and hot updates;
  - the dashboard (docs/retention.md).
- Done (docs/design.md "Live ops"):
  - a shareable card of a run's result on every results screen;
  - gift codes and the event schedule on the server, with their admin scripts
    (`build/codes.mjs`, `build/live.mjs`), and the dash's Live ops section;
  - the return gift's and the events' rules (`meta/back.ts`, `meta/events.ts`), the shipped
    Lantern Fair (2026-12-21 to 2027-01-04) and the client's schedule and code calls.
- Left: save v11 (after M2's v10) to keep a return, an event's lanterns and the codes redeemed,
  then the lobby's event card and panel, the return gift in the gift panel, the results' lanterns,
  the code field in Settings and the iOS `back` reminder.
- Scope: `client/src/meta`, `server/src`, the lobby.
- Done when each item has screenshots both offline and online. The Playgama sandbox cannot reach
  the server (`backendBlocked`), so it gets only what works offline.

## Other lines

- **S4, lint**: typescript-eslint (`no-floating-promises`, a cap on line length) plus a
  formatter. It reports only at first, then the code is fixed directory by directory. It runs
  last, after every other line is merged. Done when `npm run check` runs lint and no line is too
  long.
- **R3, string tables** (built 2026-12-10, ships in the big update aimed at Monday 2026-12-14): the
  tables split by domain (core, `run/`, `meta/`, `options/`, `monk/foes/`), the options pages,
  events and the Codex's enemies translated into all 15 languages with no English stand-in, and two
  guards: `i18n/missing.test.ts` (no key missing, no string left in English but its exemptions) and
  `i18n/literals.test.ts` (no literal text drawn without `t()`). The corgi's Codex stays in English past
  en/zh while it is frozen (docs/design.md "Localization").
- **R7, operations** (before the 12-14 update): the rollback levers of [rollback.md](rollback.md)
  rehearsed on the live machine; the nightly backup copied off the box to R2 (`hk-offsite`) and
  restored from there; alerts after deploys and every hour (`.github/workflows/watch.yml`,
  `GET /v1/admin/watch`); the re-simulation queue reads runs past its cap again once it drains; gift
  code claims capped per address. Code merged in local main. 2026-12-10: the kill switch,
  Cloudflare, by-hand server and Mongo restore levers rehearsed. The drills found every nightly
  dump failing since October and the box's deploy script without its automatic rollback; both
  fixed on the box that day. Still waiting on the owner (the R2 bucket, the repo Secret and
  Variable): rollback.md "Status of the levers".
- **R6, CI gates** (before the 12-14 update): `ci.yml` and the iOS workflows run with a read-only
  token, timeouts and actions pinned by SHA; the box's address is the Secret `SERVER_DEPLOY_HOST`;
  `deploy-web` ships the dist `smoke` played; `webkit` gates every deploy; the lobby's later tabs and
  panels load as a chunk of their own (`ui/lobby/lobbyKit.ts`; first screen 402.7 → 383.6 kB gzip, 386.4 with R3's translations) and
  `check` fails when it passes `GATE_KB` (`build/firstLoad.mjs`, 389); the shelved hosts (WeChat with its
  4 MB gate, CrazyGames, GameDistribution) build in `nightly.yml`. Merged in local main; the first
  push needs the Secret set first, docs/release.md "First push after the CI hardening".
- **D3, release and real devices** (needs the owner's hands; runs before each release):
  - the App Store privacy label adds cloud saves and replays (docs/ios.md "Privacy and store
    listing");
  - reminders and the Game Center merge are verified on a real device ([devices.md](devices.md));
  - nine synthesized sounds are replaced with recordings. The procedural voices are in
    `client/src/audio/synth.ts`; recordings go through `art/audio/picks.json` and
    `tools/audio_build.py` (CLAUDE.md "Layout"). Which nine is not recorded;
  - replay collection (`COLLECT` in `server/src/replayShelf.ts`) was extended on 2026-12-08 from
    2026-12-31 to 2027-03-31, still at 100%.

## Batches and releases

| Batch | Sessions | Notes |
| --- | --- | --- |
| 1 | E1 cycles, U1 UI folders, S1 board trust, S2 build and observability, D1 docs | merged or nearly merged |
| 2 | E2 (rerolls, banish, in-run feedback; engine 59), U2, S3, M1 (settings and accessibility), D2 (these docs) | running |
| 3 | E3, U3, M2 | U3 waits for the Holy Kick decision |
| 4 | E4, U4, M3 | — |
| 5 | E5, U5, S4, D3 | S4 waits for everything else to merge |
| R (before the 2026-12-14 update) | R4, moves and splits | no behaviour change; in local `main`: `Shell.ts`, `runFlow.ts`, `game/Game.ts` (with `game/runViews.ts`), `lobbyEconomy.ts` and the server's `store.ts` (with `memoryStore.ts`) under 400 lines; `ui/shell/run/` and `ui/shell/specs/`; `check:cycles` strict over client and server; the WeChat main package 3.90 to 3.15 MB (`art/mobs` and `art/boss_monk` are subpackages); `check:deadcode` (knip) in `npm run check` ([lint.md](lint.md) "Dead code") |

| Release | After | Contents | What to read afterwards |
| --- | --- | --- | --- |
| A | batch 2 | in-run feedback, reroll and banish, the new palette | survival from 60 to 150 s; how often the first run is replayed |
| B | batch 4 | icons, the screen redo, late mobs, map mechanics, new bosses, economy | retention and run counts from chapter 3 on |
| C | batch 5 | monk mechanics, in-run visuals, live-ops | then retest the monk on Playgama |

Not recorded: dates for any batch or release.
