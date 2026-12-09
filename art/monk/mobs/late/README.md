# Late mobs (chapters 11–20, engine 60)

The mask dancer (傩面鬼), the trail serpent (血迹蛇) and the fuse ghost (引火鬼) of
docs/content.md "Late mobs". Drawn with `tools/edit_image.sh` from `style_r3/enemy_jiangshi_fix.png`
("replace the character, keep exactly the same art style"), prompts in the `.txt` files next to
them, then baked by `tools/bake_mob.py` from the specs here (`mask`, `serpent`, `fuse`.json) into
`client/public/art/ch1/mobs/` (one sheet each, loaded by the `late` piece of `chapterNeeds` from
chapter 6, so every chapter that can field them has them).

- `*_v1.png` are the drawings as generated; each had warm touches (brown belts, ropes and hilts,
  red that was not an eye). `*_v2.png` pull them cold with `tools/recolor_hues.py`, and are what
  the specs bake:

  ```
  python ../../../../tools/recolor_hues.py mask_v1.png mask_v2.png 5:35:112:0.35 170:8:140:0.8:460,340,640,450
  python ../../../../tools/recolor_hues.py serpent_v1.png serpent_v2.png 5:35:112:0.35 165:10:140:0.8:300,380,440,480
  python ../../../../tools/recolor_hues.py fuse_v1.png fuse_v2.png 5:35:112:0.35
  python ../../../../tools/bake_mob.py mask.json   # and serpent.json, fuse.json
  ```

- The game sizes them in `hordeView.ts` (mask 108, serpent 84, fuse 80) and picks the sheets in
  `cast.ts`; the corgi theme (frozen) keeps the tinted jiangshi, leech and lantern stand-ins.
