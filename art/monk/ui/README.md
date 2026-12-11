# Lobby art (2026-10-06)

## Icons

Text-to-image from the `*.txt` prompts here, in the same sticker style as the build icons
(`art/monk/icons/README.md`, whose findings apply: "a single object, no people", nothing about
the game). `gen_all.sh` generates every icon whose image is missing. They are packed after the
training icons into the one icon sheet:

    python art/monk/ui/vector_icons.py
    python art/monk/ui/chest_icons.py
    python tools/pack_icons.py client/public/art/icons <art/monk/icons ... train_revive.jpg> \
      art/monk/ui/vector/{jade,copper}.png art/monk/ui/{shop,codex}.jpg \
      art/monk/ui/vector/{lock,settings}.png art/monk/ui/{patrol,tasks,chest,daily,tab_train}.jpg \
      art/monk/icons/{bomb,knives,talisman}.jpg art/monk/ui/{dice,achieve}.jpg
    python tools/webp.py

(`chest_ad` is `chest_ad.jpg` since round 5; the build icons go in the frame order of
`client/public/art/icons/icons.json`.) Since A4 (2026-12-11) the four shop chests, `chest`,
`chest_free`, `chest_ad` and `chest_jade`, are drawn by `chest_icons.py` into `vector/` as flat
lacquer boxes with bronze locks (their lid seam at 0.37 of the height, where the opening
animation, `ui/economy/haulPanel.ts` `LID`, splits the lid off); pack those PNGs in place of the
`.jpg` chests.

- `jade`, `copper`: the currencies in the lobby's top bar. The first jade, a rounded teardrop
  (`r1/jade_drop.jpg`), reads a little like a water drop; the second, a cushion cut with a vein
  (`r1/jade_cracked.jpg`), came out cracked; the third, from `jade.txt`'s classic brilliant cut
  (`r1/jade_brilliant.jpg`, 2026-10-07), is a mosaic of tiny gradient facets with a thin outline
  that turns to mush at top-bar size. Two more from `r1/*.txt` the same day: an oval cabochon
  (`r1/jade_oval.jpg`) is a wide pale lozenge, like soap, and a bi disc with a hole
  (`r1/jade_bi.jpg`) reads as a tyre or washer and, round with a hole, too close to the copper
  coin. `jade.jpg` stays a copy of the teardrop.
- `shop` (a red money pouch) and `codex` (a stitched book) are the Shop and Codex tabs; the
  others reuse the build icons: Gear the robe, Play the cuju. Train first reused the attack
  training's grey dumbbell, the one cold metal thing among warm painted objects; since 2026-10-21
  it has `tab_train`, a wooden training post with a red band (`r3/tab_train_b.jpg`; the first
  try, `r3/tab_train_mannequin.jpg`, was a thin mannequin that read as a person).
- `lock` replaces the 🔒 emoji, which every platform draws differently. `settings` replaces the ⚙
  glyph. A warm wooden cog with a red lacquer ring was tried on 2026-10-21 (`r4/settings_wood.jpg`
  from `r4/settings.txt`): its red middle read as a flower on the dark button, so the steel cog
  stayed.
- `dice` (2026-10-21): the honey-wood die beside the player's name, which rolls a new name; it
  replaced a die drawn in code.
- `patrol` and `tasks` (a ticked list on a notice board) sit on the Play tab's left rail. Patrol
  was a straw hat (`r4/patrol_hat.jpg`), the thinnest icon on the sheet and a thing worn, not a
  trip; since 2026-10-21 it is a traveller's cloth bundle hung from a pole (`r4/patrol_b.jpg`).
  The other tries: `r4/patrol_a.jpg` came out as two crossed sticks with dollar coins,
  `r4/patrol_c.jpg` a sack with cash coins that stands like the shop's pouch.
- `daily` (a gold trophy on a red lacquer base, 2026-10-21): the daily challenge's button on the
  Play tab's right rail, which until then borrowed the Lotus Steps spell icon.
- `chest` (red lacquer, gold bands): the chapter card's five progress chests. It came with a
  white sticker border, which the cutout removes along with the background.

`tasks` and `chest` were rate-limited on every key on 2026-10-06 and generated on 2026-10-07.

### Round 5 (2026-12-08): the temple set

`docs/art-direction.md` section 7 retired the Western stand-ins (trophy, gift box, red pouch, blue
book, the treasure chests, the water-drop jade). New prompts, outputs in `r5/<name>_a.jpg`, the
replaced images kept as `r5/<name>_old.jpg`; the notes above describe the old ones.

- `shop`: a round red paper lantern (was the red money pouch).
- `codex`: a rolled scroll tied with a red cord (was the stitched blue book).
- `daily`: a squat bronze temple bell with rows of studs (was the gold trophy). Shaped and
  coloured apart from the Bell spell's gold handbell, which can sit on the same screen.
- `tasks`: bamboo slips bound with red cords (was the notice board).
- `achieve` (new): an unrolled scroll with a red seal, for the achievements sub-tab and header.
- `chest`, `chest_free`, `chest_ad`, `chest_jade`: lacquer boxes (red with gold corners; a black
  gift box with a red bow; black with gold trim; red with jade inlay).
- `tab_train`: the wooden post became a wing-chun dummy with a red band.
- `jade`, `copper`, `settings`, `lock` are drawn in code, `vector_icons.py` (cut-out PNGs in
  `vector/`, so `HOLES` does not touch them): the jade a face-on bi disc with carved dots and a red
  cord knot on top (the knot is what keeps the disc from reading as a tyre, the round-1 finding),
  the copper one cash coin in copper with a plain square hole and four dots for the characters,
  the cog and the padlock the old images recoloured to bronze ("bronze and cream").

Closed shapes seeded as background in `tools/pack_icons.py` (`HOLES`): the coins' square hole,
the padlock's shackle and the cog's middle.

## Backdrop

`bg_lobby.png` is the lobby's painted temple courtyard behind the tabs, saved as
`client/public/art/ui/lobby.jpg` (JPEG quality 82, about 115 KB). edit_image keeps the input's
shape, so `bg_ref.png` is a rough 9:16 layout drawn in code (sky, mountains, a hall, a paved
courtyard). The first edit (`r1/bg_lobby_flat.png`) kept the blocks too literally, as flat vector
shapes; `bg_lobby.png` is an edit of that one with a prompt that lists the details (lanterns, an
incense burner, a stone lantern, framing trees, the warm lit door).

Round 2 (2026-10-21, `r2/`): the night picture read dark and muddy behind the tabs, so the
courtyard was repainted in daylight (`r2/bg_lobby_day.png`, now `bg_lobby.png`) and at dusk
(`r2/bg_lobby_gold.png`, not used); the old one is kept as `r2/bg_lobby_night.png`. The prompts
are beside them. The lobby no longer lays a dark veil over the picture.

Round 3 (2026-12-07, `u4/`): docs/art-direction.md asks for a dusk indigo sky with warm lantern
light, in the sticker style (thick outlines, flat colours, one hard cel shadow). Four candidates
were painted from the daylight one (`u4/bg_lobby_dusk_a.png`, `a2`, `b`, `c`, each with its prompt
beside it); `a2` was chosen and saved as `client/public/art/ui/lobby.jpg`. The menu tabs blur it and
step it back only a little (`ui/lobby/lobbyBars.ts`), since the dusk is quiet already.
