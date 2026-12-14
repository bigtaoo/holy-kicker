# Build icons (2026-10-02)

One icon per item id (the relic, 5 spells, 6 passives), for the HUD build strip and the
level-up cards. Text-to-image from the `*.txt` prompts here; `ball.jpg` is the cuju from
`art/monk/rig/cuju_v1.jpg`. Packed with

    python tools/pack_icons.py client/public/art/icons ball.jpg palm.jpg ... wrath.jpg

into `client/public/art/icons/icons.{png,json}` (128 px cells, 256-colour palette, 62 KB).

The staff (2026-10-02): `staff_world.jpg` is the in-world sprite (`python tools/cutout.py
art/monk/icons/staff_world.jpg client/public/art/staff.png 400`); `staff.jpg`, the icon, is the
same image turned 45 degrees, so both look alike (the diagonal render, `r1/staff_spear.jpg`,
came out like a spear). Packed after `ball.jpg`.

The wooden fish (2026-10-02): `fish_world.jpg` is both the in-world sprite (`python
tools/cutout.py art/monk/icons/fish_world.jpg client/public/art/fish.png 200`) and the icon
(`fish.jpg` is a copy, packed after `staff.jpg`). The prompt with a mallet leaning on it
(`fish.txt`) came out as a sad pumpkin with a stick, so the icon is the fish alone.

The prayer beads (2026-10-03): `beads.jpg` is the icon, packed last. The in-world beads are drawn
in code (`client/src/game/beadsView.ts`: an outlined disc, cel shadow, highlight). The first try
(`r1/beads_on_drum.jpg`) had a broken prompt and put the beads on a drum; the prompt now also
says "nothing under them".

Findings:
- The first round (`r1/`) said "for a kung-fu monk roguelite" and every icon came back with a
  monk holding or standing next to the object. The prompt must say "a single object, no people,
  no person, no character, no body" and leave the game's theme out.
- The sticker look (thick outline, white sticker border) matches the figures; cutout removes the
  white border with the background.

The alms bowl and Karma (2026-10-03): `bowl.jpg` and `karma.jpg`, packed after `beads.jpg`. The
thrown bowl in the world is drawn in code (`client/src/game/bowlView.ts`). Karma first came out
as a lotus (`r1/karma_lotus.jpg`), too close to Calm Mind's lotus on the HUD, so it is a red
Chinese knot (a bond of fate) instead.

The sutra spells and Focus (2026-10-03): `lotus.jpg` (Lotus Steps), `halo.jpg` (Halo Beam),
`roar.jpg` (Lion's Roar) and `focus.jpg`, packed after `karma.jpg`. Lotus Steps is a lotus seed
pod, since Calm Mind is already a lotus flower; the first pod seen from the side
(`r1/lotus_melon.jpg`) read as a melon, so the prompt asks for its flat top. The first halo
(`r1/halo_thin.jpg`) was a thin ring with faint rays. The seeds, beams and roar in the world
are drawn in code (`client/src/game/sutraView.ts`).

The gear slot items (2026-10-04): `pendant.jpg`, `bracers.jpg`, `robe.jpg`, `sash.jpg` and
`sandals.jpg`, packed after `focus.jpg`; they replace the code-drawn placeholders in
`client/src/ui/gear/gearIcons.ts`. The first pendant (`r1/pendant_ball.jpg`) had no hole and read as
a glass bauble; the prompt now asks for a ring with the background showing through. The sash
is a brown belt, since Karma is already a red knot. The pendant's hole and the belt's loop are
closed shapes, so `tools/pack_icons.py` seeds them as background (`HOLES`).

The shop's chests (2026-10-05): `chest_free.jpg`, `chest_ad.png` and `chest_jade.jpg`, packed after
`sandals.jpg`. The first wooden chest (`r1/chest_ad_shadow.jpg`) stood on a black ground slab;
`chest_ad.png` is that image edited with `chest_ad_fix.txt`. Since 2026-12-08 the three are lacquer
boxes instead of Western chests (`art/monk/ui/README.md`, "Round 5"): `chest_free.jpg` a black
lacquer gift box with a red cord bow, `chest_ad.jpg` a black lacquer box with gold trim and a brass
lock, `chest_jade.jpg` a red lacquer box with jade inlay; the old ones are in `art/monk/ui/r5/`.

The training stats (2026-10-06): `train_attack.jpg` (a dumbbell), `train_hp.jpg` (a longevity
peach), `train_xp.jpg` (a scroll), `train_copper.jpg` (a cash coin), `train_magnet.jpg` and
`train_revive.jpg` (a lotus lamp), packed after `chest_jade.jpg`, for the lobby's Train tab
(`client/src/ui/train/trainTab.ts`). The first attack, "a stone lock" (`r1/train_attack_v1.jpg`), came
out as a padlock; the first coin had no hole and the first magnet was a ring, so their prompts
spell the shape out. The coin's square hole is seeded as background (`HOLES`).
The second magnet (`r1/train_magnet_v2.jpg`) had no visible silver tips; the third asks for
square-cut ends capped by big silver blocks (`r1/train_magnet_a.jpg`, the one used;
`r1/train_magnet_b.*` came out as a ring again).

The talismans, the cluster bomb and the Blade Circle (2026-10-21): `talisman.jpg`, `bomb.jpg` and
`knives.jpg`, packed after the lobby icons (art/monk/ui/README.md). Each is also the spell's picture in the world
(`client/src/game/arsenalView.ts` draws the icon frame, turned to its heading). The first talisman
(`r1/talisman_plain.jpg`) was a plain yellow strip with two faint strokes; the prompt now asks for
a red border, a red seal and one bold squiggle (`r1/talisman_a.jpg` put the squiggle at the
bottom; `r1/talisman_b.jpg` is the one used). The bomb came on light grey, so its white sticker
ring stays after the cutout, which keeps the black bomb readable on dark ground.

The guardians and the three passives of engine 65 (2026-12-11, docs/cards.md): `lions.jpg` (a stone
guardian lion), `wooden.jpg` (a wing-chun wooden man), `lanterns.jpg` (a lit sky lantern), `oil.jpg`
(a lamp-oil jar), `quell.jpg` (a demon-quelling seal) and `vow.jpg` (a vow scroll), each with its
prompt beside it (`<name>.txt`, made with `tools/generate_image.sh`), packed at the end of the sheet.
The three spells' pictures are also their summons in the world: `python tools/cutout.py
art/monk/icons/lions.jpg client/public/art/summons/lion.png 192` (wooden at 224, lantern at 192),
drawn at mob size (80 to 100 units) by `client/src/game/summonView.ts` with the pose of
`summonPose.ts` (a lion's pounce arc, the wooden man's turn, the lantern's sway and drift).

The monks' own cards of engine 68 (2026-12-13, docs/monk-personality.md): `inch.jpg` (One-Inch Strike,
a board snapped in two), `stomp.jpg` (Heavy Stomp, a footprint pressed into cracked stone) and
`wind.jpg` (Swift Wind, a blue gust with a ginkgo leaf), packed at the end of the sheet after
`vow.jpg`. They were pasted into the live sheet's last row rather than repacking it whole: a full
repack from today's sources redraws jade, copper, lock and settings a little differently from the
sheet in use. The first stomp (`r1/stomp_tile.jpg`, a round dent in a flagstone) read as a plate; the
first wind (`r1/wind_white.jpg`) was mostly white streaks that the cutout removed with the
background, so its prompt asks for solid blue bands.
