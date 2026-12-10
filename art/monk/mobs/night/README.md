# The night bosses' art (engine 61)

The four bosses of the night (docs/enemies.md "Night bosses") are baked cutout-rig sheets like the
carp, the witch and the judge: one sticker drawing per boss, cut into parts by a spec next to this
folder and baked by `python -X utf8 tools/bake_mob.py art/monk/mobs/<spec>.json` into a palette PNG and
its JSON in the boss's map pack. `client/src/chapterArt.ts` loads each with its map's piece
(`nightPiece`) and `game/nightView.ts` draws it untinted, facing left as baked. The corgi theme has
none drawn and tints the jiangshi instead (frozen).

| Boss | Drawing | Spec | Sheet |
|---|---|---|---|
| Soul-Eating Bell | `bell_v5.png` | `../bell.json` | `client/public/art/ch1/mobs/bell` |
| Old Softshell | `turtle_v2.png` | `../softshell.json` | `client/public/art/ch2/mobs/softshell` |
| Snow Ogre | `ogre_v3.png` | `../ogre.json` | `client/public/art/ch3/mobs/ogre` |
| Shadow Puppeteer | `puppeteer_v2.png` | `../puppeteer.json` | `client/public/art/ch4/mobs/puppeteer` |

- The drawings come from `tools/edit_image.sh art/monk/style_r3/enemy_jiangshi_fix.png <out> <name>.txt`
  (the prompt files here): the jiangshi's sticker style, cold colours, red eyes. The `_v1` files are
  the first takes, kept for comparison.
- The bell took five goes: `bell_v1`–`v2` read as a round bomb (too close to E3's fuse ghost),
  `bell_v3` grew a lizard's body. `bell_v4.png` is the temple bell; `bell_v5.png` is it with the warm
  bronze loop and studs pulled to cold teal-grey (a hue shift inside boxes, lightness kept).
- `puppeteer_v1b.png` is the second take (`v1` was rejected); `puppeteer_v2.png` is it with the tail,
  the loose puppet and its string painted out (a new robe edge drawn where the tail crossed it), the
  brown sandals cooled, and mirrored to face left. His puppets in play are this sheet, tinted lavender.
- `ogre_v3.png` is `ogre_v2.png` with the white gaps between the right arm and the body painted
  near-black (x 790–835, y 440–600): thin slivers split by outline, which the spec's flood `holes`
  could not reach, so they baked as white specks.
- The softshell's flipped pose draws one crossed-out eye where the sheet's eye sits: the spec's
  `"eyes"` (source px of the cut-out), which the bake writes into the sheet's meta for
  `nightView.ts` (`nightSize.ts flippedEyes`); a new drawing needs that point measured again.
