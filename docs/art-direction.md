# Holy Kicker — art direction (the theme bible)

Status: draft, 2026-12-04, for the monk (the corgi is frozen, docs/reskin.md "Frozen"). Built: the
palette tokens (`TEMPLE`, `RIBBON` in `ui/widgets/palette.ts`) and the monk's paper cards with their kind
ribbons and seal stamp (`ui/cards/cardDress.ts` `PAPER_CARDS`, `ui/widgets/sealStamp.ts`): the level-up cards,
the pick timeline and the technique slips; and since 2026-12-07 the palette through `COLORS` and the
frames (section 15 step 4): the shell's `SURFACES` are the night, lacquer, unlit lacquer, cream and gold
leaf, the frame atlas is relacquered red, the open tab is lit lacquer with a gold name, and the menu blur
lies under the night. Not yet built: the paper content slips on the panels (shop offers, task rows,
reward rows), the eave and cloud frames, and section 15's steps 6–8. One decision is open:
whether the Holy Kick stays (section 12). When a choice of colour,
material, icon, sound or motion is unclear, this page answers it; a change to it is a decision,
recorded here first.

Concept studies: `art/review/theme/` (the lobby and the level-up in this direction, AI drafts that
show the direction, not the final art).

## 1. The theme in one line

**A cheerful little monk keeps the night at bay.**

The temple is the monk's side: warm, lit, made by hand from red lacquer, gold leaf, talisman paper,
bronze and incense. The night is the enemies' side: cool, dark and drifting, in indigo, teal, purple
and grey, with red eyes. Every screen shows both sides, and what the player holds is always the
warm one.

Tone: funny outside, serious threat. The comedy comes from the monk alone (his face, his slapstick,
his kick); the world, the ghosts and the temple are played straight.

## 2. Why this page

Until now the theme lived in the nouns (monk, talisman, cuju, ghost market) while the screens were
built from a generic mobile kit: an orange pill button, brown wood with gold corner brackets, navy
cards, a trophy, Western treasure chests, a blue book. Three surface families (brown wood, navy,
slate grey) sat side by side, and the player's own powers, the level-up cards, wore the enemies'
cold colours. Any of those screens could go into a knight or a robot game unchanged.

The rule this page sets: **the theme shows in colour, material, shape, icon, sound and motion, not
only in names.**

## 3. Warm side, cold side

| Warm (the monk's side) | Cold (the night's side) |
|---|---|
| The hero, his relics, his spells' light | Every enemy, boss and their attacks' bodies |
| Every UI frame, bar, button and card | The battlefield's ground and its night tint |
| Rewards, currencies, the player's choices | The shade behind a modal, the lobby's sky at dusk |
| What is ready, lit, won | What is far, waiting or hostile |

- **Danger red is not lacquer red.** Telegraphs, enemy eyes, damage and alerts keep the bright
  `danger` (`#E0303A`); lacquer is deep and dark and never means "watch out".
- **Telegraphs: a decal for what is coming, a glow for what hurts now** (`client/src/game/telegraph.ts`).
  A line about to be crossed is printed flat on the floor: a see-through danger-red capsule with one
  crisp rim, a stronger fill growing from the mob like a timer, and an icon at the far end (a hook for
  a pull, an arrow for a charge). An eye pillar's beam is a neon ray (cold violet glow, red body,
  white-hot core) with a flare at the eye and a splash where it lands, the way it sweeps a faint red
  fan on the floor. An enemy's own magic (a drum's beat) is a violet ring flat on the floor. No dashes,
  no chevron rows, no dark outlines on decals: one shape, one rim, readable on a phone at a glance.
- **Locked is unlit, not grey.** A locked tab or chest is the same warm thing, darker and
  desaturated, like a lantern not yet lit. No slate grey anywhere in the UI.

## 4. Palette

| Token | Hex | Use | Never |
|---|---|---|---|
| `night` | `#1B2140` (deep `#141A33`) | Modal shade, backdrops, the lobby's dusk sky, behind the cards | A frame, a button |
| `lacquer` | `#6B1C14` face, `#4A120D` deep, `#8A2A1C` lit edge | Frames, the top bar, the tab bar, panel fields, secondary buttons | A full-screen fill, an alert |
| `goldLeaf` | `#E8B84A` | Trim lines, corner curls, heading text on lacquer | Large areas |
| `gold` | `#FFD860` (today's) | The one bright highlight: selected, evolved, found, new best | Body text |
| `paper` | `#F2D98A`, aged `#E6C676`, lit `#FFF3D0` | Content slips: cards, rows, the chapter box, tooltips | Frames, backgrounds |
| `ink` | `#2E1C12`, muted `#6B4426` | Text and marks on paper | Text on lacquer |
| `inkRed` | `#7A2418` | A paper card's border, its inner rule and corner keys: quiet, a frame | A tag, an alert |
| `vermilion` | `#B0281C` | The loud red ink: a new item's tag, a seal stamp | A border, a ribbon |
| `cinnabar` | `#E8642A` | A spell's ribbon (bright enough to stand off the ink red border and the danger red) | Text |
| `cream` | `#FFF4DE`, muted `#C9A27A` | Text on lacquer and night | Text on paper |
| `saffron` | `#F0A020` (today's) | The hero's robe and the screen's one primary action (PLAY, Confirm) | A second button on the same screen |
| `copper`, `jade` | `#D88A4A`, `#4FD1A0` (today's) | The two currencies | Decoration |
| `danger` | `#E0303A` (today's) | Threats, damage, alerts, the red dot | Lacquer, decoration |
| `outline` | `#1A0E0A` (UI) | The sticker outline round UI pieces | |

Proportions on a lobby screen: night and the world about 60 %, lacquer about 25 %, paper about 10 %,
saffron and gold together under 5 %. Red and gold stay deep and thin so they look like a temple in
lamplight, not a restaurant sign.

Contrast (WCAG ratio, body text needs 4.5): ink on paper 11.7 (on aged paper 9.8), muted ink on
paper 6.1 (on aged paper, a card's foot, still above 4.5), cream on lacquer 10.7, cream on deep
lacquer 13.9, goldLeaf on deep lacquer 8.2, muted cream on deep lacquer 6.5, saffron on deep
lacquer 7.1. Lacquer on night is only 1.3, so a frame against the night always carries its gold rim
and dark outline.

Card kinds are told by a ribbon colour on a paper card, not by the card's colour (`RIBBON` in
`ui/widgets/palette.ts`; `palette.test.ts` keeps every pair of ribbons, and each ribbon against the ink red
border, clearly apart):

| Kind | Ribbon | The corgi's disc (frozen) |
|---|---|---|
| Relic | saffron | saffron |
| Spell | cinnabar `#E8642A` | slate |
| Passive | jade | jade |
| Shrine | bronze `#9A6A2E` | `#B04A42` |
| Wayside site (engine 67) | rose `#D8607A`: warm, the temple's offer | the same |
| Curse (engine 67) | night indigo `#2A3060`: the night's colour, since a curse feeds the enemy | the same |
| Evolution | gold, with the sheen | gold |

A paper card (`ui/cards/cardDress.ts`): paper shaded from a lit top to aged paper at the foot with its
corners a little darker, an ink red border, the ribbon (90 units wide) hanging behind the icon, and
the icon on a disc of aged paper in a gold-leaf bezel (an evolution's is lit paper with a second gold
ring), so every icon, red ones too, reads on it. The ribbon, the disc and the pair badge each cast the
one hard cel shadow down and to the right onto the paper (ink at 22 %). A card under about 460 screen pixels wide (a phone's
column, a short landscape window's row) keeps one border and smaller corner keys; a larger one adds
the thin inner rule.

## 5. Materials

Three layers, always in this order from outside in:

1. **Frame: red lacquer.** The rim of every panel, the top bar, the tab bar, the bases of buttons.
   A big panel's field is deep lacquer with a quiet grain (at most about ±6 % on a panel wider than
   800 units; the cards' ±10 % is too loud there).
2. **Content: talisman paper.** Whatever the player reads or picks sits on a paper slip on that
   field: level-up and shrine cards, shop offers, task rows, the chapter box, tooltips. Ink text, a
   ink red border, a faint fibre (at most ±4 %).
3. **Night: indigo.** Behind everything: the shade under a modal, the sky, the battlefield's tint.
   The baked menu blur (`menuBackdrop`) is tinted towards `night`, not grey.

Accents: bronze (bells, locks, the settings cog), jade (the jade currency and jade chest inlay).
Control panels with no list in them (settings, pause, the revive panel) keep lacquer inside and
lay their controls straight on it, under gold-leaf headings.

A content slip (`ui/widgets/paperSlip.ts`, built 2026-12-10) comes in three tones: **plain** (open:
a task under way, an offer), **lit** (its reward waits: lighter paper and a gold-leaf rule) and
**unlit** (claimed, or not reached yet: aged paper). Text on it is ink and muted ink (`SLIP_INK`);
an amount of jade or copper is ink too, since their green and orange do not read on paper, and the
coin's icon beside it says which. A claim button keeps its saffron on the slip; a price is a lacquer
button.

## 6. Shapes and motifs

| Motif | Where | Replaces |
|---|---|---|
| Cloud-scroll curls (祥云) | Frame corners | Generic gold corner brackets |
| Upturned eave line | The top bar's lower edge, the tab bar's top edge, the title screen | Straight bars |
| Moon gate (round frame) | Portraits, the boss face on "Up next", the relic picker | Plain circles |
| Seal stamp (square, red, abstract mark) | Confirm moments: a card picked, stars won, new best, chapter cleared | Plain pops |
| Ink brush swash | Under titles, the wave banner, "Level up!" | Bare text |
| Prayer beads | Progress: the XP bar, the chapter's milestones | Flat bars |
| Paper lantern | Lit means done or ready: milestones, streaks, the kick when ready | Ticks and dots |

**Never:**

- Chinese characters that carry meaning (seals, talismans and signs use abstract marks)
- The 卍 symbol
- A Buddha figure as an enemy or a joke
- Faux-Chinese "wonton" Latin fonts
- Full-screen red and gold
- Dragons and yin-yang as decoration: they say "China", not "this temple"

These come from docs/content.md "International players".

**Built (2026-12-08, monk only; the corgi keeps its plain frames and flat bar):**

- **Clouds:** `widgets/cloudCurl.ts` draws a curl as a spiral of quarter arcs; a drawn panel
  (`widgets/panel.ts`) puts one in each corner once it is at least 300 by 200. The frame atlas's
  painted corners are curls already.
- **Eaves:** `widgets/eaveShape.ts` (pure, tested) and `widgets/eave.ts` draw a lacquer beam whose
  tips curl up, with a gold-leaf trim. The lobby's top bar carries it on its *lower* edge, hanging
  over the stage (its top edge is the screen's edge, where an eave would not show), and the tab bar
  on its top edge (`lobby/lobbyBars.ts`). A panel header crest was tried and dropped: it crowded the
  portrait tabs and ran off the screen on the gear detail at 1280x720.
- **Beads:** the run's XP bar is a cord of lacquer beads filling with gold (`hud/beads.ts`,
  `hud/hudXp.ts`), and the kick's charge is a ring of twelve (section 12).
- **Moon gate:** `widgets/moonGate.ts` draws a round lacquer gate, its night inside, a gold-leaf
  lip and a soft lit-paper glow behind it. It frames the lobby's monk portrait (`lobby/lobbyBars.ts`),
  the relic on the PLAY card (`lobby/playCard.ts`: gold lip and glow when the relic is on, bronze when
  it is off) and the boss on the results' "Up next" (`results/resultsNext.ts`).
- **Chapter box:** a cord of beads runs between its chest boxes, three to a gap, lit gold up to the
  chapter's best wave (`lobby/chestBeads.ts`, pure and tested; `lobby/chestRow.ts`). An opened chest
  carries a small lit paper lantern (`widgets/paperLantern.ts`, also the title screen's), so lit
  means done.
- **Seal:** the results seal a clear or a new best: once the stars are in, a red seal comes down
  beside the wave number with its thump (`results/resultsCeremony.ts` plans it,
  `resultsCeremonyView.ts` poses `widgets/sealStamp.ts`'s seal; `results/resultsParts.ts` places
  it). The level-up pick and the technique slips had it already.
- **Still to come:** lanterns for streaks (the gift calendar's lit days). The kick's "lantern when
  ready" is the warm light breathing behind the HUD's ball (`hud/hudKick.ts`).

## 7. Icons

Universal controls (settings, close, back, pause, sound, arrows) keep their universal shapes, drawn
in the house style: bronze and cream on lacquer. Things and places get the theme:

All drawn 2026-12-08 (`art/monk/ui/` and `art/monk/icons/`, their README; the jade and copper
coins in code), except the training dummy, which the Train page's redo draws with its stair.

| Today | Becomes |
|---|---|
| Shop: red bag | A hanging paper lantern |
| Gear: robe | Robe (keep) |
| Play: cuju ball | Cuju ball (keep) |
| Train: barrel | A wooden training dummy |
| Codex: blue book | A rolled scroll |
| Daily challenge: trophy | A bronze temple bell |
| Tasks: clipboard | Bamboo slips |
| Achievements | A sutra scroll (the motif only: the 39 jade achievements and the four sutras' goals, `balance.json` `sutras`, are separate) |
| Welcome gift: gift box | A lacquer box tied with red cord |
| Patrol: bundle on a stick | Keep |
| Chests (copper, bonus, jade): Western chests | Lacquer boxes with brass locks; the jade one inlaid with jade |
| Jade: water drop | A jade bi disc (a ring with a hole) |
| Copper: ring | A cash coin with its square hole plain to see |
| Stars | Keep (everyone reads them), stamped in |

Locked or not yet found is unlit, never a question mark (A4, 2026-12-11): a codex entry not yet
found shows its icon as a moonlit silhouette, a two-tone of night blues by the icon's own light
and shade (`ui/widgets/silhouette.ts`), on a night disc, with a lock where its name goes. A prize
not yet open (the season trial's dye) sits in a moon gate with a bronze lip and a lock at its foot.
The shop's chests (`art/monk/ui/chest_icons.py`) are lacquer boxes with cloud-corner fittings and
a round lock plate: the copper one red with gold-leaf trim and bronze, the free one black lacquer
tied with red cord, the bonus (ad) one black with gold bands and gold fittings, the jade one red
inlaid with jade bands; the opening animation lifts the same lid.

## 8. Type

- **Display:** Lilita One stays for titles, buttons and big numbers in the Latin languages
  (`ui/widgets/fonts.ts`). The theme comes from what a title sits on (the brush swash, the eave), not from
  the letters.
- **Body:** the system's bold sans, decided 2026-12-10 (A1). The theme comes from the materials (ink
  on paper, gold leaf on lacquer), not from the letters, and a body font costs on every first screen:
  `check:firstload` gates the JS at `GATE_KB` and does not count fonts, but a player still waits for
  one, and a late swap reflows every wrapped line the layout sweep measured. The system font is the same
  in every language, so a Latin line and a CJK or Thai line beside it match in weight. Revisit only
  with a rounded Latin font that loads with the lobby's later chunk (never the first screen), for the
  Latin locales only, at most about 30 kB of woff2, with the layout sweep rerun.
- **Tabs** that switch a panel's pages (results, pause) name their pages in the display font, like the
  lobby's tab bar.
- **Colour:** ink on paper, cream on lacquer, goldLeaf for headings on lacquer. White stays only
  for numbers flying over the battlefield.
- CJK, Thai and the rest keep the system fonts.

## 9. Sound

The UI sounds like the temple's own objects:

| Moment | Sound |
|---|---|
| A tap | A wooden fish "tok" (the relic itself) |
| A tab | A softer wood block |
| A panel opens | A paper rustle, a short scroll unroll |
| A card picked | A seal stamp's thump |
| Level up | A small hand bell |
| A chest opens | A lacquer lid, then coins |
| Chapter cleared | A temple bell |

The cues go through the existing table and rate limits (`src/audio`).

**In a fight, sounds are short and dry.** A run's hits and spells go off several times a second, so a
sound that rings on, or whose noise lingers, piles up into hiss:

- A cue that repeats every second or so is done in about 0.3 s, and any crackle or noise in it stays in its first
  0.1 s (the bomb is a dry thump, its bomblets short knocks; the mixes are in `art/audio/SOURCES.md`).
- Hits share one beat and spells another (`GROUPS` in `client/src/audio/cues.ts`), so a crowd falling is a
  patter, not a din. Kicks, hurts, bosses, the night and the UI stay out of both, so a crowd never drowns them.

**A stage's yards have sounds of their own** (`docs/yard.md`), dry like the fight's and in the temple's wood, clay and
drum skin. The hand bell is taken: it says the Holy Kick is ready and the bell spell is up, every second or two in a
fight, so nothing in a yard rings:

| Moment | Cue | Sound |
|---|---|---|
| The yard is cleared, its doors swing open | `gateOpen` | The wooden bar knocked up twice, then the leaves landing |
| Through a door, the gate shut behind | `gateShut` | A low wooden thud and the latch |
| The hall's foe is here | `hallFoe` | A big drum struck twice, the second harder |
| A jar breaks (also the ghost jar's) | `jar` | A crack of clay and two shards |

- The doors open and their signs light in the same moment: one sound for both, and it is a rhythm, since a
  fight's hits are single strokes. It sits between the bell and the kicks in loudness.
- Silent: the side doors (`yardSide`), and the hall's far door, which opens under the win's temple bell.
- Stones never break; a broken pillar keeps the map props' `clang`.

## 10. Motion character

The rules in docs/design.md "UI motion" stand; this is how the materials move:

- **Paper** flutters in: a slight turn that settles, never a hard slide.
- **Stamps** drop fast, squash once and stay: no bounce.
- **Brush** swashes wipe left to right under their title.
- **Lacquer** panels have weight: they drop and overshoot a little (the `PANEL_*` tokens).
- **Lanterns** breathe when something is ready.

## 11. The world

- The night must show and the hero must carry the warmth: the ground stays cold and low in
  contrast (the cyan mobs must read, docs/content.md "Maps"), and the only warm things in the
  field are the hero, his attacks and the pickups; the temple's own remains are cold stone too.
  Every map's ground is cold since A3 (2026-12-11): the marsh a pale grey-green mud, the street a
  neutral grey stone (`art/monk/ground/marsh/README.md`, `art/monk/ground/ghost/README.md`); the
  mobs stand off them by value and their ink edges, not by a warm ground.
- **From act 3 the plain mobs wear a thin cold rim.** Under the violet and darkest nights their
  dark ink edges sank into the ground; a slate rim (`NIGHT_RIM` in `game/outline.ts`, baked into
  each sheet the first time its kind comes, like the elites' paler one) lifts them off it without
  the glare a bright rim on the whole horde had.
- **The Rulai Palm is a see-through sticker.** Flat gold, one hard amber shadow, an ink outline, no
  halo (`tools/palm_sticker.py`), drawn at `PALM_ALPHA` and gone 0.3 s after it lands
  (`game/palmPose.ts`), so it never hides the horde or the hero for long.
- **Each map tells its place by its props, not its grass.** The Ruined Temple's grass is a cold
  grey moss, and among its stumps lie broken roof tiles, a toppled stone lantern, steps and a fallen
  bell. Each other map has one landmark, drawn about three props wide, one per 2000-unit cell at
  most: the marsh a stilt shrine, the snow pass a mountain gate, the ghost market an effigy stall,
  and Demon Peak a broken pagoda in ghost fire (`decoView.ts`, `deco.ts`; built 2026-12-08, the
  effigy stall 2026-12-09, `art/monk/ground/ghost/README.md`; a sheet without a landmark's frame
  leaves it out).
  Their red and brown wood, the pagoda's violet fire and the temple's old sand and wood props are
  graded to a cold blue-grey (`tools/cool_prop.py`): violet stays the enemies' attacks.
- **The yard's walls are cold stone under dark tiles, and only the horde's gates burn** (the yard
  prototype, `game/yardWalls.ts`, `art/monk/ground/yard/README.md`). The top wall shows its face and
  has archways; the bottom wall shows its coping first, so it hides none of the field; the side walls
  are seen from above, their gates between stone lanterns. Violet light through a gate and ghost fire
  in its lanterns say where the horde comes from; every other lantern stays all but dark. What stands in a yard is as
  cold as its walls and thick-outlined; only the doors the hero may take are warm.
- No full-screen effects in a run (docs/design.md "Ambient life").

## 12. The kick

The game is called Holy Kicker, so the title promises a kick. Since engine 62 every run has the
Holy Kick, and each monk kicks his own way (docs/kick.md "One kick per monk (engine 62)").

**Decided 2026-12-07: it stays.** Built so far (2026-12-08): the logo (`art/logo/logo.py`: HOLY
KICKER in gold, the cuju ball as the O, a vermilion brush swash), the title screen (below), PLAY
carrying the ball, and the HUD's charge ring: twelve beads round the ball in the lower corner on
the thumb's side (`hud/hudKick.ts`), lit gold as the charge fills, the ring glowing cinnabar and
breathing when the kick is ready. Every run shows it (engine 62), and it is the charge's only gauge: the prototype's ring at the monk's feet was dropped (2026-12-08),
as its pulse sat under his health bar and among the damage numbers. The cover and the store video are still
to do.

- **As planned,** the kick is the brand: the logo is the ball in mid-kick, the PLAY button carries
  the ball, the HUD's one action is the kick's charge as a ring of beads with a lantern when it is
  ready, and the cover and the store video open on a kick chain. Pitch: "One monk. One ball. A night
  full of ghosts."
- **The road not taken:** without it, the identity would have been the line in section 1 alone.

## 13. Per screen

- **Title (built 2026-12-08, `ui/title/`):** since 2026-12-15 only `?title` opens it (a new save goes straight into its first
  run; it was a new save's first screen from 12-08; a new player belongs in the game at once). The night,
  the temple eave across the top with two red lanterns, the logo, a one-line tagline, and the monk
  under the moon kicking his ball out of the picture every few seconds. PLAY carries the ball and
  starts the first run. Portrait stacks it; landscape puts the logo and PLAY on the left and the
  monk on the right. The
  skyline (A2, 2026-12-11, `ui/title/titleTemples.ts`) is one flat silhouette: halls on stone
  podiums under concave roofs with upswept eaves and ridge tails, and a pagoda with a ringed spire.
- **Lobby:**
  - The top bar and the tab bar become lacquer beams with the eave line.
  - The sky turns to dusk indigo with warm lantern light in the courtyard (done in U4, 2026-12-07:
    `art/monk/ui/u4/bg_lobby_dusk_a2.png`). Its floor was a photographic stone; A2 (2026-12-11)
    repainted it as flat dusk flagstones with ink joints and one cel shadow (`tools/lobby_floor.py`,
    `bg_lobby_dusk_a3.png`). In landscape the painting is mirrored past its edges, so lacquer posts
    stand on the mirror lines and frame the stage as a bay of the hall (`ui/lobby/stageFrame.ts`).
  - The chapter box becomes a paper slip with lacquer milestone boxes on a string of beads.
  - PLAY is the only saffron thing.
- **Level-up and shrine:** three paper cards on the night, each with its kind's ribbon. A pick
  stamps its seal; the other cards drop away.
- **Results:** a lacquer frame on the night. Stars stamp in, and the reward rows are paper slips.
  Summary and Build are lacquer tabs: the open one lit lacquer with a gold-leaf rim and a gold-leaf
  name, the other deep lacquer with a bronze rim (`ui/widgets/pillTabs.ts`; the pause panel's too).
- **Tasks, achievements, merit, trial, lamps, the gift calendar:** every row or tile is a paper slip
  on the lacquer panel, lit while its reward waits and aged once claimed (built 2026-12-10).
  "Up next" shows the boss in a moon gate. The red and teal sentence tips become quiet icon rows.
- **HUD:** the XP bar is a string of beads. The wave banner sits on an ink swash. The boss bar is
  lacquer with the boss's cold colour inside. Nothing covers the middle of the field.
- **Shop:** each offer is a paper slip with a lacquer box icon. Prices sit on lacquer buttons, and
  the one free or ad offer is saffron. (Built 2026-12-10: the slip sits inside the card's lacquer
  frame; "come back tomorrow" is vermilion ink.)
- **Train:** the 100 dots become a stone stair up a mountain to a temple, with the wooden dummy at
  the top. Each step is lit when trained. (Done in U4, 2026-12-07: `ui/train/trainStair.ts` and
  `trainMountain.ts`; a shrine gate marks where the ×2 half begins.) A4 (2026-12-11) redrew the
  steps as flat granite blocks, an outlined top face over a cel-shadowed riser, lit gold once trained.
- **Gear:** each slot's name and level sit on a chamfered lacquer plaque with a cel-shadow strip,
  a gold-leaf inner line on the slot that holds the piece found, bronze on the rest
  (`ui/gear/gearPlaque.ts`, A4).
- **Dyes, trial, patrol (A4):** each dye swatch is a small moon gate, gold-lipped once owned and
  bronze while on sale; the trial's season dye hangs in a large moon gate (locked as above until
  chapter 20); the patrol's road is the same painted hills tinted moonlit under a moon, with a
  night-green verge and a slate road, the monk the only warm thing in it.
- **Settings, pause, revive:** lacquer panels with cream text and bronze controls, the settings'
  headings in gold leaf. The settings' grain is the quiet ±6 %.

## 14. How we check it

- **The swap test:** if a screen's frame could go into a knight game unchanged, it is not done.
- **The squint test:** at thumbnail size every screen reads as warm pieces on a cold night.
- **Contrast:** body text 4.5 or more (section 4), and text at least 48 units (CLAUDE.md).
- **Layout:** `npm run sweep:layout` must not grow its baseline (docs/layout-sweep.md).
- **A sample room first:** before rolling out, the palette and the level-up cards are built in code
  and shot at phone, tablet and desktop sizes. This page is locked only after that.

## 15. Order of work

1. Settle section 12 (the kick) and lock this page (settled 2026-12-07: it stays).
2. Studies of five screens (lobby, level-up, results, HUD, shop), portrait and landscape.
3. The sample room: palette tokens and paper cards in code (built 2026-12-04).
4. The palette through `COLORS` and the frames (built 2026-12-07):
   - Done: the monk's `SURFACES` in `ui/widgets/colors.ts` are these tokens (night, lacquer, an unlit
     lacquer `#34110C` for what is locked, outline, cream, muted cream, gold leaf). The frame atlas is
     relacquered (`art/ui_v2/relacquer.py`, run by `pack.py`): the panel's field is deep lacquer, the
     evolve card's lacquer, the grey button is `btn_lacquer`, the grain is about ±6 %, and the unused
     kind card frames are gone (the monk's cards are paper). The top and tab bars are deep lacquer with a
     gold-leaf trim; the open tab is lit lacquer with a gold-leaf rim and a gold name, so PLAY stays the
     lobby's only saffron thing. The menu blur lies under the night (55 %) with a deep-night rim.
     A button's label turns to ink on a light face (`readableOn`, WCAG AA).
   - Done in A1 (2026-12-10): the paper slips for the content on the panels (shop offers, task and
     achievement rows, the merit, trial, lamp and gift tiles; section 5), prices on lacquer buttons with
     only the free or ad offer saffron (section 13), the gift calendar's lit day, gold-leaf headings
     in settings and lacquer tabs on the results and pause panels.
   - Left for later steps: the eave line on the bars (step 7), the weekly board's medals, and the
     results' reward rows as slips.
   - The corgi's values stay as they are.
5. Paper cards and seals; the kind ribbons (built for the level-up cards, the pick timeline and the
   technique slips).
6. The icons (section 7) (built 2026-12-08).
7. The cloud and eave frame atlas, beads, the Train stair (clouds, eaves, the XP beads, the kick
   ring, the logo and the title screen built 2026-12-08; the moon gates, the chapter box's beads and
   lanterns and the results' seal too; the stair built with the Train page's redo, U4, 2026-12-07).
8. The world's props (section 11) (built 2026-12-08).
